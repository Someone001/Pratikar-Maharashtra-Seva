import type {
  CaptureChunkRecord,
  CaptureInboxItem,
  CaptureInboxMetadata,
  CaptureLocation,
  CaptureMode,
} from '../types';
import { sha256Hex } from './crypto';
import {
  appendCaptureChainEntry,
  computeManifestHash,
  createVaultCaptureSession,
  encryptToVault,
  saveCaptureChunk,
  saveCaptureInboxItem,
} from './storage';

export const CAPTURE_TIMESLICE_MS = 5000;

const activeAbortHandlers = new Set<() => void>();

export function abortAllActiveCaptures(): void {
  for (const abortFn of Array.from(activeAbortHandlers)) {
    try {
      abortFn();
    } catch {
      // Ignore abort errors during lock/wipe
    }
  }
  activeAbortHandlers.clear();
}

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore unsupported or denied persistence
  }
  return false;
}

export async function acquireWakeLock(): Promise<WakeLockSentinelLike | null> {
  try {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    if (nav.wakeLock?.request) {
      return await nav.wakeLock.request('screen');
    }
  } catch {
    // Wake lock may be unavailable or denied in background/tests
  }
  return null;
}

export async function releaseWakeLock(sentinel: WakeLockSentinelLike | null): Promise<void> {
  if (!sentinel) return;
  try {
    await sentinel.release();
  } catch {
    // Ignore already released sentinel
  }
}

export function stopMediaStream(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Ignore track stop errors
    }
  }
}

export async function requestDeviceLocation(timeoutMs = 8000): Promise<CaptureLocation> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error('Geolocation is not supported on this device.');
  }

  return new Promise<CaptureLocation>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp,
        });
      },
      (err) => {
        reject(new Error(err.message || 'Location permission denied.'));
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 0,
      },
    );
  });
}

export async function requestMediaStream(mode: 'audio' | 'video' | 'photo'): Promise<MediaStream> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Media capture is not supported in this browser.');
  }

  if (mode === 'audio') {
    return navigator.mediaDevices.getUserMedia({ audio: true });
  }

  const constraints: MediaStreamConstraints =
    mode === 'video'
      ? { video: { facingMode: 'environment' }, audio: true }
      : { video: { facingMode: 'environment' } };

  try {
    return await navigator.mediaDevices.getUserMedia(constraints);
  } catch {
    // Fallback without facingMode if device rejects environment constraint
    return navigator.mediaDevices.getUserMedia(
      mode === 'video' ? { video: true, audio: true } : { video: true },
    );
  }
}

function getPreferredMimeType(mode: 'audio' | 'video'): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return mode === 'audio' ? 'audio/webm' : 'video/webm';
  }

  const candidates =
    mode === 'audio'
      ? ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
      : ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];

  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return mode === 'audio' ? 'audio/webm' : 'video/webm';
}

export interface ActiveRecordingController {
  captureId: string;
  stop: () => Promise<CaptureInboxItem>;
  abort: () => void;
  getStream: () => MediaStream;
}

