import type {
  CaptureChainEntry,
  CaptureInboxMetadata,
  CaseRecord,
  EncryptedPayload,
  EvidenceEntry,
  LinkRecord,
  PlaintextSettings,
  ReportRecord,
} from '../types';
import {
  base64ToBuffer,
  bufferToBase64,
  decryptBytes,
  deriveKey,
  generateIv,
  generateSalt,
  sha256Hex,
  unwrapHybridKey,
} from './crypto';
import { verifyEvidenceChain } from './hashchain';
import {
  clearRealVaultData,
  createVaultCaptureSession,
  encryptToVault,
  getCaptureChain,
  getCaptureChunksByCaptureId,
  getCaptureInboxRawItems,
  getCases,
  getEvidenceByCase,
  getLinksByCase,
  getReportsByCase,
  getSettings,
  getVaultMetadata,
  saveCaptureChainEntryRaw,
  saveCaptureChunk,
  saveCaptureInboxItem,
  saveCase,
  saveEvidenceEntry,
  saveLink,
  saveReport,
  saveSettings,
  VaultLockedError,
} from './storage';

export const BACKUP_MAGIC = 'PRATBKUP';
export const BACKUP_VERSION = 2;
export const BACKUP_KDF_PBKDF2_SHA256 = 1;
export const BACKUP_PBKDF2_ITERATIONS = 600000;
export const BACKUP_SALT_BYTES = 16;
export const BACKUP_IV_BYTES = 12;
export const BACKUP_HEADER_SIZE = 49; // 8 magic + 2 ver + 1 kdf + 4 iter + 1 saltLen + 16 salt + 1 ivLen + 12 iv + 4 ctLen
export const BACKUP_MIN_PASSWORD_LENGTH = 8;

export interface BackupProgress {
  phase: 'preparing' | 'encrypting' | 'decrypting' | 'restoring' | 'verifying';
  current: number;
  total: number;
}

export interface BackupChainReport {
  caseId: string;
  caseNickname: string;
  isValid: boolean;
  brokenSeq?: number;
  summary: string;
}

interface SerializedCaptureItem {
  id: string;
  createdAt: string;
  status: 'recording' | 'complete';
  metadata: CaptureInboxMetadata;
  chunks: Array<{
    seq: number;
    chunkHash: string;
    dataBase64: string;
  }>;
}

interface BackupPayloadV2 {
  format: 'pratikar_backup_v2';
  exportedAt: string;
  wrappedKeys: {
    publicKey: string;
    wrappedPrivateKey: EncryptedPayload;
  };
  settings: PlaintextSettings;
  cases: CaseRecord[];
  links: LinkRecord[];
  reports: ReportRecord[];
  evidence: EvidenceEntry[];
  captureInbox: SerializedCaptureItem[];
  captureChain: CaptureChainEntry[];
}

export interface ParsedBackupHeader {
  version: number;
  kdfId: number;
  iterations: number;
  salt: Uint8Array;
  iv: Uint8Array;
  ciphertext: Uint8Array;
}

function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export function getNeutralBackupFilename(date = new Date()): string {
  const dateStr = date.toISOString().slice(0, 10);
  return `notes-backup-${dateStr}.dat`;
}

