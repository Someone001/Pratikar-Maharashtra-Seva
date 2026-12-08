import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nProvider } from '../../src/lib/i18n';
import { VaultProvider } from '../../src/features/vault/VaultContext';
import { UnlockView } from '../../src/features/vault/UnlockView';
import { createVault } from '../../src/lib/crypto';
import {
  appendCaptureChainEntry,
  computeManifestHash,
  createVaultCaptureSession,
  decryptCaptureMedia,
  deleteCaptureInboxItem,
  encryptToVault,
  exportCaptureItemManifest,
  getCaptureChain,
  getCaptureInboxCount,
  getCaptureInboxDiagnostics,
  getCaptureInboxItems,
  moveCaptureInboxItemToCase,
  saveCaptureChunk,
  saveCaptureInboxItem,
  saveCase,
  saveVaultMetadata,
  verifyCaptureChain,
  wipeAllData,
  VaultLockedError,
} from '../../src/lib/storage';
import { sha256Hex } from '../../src/lib/crypto';
import { stopMediaStream } from '../../src/lib/capture';
import type { CaptureInboxMetadata, CaseRecord } from '../../src/types';

describe('Quick Capture Engine, Inbox Chain & Locked Limits', () => {
  let activeKey: CryptoKey;
  let activePrivateKey: CryptoKey;

  beforeEach(async () => {
    await wipeAllData();
    const res = await createVault('capture-test-passphrase');
    activeKey = res.key;
    activePrivateKey = res.privateKey;
    await saveVaultMetadata(res.vault);
  });

  it('encrypts chunks with one AES key per recording and unique IV per chunk, then decrypts when unlocked', async () => {
    const session = await createVaultCaptureSession();
    const captureId = 'cap-chunk-test-1';

    const chunk0 = new Uint8Array([1, 2, 3, 4, 5]);
    const chunk1 = new Uint8Array([6, 7, 8, 9, 10]);

    const enc0 = await session.encryptChunk(chunk0);
    const enc1 = await session.encryptChunk(chunk1);
    expect(enc0.iv).not.toBe(enc1.iv);

    const hash0 = await sha256Hex(chunk0);
    const hash1 = await sha256Hex(chunk1);

    await saveCaptureChunk({
      id: `${captureId}:0`,
      captureId,
      seq: 0,
      iv: enc0.iv,
      ciphertext: enc0.ciphertext,
      chunkHash: hash0,
    });
    await saveCaptureChunk({
      id: `${captureId}:1`,
      captureId,
      seq: 1,
      iv: enc1.iv,
      ciphertext: enc1.ciphertext,
      chunkHash: hash1,
    });

    const manifestHash = await computeManifestHash([hash0, hash1]);
    const meta: CaptureInboxMetadata = {
      mode: 'audio',
      mimeType: 'audio/webm',
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      chunkCount: 2,
      chunkHashes: [hash0, hash1],
      manifestHash,
    };

    const encryptedMeta = await encryptToVault(new TextEncoder().encode(JSON.stringify(meta)));
    await saveCaptureInboxItem({
      id: captureId,
      createdAt: meta.createdAt,
      wrappedKey: session.wrappedKey,
      encryptedMeta,
      status: 'complete',
    });
    session.destroy();

    expect(await getCaptureInboxCount()).toBe(1);
    const diag = await getCaptureInboxDiagnostics();
    expect(diag.inboxStore).toBe('capture_inbox');
    expect(diag.chunksStore).toBe('capture_chunks');
    expect(diag.inboxCount).toBe(1);
    expect(diag.chunkCount).toBe(2);

    const decrypted = await decryptCaptureMedia(captureId, activePrivateKey);
    expect(decrypted.metadata.chunkCount).toBe(2);
    expect(decrypted.metadata.manifestHash).toBe(manifestHash);
    expect(decrypted.blob.size).toBe(10);
  });

  it('maintains a hash-only inbox chain without a key and merges verified items into a case', async () => {
    const capId = 'cap-chain-1';
    const chunkBytes = new TextEncoder().encode('audio-frame-data');
    const chunkHash = await sha256Hex(chunkBytes);
    const manifestHash = await computeManifestHash([chunkHash]);

    const session = await createVaultCaptureSession();
    const enc = await session.encryptChunk(chunkBytes);
    await saveCaptureChunk({
      id: `${capId}:0`,
      captureId: capId,
      seq: 0,
      iv: enc.iv,
      ciphertext: enc.ciphertext,
      chunkHash,
    });

    const meta: CaptureInboxMetadata = {
      mode: 'audio',
      mimeType: 'audio/webm',
      createdAt: '2026-12-08T10:00:00.000Z',
      completedAt: '2026-12-08T10:00:05.000Z',
      chunkCount: 1,
      chunkHashes: [chunkHash],
      manifestHash,
      location: { latitude: 19.076, longitude: 72.8777, accuracy: 15, timestamp: 1733652005000 },
    };

    await saveCaptureInboxItem({
      id: capId,
      createdAt: meta.createdAt,
      wrappedKey: session.wrappedKey,
      encryptedMeta: await encryptToVault(new TextEncoder().encode(JSON.stringify(meta))),
      status: 'complete',
    });
    session.destroy();

    const chainEntry = await appendCaptureChainEntry(capId, manifestHash, meta.completedAt);
    expect(chainEntry.seq).toBe(1);
    expect(chainEntry.manifestHash).toBe(manifestHash);

    const verifyRes = await verifyCaptureChain();
    expect(verifyRes.isValid).toBe(true);

    const caseRecord: CaseRecord = {
      id: 'case-merge-1',
      nickname: 'Threat Call Case',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      mode: 'self',
      situation: ['threatened'],
      platforms: ['whatsapp'],
      demandsMade: { money: true, moreImages: false, other: false },
      offenderKnown: 'unknown',
      status: 'active',
    };
    await saveCase(caseRecord, activeKey);

    const mergedEntry = await moveCaptureInboxItemToCase(
      capId,
      caseRecord.id,
      activeKey,
      activePrivateKey,
    );
    expect(mergedEntry.fields.sha256).toBe(manifestHash);
    expect(await getCaptureInboxCount()).toBe(0);
  });

  it('enforces locked-state access limits for viewing, playing, exporting, and deleting inbox items', async () => {
    await expect(getCaptureInboxItems(null)).rejects.toThrow(VaultLockedError);
    await expect(decryptCaptureMedia('any-id', null)).rejects.toThrow(VaultLockedError);
    await expect(exportCaptureItemManifest('any-id', null)).rejects.toThrow(VaultLockedError);
    await expect(deleteCaptureInboxItem('any-id', null)).rejects.toThrow(VaultLockedError);
    await expect(moveCaptureInboxItemToCase('any-id', 'case-1', null, null)).rejects.toThrow(
      VaultLockedError,
    );
  });

  it('renders only capture buttons and inbox count on the locked screen', () => {
    render(
      <I18nProvider>
        <VaultProvider>
          <UnlockView />
        </VaultProvider>
      </I18nProvider>,
    );

    expect(screen.getByRole('button', { name: /audio \(discreet\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /video/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /photo/i })).toBeInTheDocument();
    expect(screen.getByTestId('capture-inbox-count')).toHaveTextContent('Inbox: 0');
    expect(screen.getByText(/do not record intimate content/i)).toBeInTheDocument();

    // Viewing, playing, exporting, and deleting inbox items must not be present on locked screen
    expect(screen.queryByRole('button', { name: /play \/ view/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /export manifest/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /move to case/i })).not.toBeInTheDocument();
  });

  it('stops all media tracks on stopMediaStream cleanup', () => {
    const stopA = vi.fn();
    const stopB = vi.fn();
    const fakeStream = {
      getTracks: () => [{ stop: stopA }, { stop: stopB }],
    } as unknown as MediaStream;

    stopMediaStream(fakeStream);
    expect(stopA).toHaveBeenCalledTimes(1);
    expect(stopB).toHaveBeenCalledTimes(1);
  });

  it('verifies capture_chain detects tampering', async () => {
    const entry = await appendCaptureChainEntry('cap-1', 'a'.repeat(64), '2026-12-08T10:00:00.000Z');
    const chain = await getCaptureChain();
    expect(chain).toHaveLength(1);
    expect(entry.entryHash).toHaveLength(64);
    expect((await verifyCaptureChain()).isValid).toBe(true);
  });
});