export async function startMediaCapture(params: {
  mode: 'audio' | 'video';
  location?: CaptureLocation;
  onChunkSaved?: (chunkCount: number) => void;
  onError?: (err: Error) => void;
}): Promise<ActiveRecordingController> {
  await requestPersistentStorage();

  const stream = await requestMediaStream(params.mode);
  const wakeLock = await acquireWakeLock();
  const session = await createVaultCaptureSession();

  const captureId = crypto.randomUUID();
  const startedAtMs = Date.now();
  const createdAt = new Date(startedAtMs).toISOString();
  const mimeType = getPreferredMimeType(params.mode);

  const initialMeta: CaptureInboxMetadata = {
    mode: params.mode,
    mimeType,
    createdAt,
    durationMs: 0,
    totalBytes: 0,
    chunkCount: 0,
    chunkHashes: [],
    manifestHash: '',
    ...(params.location ? { location: params.location } : {}),
  };

  const encryptedInitialMeta = await encryptToVault(
    new TextEncoder().encode(JSON.stringify(initialMeta)),
  );

  await saveCaptureInboxItem({
    id: captureId,
    createdAt,
    wrappedKey: session.wrappedKey,
    encryptedMeta: encryptedInitialMeta,
    status: 'recording',
  });

  const chunkHashes: string[] = [];
  let totalBytes = 0;
  let seqCounter = 0;
  let aborted = false;
  let pendingWrite: Promise<void> = Promise.resolve();

  const recorder = new MediaRecorder(stream, { mimeType });

  recorder.ondataavailable = (event: BlobEvent) => {
    if (aborted || !event.data || event.data.size === 0) return;
    const blob = event.data;
    const seq = seqCounter++;

    pendingWrite = pendingWrite
      .then(async () => {
        if (aborted) return;
        const arrayBuf = await blob.arrayBuffer();
        const bytes = new Uint8Array(arrayBuf);
        try {
          const chunkHash = await sha256Hex(bytes);
          const encrypted = await session.encryptChunk(bytes);
          const chunkRecord: CaptureChunkRecord = {
            id: `${captureId}:${seq}`,
            captureId,
            seq,
            iv: encrypted.iv,
            ciphertext: encrypted.ciphertext,
            chunkHash,
          };
          await saveCaptureChunk(chunkRecord);
          totalBytes += bytes.byteLength;
          chunkHashes.push(chunkHash);
          params.onChunkSaved?.(chunkHashes.length);
        } finally {
          bytes.fill(0);
        }
      })
      .catch((err) => {
        params.onError?.(err instanceof Error ? err : new Error('Failed to encrypt capture chunk.'));
      });
  };

  const cleanupResources = () => {
    stopMediaStream(stream);
    void releaseWakeLock(wakeLock);
  };

  const abort = () => {
    aborted = true;
    activeAbortHandlers.delete(abort);
    try {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    } catch {
      // Ignore stop error on abort
    }
    cleanupResources();
    session.destroy();
  };

  activeAbortHandlers.add(abort);

  const stop = async (): Promise<CaptureInboxItem> => {
    activeAbortHandlers.delete(abort);
    await new Promise<void>((resolve) => {
      if (recorder.state === 'inactive') {
        resolve();
        return;
      }
      recorder.onstop = () => resolve();
      recorder.stop();
    });

    await pendingWrite;
    cleanupResources();
    session.destroy();

    const completedAt = new Date().toISOString();
    const durationMs = Math.max(0, Date.now() - startedAtMs);
    const manifestHash = await computeManifestHash(chunkHashes);
    const finalMeta: CaptureInboxMetadata = {
      mode: params.mode,
      mimeType,
      createdAt,
      completedAt,
      durationMs,
      totalBytes,
      chunkCount: chunkHashes.length,
      chunkHashes,
      manifestHash,
      ...(params.location ? { location: params.location } : {}),
    };

    const encryptedMeta = await encryptToVault(
      new TextEncoder().encode(JSON.stringify(finalMeta)),
    );

    const finalItem: CaptureInboxItem = {
      id: captureId,
      createdAt,
      wrappedKey: session.wrappedKey,
      encryptedMeta,
      status: 'complete',
    };

    await saveCaptureInboxItem(finalItem);
    await appendCaptureChainEntry(captureId, manifestHash, completedAt);
    return finalItem;
  };

  recorder.start(CAPTURE_TIMESLICE_MS);

  return {
    captureId,
    stop,
    abort,
    getStream: () => stream,
  };
}

export async function capturePhotoFrame(params: {
  location?: CaptureLocation;
}): Promise<CaptureInboxItem> {
  await requestPersistentStorage();
  const stream = await requestMediaStream('photo');
  const wakeLock = await acquireWakeLock();
  const session = await createVaultCaptureSession();

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;

  const canvas = document.createElement('canvas');

  try {
    await video.play();
    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable.');
    }
    ctx.drawImage(video, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error('Failed to capture photo frame.'));
        },
        'image/jpeg',
        0.85,
      );
    });

    const captureId = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const mimeType = 'image/jpeg';

    const bytes = new Uint8Array(await blob.arrayBuffer());
    try {
      const chunkHash = await sha256Hex(bytes);
      const encrypted = await session.encryptChunk(bytes);
      await saveCaptureChunk({
        id: `${captureId}:0`,
        captureId,
        seq: 0,
        iv: encrypted.iv,
        ciphertext: encrypted.ciphertext,
        chunkHash,
      });

      const manifestHash = await computeManifestHash([chunkHash]);
      const metadata: CaptureInboxMetadata = {
        mode: 'photo' satisfies CaptureMode,
        mimeType,
        createdAt,
        completedAt: createdAt,
        durationMs: 0,
        totalBytes: bytes.byteLength,
        chunkCount: 1,
        chunkHashes: [chunkHash],
        manifestHash,
        ...(params.location ? { location: params.location } : {}),
      };

      const encryptedMeta = await encryptToVault(
        new TextEncoder().encode(JSON.stringify(metadata)),
      );

      const item: CaptureInboxItem = {
        id: captureId,
        createdAt,
        wrappedKey: session.wrappedKey,
        encryptedMeta,
        status: 'complete',
      };

      await saveCaptureInboxItem(item);
      await appendCaptureChainEntry(captureId, manifestHash, createdAt);
      return item;
    } finally {
      bytes.fill(0);
    }
  } finally {
    stopMediaStream(stream);
    video.srcObject = null;
    canvas.width = 0;
    canvas.height = 0;
    session.destroy();
    void releaseWakeLock(wakeLock);
  }
}