export function parseAndValidateBackupHeader(bytes: Uint8Array): ParsedBackupHeader {
  if (bytes.byteLength < BACKUP_HEADER_SIZE) {
    throw new Error('Invalid backup file: file is too small or truncated.');
  }

  const magic = new TextDecoder().decode(bytes.subarray(0, 8));
  if (magic !== BACKUP_MAGIC) {
    throw new Error('Invalid backup file: unrecognized file header.');
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = view.getUint16(8, false);
  if (version !== BACKUP_VERSION) {
    throw new Error(`Unsupported backup version: ${version}.`);
  }

  const kdfId = view.getUint8(10);
  if (kdfId !== BACKUP_KDF_PBKDF2_SHA256) {
    throw new Error(`Unsupported backup KDF identifier: ${kdfId}.`);
  }

  const iterations = view.getUint32(11, false);
  if (iterations < 100000 || iterations > 10_000_000) {
    throw new Error('Invalid backup KDF iteration count.');
  }

  const saltLen = view.getUint8(15);
  if (saltLen !== BACKUP_SALT_BYTES) {
    throw new Error('Invalid backup salt length.');
  }
  const salt = bytes.slice(16, 32);

  const ivLen = view.getUint8(32);
  if (ivLen !== BACKUP_IV_BYTES) {
    throw new Error('Invalid backup IV length.');
  }
  const iv = bytes.slice(33, 45);

  const ciphertextLen = view.getUint32(45, false);
  if (ciphertextLen < 16) {
    throw new Error('Invalid backup ciphertext length.');
  }

  if (BACKUP_HEADER_SIZE + ciphertextLen !== bytes.byteLength) {
    throw new Error('Invalid backup file: file is truncated or size does not match header.');
  }

  const ciphertext = bytes.subarray(BACKUP_HEADER_SIZE);
  return { version, kdfId, iterations, salt, iv, ciphertext };
}

export async function exportVaultBackup(params: {
  key: CryptoKey | null;
  privateKey: CryptoKey | null;
  slotIndex: 0 | 1 | null;
  backupPassword: string;
  onProgress?: (p: BackupProgress) => void;
}): Promise<Uint8Array> {
  if (!params.key || !params.privateKey) {
    throw new VaultLockedError('Vault must be unlocked to export a backup.');
  }
  if (params.slotIndex !== 0) {
    throw new Error('Backup export is only available from the primary vault.');
  }
  if (params.backupPassword.length < BACKUP_MIN_PASSWORD_LENGTH) {
    throw new Error(
      `Backup password must be at least ${BACKUP_MIN_PASSWORD_LENGTH} characters long.`,
    );
  }

  const vault = await getVaultMetadata();
  if (!vault || vault.version !== 2 || !vault.slots[0]) {
    throw new Error('Vault v2 primary slot is required for backup export.');
  }

  // Only include slot 0 wrapped keys — never include slot 1 (alternate/decoy)
  const primarySlot = vault.slots[0];

  const cases = await getCases(params.key);
  const links: LinkRecord[] = [];
  const reports: ReportRecord[] = [];
  const evidence: EvidenceEntry[] = [];

  for (const c of cases) {
    links.push(...(await getLinksByCase(c.id, params.key)));
    reports.push(...(await getReportsByCase(c.id, params.key)));
    evidence.push(...(await getEvidenceByCase(c.id, params.key)));
  }

  const rawCaptureItems = await getCaptureInboxRawItems();
  const captureChain = await getCaptureChain();
  const captureInbox: SerializedCaptureItem[] = [];

  let totalChunks = 0;
  const itemChunksMap = new Map<
    string,
    Awaited<ReturnType<typeof getCaptureChunksByCaptureId>>
  >();
  for (const item of rawCaptureItems) {
    const chunks = await getCaptureChunksByCaptureId(item.id);
    itemChunksMap.set(item.id, chunks);
    totalChunks += chunks.length;
  }

  let processedChunks = 0;
  params.onProgress?.({ phase: 'preparing', current: 0, total: Math.max(1, totalChunks) });

  for (const item of rawCaptureItems) {
    const metaBytes = await decryptBytes(
      { iv: item.encryptedMeta.iv, ciphertext: item.encryptedMeta.ciphertext },
      await unwrapHybridKey(item.encryptedMeta.wrappedKey, params.privateKey),
    );
    const metadata = JSON.parse(new TextDecoder().decode(metaBytes)) as CaptureInboxMetadata;
    const itemKey = await unwrapHybridKey(item.wrappedKey, params.privateKey);
    const chunks = itemChunksMap.get(item.id) ?? [];

    const serializedChunks: SerializedCaptureItem['chunks'] = [];
    for (const chunk of chunks) {
      const plainBytes = await decryptBytes(
        { iv: chunk.iv, ciphertext: chunk.ciphertext },
        itemKey,
      );
      serializedChunks.push({
        seq: chunk.seq,
        chunkHash: chunk.chunkHash,
        dataBase64: bufferToBase64(plainBytes),
      });
      plainBytes.fill(0);
      processedChunks++;
      params.onProgress?.({
        phase: 'preparing',
        current: processedChunks,
        total: Math.max(1, totalChunks),
      });
      await yieldToEventLoop();
    }

    captureInbox.push({
      id: item.id,
      createdAt: item.createdAt,
      status: item.status,
      metadata,
      chunks: serializedChunks,
    });
  }

  const settings = await getSettings();
  const payload: BackupPayloadV2 = {
    format: 'pratikar_backup_v2',
    exportedAt: new Date().toISOString(),
    wrappedKeys: {
      publicKey: primarySlot.publicKey,
      wrappedPrivateKey: primarySlot.wrappedPrivateKey,
    },
    settings,
    cases,
    links,
    reports,
    evidence,
    captureInbox,
    captureChain,
  };

  params.onProgress?.({ phase: 'encrypting', current: 0, total: 1 });
  const salt = generateSalt(BACKUP_SALT_BYTES);
  const iv = generateIv(BACKUP_IV_BYTES);
  const backupKey = await deriveKey(params.backupPassword, salt, BACKUP_PBKDF2_ITERATIONS);

  const encodedPayload = new TextEncoder().encode(JSON.stringify(payload));
  const ciphertextBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    backupKey,
    encodedPayload,
  );
  encodedPayload.fill(0);

  const ciphertext = new Uint8Array(ciphertextBuf);
  const out = new Uint8Array(BACKUP_HEADER_SIZE + ciphertext.byteLength);
  const view = new DataView(out.buffer);

  out.set(new TextEncoder().encode(BACKUP_MAGIC), 0);
  view.setUint16(8, BACKUP_VERSION, false);
  view.setUint8(10, BACKUP_KDF_PBKDF2_SHA256);
  view.setUint32(11, BACKUP_PBKDF2_ITERATIONS, false);
  view.setUint8(15, BACKUP_SALT_BYTES);
  out.set(salt, 16);
  view.setUint8(32, BACKUP_IV_BYTES);
  out.set(iv, 33);
  view.setUint32(45, ciphertext.byteLength, false);
  out.set(ciphertext, BACKUP_HEADER_SIZE);

  params.onProgress?.({ phase: 'encrypting', current: 1, total: 1 });
  return out;
}

export async function importVaultBackup(params: {
  bytes: Uint8Array;
  backupPassword: string;
  key: CryptoKey | null;
  privateKey: CryptoKey | null;
  slotIndex: 0 | 1 | null;
  mode: 'merge' | 'replace';
  onProgress?: (p: BackupProgress) => void;
}): Promise<{
  casesCount: number;
  evidenceCount: number;
  captureCount: number;
  chainReports: BackupChainReport[];
}> {
  if (!params.key || !params.privateKey) {
    throw new VaultLockedError('Vault must be unlocked to import a backup.');
  }
  if (params.slotIndex !== 0) {
    throw new Error('Backup import is only available in the primary vault.');
  }

  // 1. Validate header, size, and version BEFORE decrypting
  const header = parseAndValidateBackupHeader(params.bytes);

  params.onProgress?.({ phase: 'decrypting', current: 0, total: 1 });
  const backupKey = await deriveKey(params.backupPassword, header.salt, header.iterations);

  let decryptedBuf: ArrayBuffer;
  try {
    decryptedBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: header.iv },
      backupKey,
      header.ciphertext,
    );
  } catch {
    throw new Error('Failed to decrypt backup: wrong password or corrupted file.');
  }

  params.onProgress?.({ phase: 'decrypting', current: 1, total: 1 });

  let parsed: unknown;
  try {
    const json = new TextDecoder().decode(decryptedBuf);
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Corrupted backup payload: invalid JSON structure.');
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    (parsed as BackupPayloadV2).format !== 'pratikar_backup_v2' ||
    !Array.isArray((parsed as BackupPayloadV2).cases) ||
    !Array.isArray((parsed as BackupPayloadV2).evidence)
  ) {
    throw new Error('Corrupted backup payload: missing required vault fields.');
  }

  const data = parsed as BackupPayloadV2;

  if (params.mode === 'replace') {
    await clearRealVaultData();
  }

  if (data.settings && typeof data.settings === 'object') {
    const currentSettings = await getSettings();
    await saveSettings({
      ...currentSettings,
      language:
        data.settings.language === 'en' ||
        data.settings.language === 'hi' ||
        data.settings.language === 'mr'
          ? data.settings.language
          : currentSettings.language,
      textSize:
        data.settings.textSize === 'normal' ||
        data.settings.textSize === 'large' ||
        data.settings.textSize === 'xlarge'
          ? data.settings.textSize
          : currentSettings.textSize,
      highContrast: Boolean(data.settings.highContrast),
      reducedMotion: Boolean(data.settings.reducedMotion),
      camouflageMode: Boolean(data.settings.camouflageMode),
      autoLockMinutes:
        typeof data.settings.autoLockMinutes === 'number'
          ? data.settings.autoLockMinutes
          : currentSettings.autoLockMinutes,
    });
  }

  for (const c of data.cases) {
    await saveCase(c, params.key);
  }
  for (const l of data.links ?? []) {
    await saveLink(l, params.key);
  }
  for (const r of data.reports ?? []) {
    await saveReport(r, params.key);
  }
  for (const e of data.evidence) {
    await saveEvidenceEntry(e, params.key);
  }

  const totalCaptureChunks = (data.captureInbox ?? []).reduce(
    (sum, item) => sum + item.chunks.length,
    0,
  );
  let restoredChunks = 0;

  for (const item of data.captureInbox ?? []) {
    const session = await createVaultCaptureSession();
    try {
      for (const chunk of item.chunks) {
        const plainBytes = base64ToBuffer(chunk.dataBase64);
        const computedHash = await sha256Hex(plainBytes);
        const encrypted = await session.encryptChunk(plainBytes);
        plainBytes.fill(0);

        await saveCaptureChunk({
          id: `${item.id}:${chunk.seq}`,
          captureId: item.id,
          seq: chunk.seq,
          iv: encrypted.iv,
          ciphertext: encrypted.ciphertext,
          chunkHash: chunk.chunkHash || computedHash,
        });

        restoredChunks++;
        params.onProgress?.({
          phase: 'restoring',
          current: restoredChunks,
          total: Math.max(1, totalCaptureChunks),
        });
        await yieldToEventLoop();
      }

      const encryptedMeta = await encryptToVault(
        new TextEncoder().encode(JSON.stringify(item.metadata)),
      );
      await saveCaptureInboxItem({
        id: item.id,
        createdAt: item.createdAt,
        wrappedKey: session.wrappedKey,
        encryptedMeta,
        status: item.status,
      });
    } finally {
      session.destroy();
    }
  }

  for (const chainEntry of data.captureChain ?? []) {
    await saveCaptureChainEntryRaw(chainEntry);
  }

  // Verify evidence hash chain for every imported case
  params.onProgress?.({ phase: 'verifying', current: 0, total: Math.max(1, data.cases.length) });
  const chainReports: BackupChainReport[] = [];

  for (let i = 0; i < data.cases.length; i++) {
    const c = data.cases[i];
    if (!c) continue;
    const entries = await getEvidenceByCase(c.id, params.key);
    const check = await verifyEvidenceChain(entries);
    chainReports.push({
      caseId: c.id,
      caseNickname: c.nickname,
      isValid: check.isValid,
      brokenSeq: check.brokenSeq,
      summary: check.isValid
        ? 'intact'
        : `broken at entry ${check.brokenSeq ?? 0}`,
    });
    params.onProgress?.({
      phase: 'verifying',
      current: i + 1,
      total: Math.max(1, data.cases.length),
    });
  }

  return {
    casesCount: data.cases.length,
    evidenceCount: data.evidence.length,
    captureCount: (data.captureInbox ?? []).length,
    chainReports,
  };
}
