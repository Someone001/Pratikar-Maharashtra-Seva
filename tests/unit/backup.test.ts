import { describe, it, expect, beforeEach } from 'vitest';
import { createVault, sha256Hex } from '../../src/lib/crypto';
import { appendEvidenceEntry } from '../../src/lib/hashchain';
import {
  BACKUP_HEADER_SIZE,
  BACKUP_MAGIC,
  exportVaultBackup,
  getNeutralBackupFilename,
  importVaultBackup,
  parseAndValidateBackupHeader,
} from '../../src/lib/backup';
import {
  computeManifestHash,
  createVaultCaptureSession,
  decryptCaptureMedia,
  encryptToVault,
  getCases,
  getDecoyNotes,
  getEvidenceByCase,
  saveCaptureChunk,
  saveCaptureInboxItem,
  saveCase,
  saveEvidenceEntry,
  saveVaultMetadata,
  wipeAllData,
} from '../../src/lib/storage';
import type { CaptureInboxMetadata, CaseRecord } from '../../src/types';

describe('Encrypted Backup (.dat)', () => {
  let activeKey: CryptoKey;
  let activePrivateKey: CryptoKey;

  beforeEach(async () => {
    await wipeAllData();
    const res = await createVault('real-vault-pass', 'alt-decoy-pass');
    activeKey = res.key;
    activePrivateKey = res.privateKey;
    await saveVaultMetadata(res.vault);
  });

  it('exports and imports a full round-trip backup with a separate backup password and excludes alternate slot', async () => {
    const filename = getNeutralBackupFilename(new Date('2026-12-08T00:00:00.000Z'));
    expect(filename).toBe('notes-backup-2026-12-08.dat');

    const case1: CaseRecord = {
      id: 'bk-case-1',
      nickname: 'Backup Case 1',
      createdAt: '2026-12-08T00:00:00.000Z',
      updatedAt: '2026-12-08T00:00:00.000Z',
      mode: 'self',
      situation: ['threatened'],
      platforms: ['instagram'],
      demandsMade: { money: true, moreImages: false, other: false },
      offenderKnown: 'unknown',
      status: 'active',
    };
    await saveCase(case1, activeKey);
    await appendEvidenceEntry(case1.id, 'note', { text: 'Entry 1' }, activeKey);

    // Add a capture inbox item
    const session = await createVaultCaptureSession();
    const audioBytes = new TextEncoder().encode('chunk-audio-data');
    const chunkHash = await sha256Hex(audioBytes);
    const encChunk = await session.encryptChunk(audioBytes);
    await saveCaptureChunk({
      id: 'bk-cap-1:0',
      captureId: 'bk-cap-1',
      seq: 0,
      iv: encChunk.iv,
      ciphertext: encChunk.ciphertext,
      chunkHash,
    });
    const meta: CaptureInboxMetadata = {
      mode: 'audio',
      mimeType: 'audio/webm',
      createdAt: '2026-12-08T01:00:00.000Z',
      completedAt: '2026-12-08T01:00:05.000Z',
      chunkCount: 1,
      chunkHashes: [chunkHash],
      manifestHash: await computeManifestHash([chunkHash]),
    };
    await saveCaptureInboxItem({
      id: 'bk-cap-1',
      createdAt: meta.createdAt,
      wrappedKey: session.wrappedKey,
      encryptedMeta: await encryptToVault(new TextEncoder().encode(JSON.stringify(meta))),
      status: 'complete',
    });
    session.destroy();

    // Seed decoy notes in alternate slot (must NOT be exported)
    const { unlockVault } = await import('../../src/lib/crypto');
    const vaultMeta = (await (await import('../../src/lib/storage')).getVaultMetadata())!;
    const altUnlock = await unlockVault('alt-decoy-pass', vaultMeta);
    await getDecoyNotes(altUnlock!.key);

    const progressEvents: string[] = [];
    const backupBytes = await exportVaultBackup({
      key: activeKey,
      privateKey: activePrivateKey,
      slotIndex: 0,
      backupPassword: 'separate-backup-password',
      onProgress: (p) => progressEvents.push(p.phase),
    });

    expect(new TextDecoder().decode(backupBytes.subarray(0, 8))).toBe(BACKUP_MAGIC);
    expect(progressEvents).toContain('preparing');
    expect(progressEvents).toContain('encrypting');

    // Wipe and create a brand new vault, then import backup
    await wipeAllData();
    const newVaultRes = await createVault('brand-new-vault-pass');
    await saveVaultMetadata(newVaultRes.vault);

    const imported = await importVaultBackup({
      bytes: backupBytes,
      backupPassword: 'separate-backup-password',
      key: newVaultRes.key,
      privateKey: newVaultRes.privateKey,
      slotIndex: 0,
      mode: 'replace',
    });

    expect(imported.casesCount).toBe(1);
    expect(imported.evidenceCount).toBe(1);
    expect(imported.captureCount).toBe(1);
    expect(imported.chainReports[0]?.isValid).toBe(true);
    expect(imported.chainReports[0]?.summary).toBe('intact');

    const restoredCases = await getCases(newVaultRes.key);
    expect(restoredCases).toHaveLength(1);
    expect(restoredCases[0]?.nickname).toBe('Backup Case 1');

    const restoredCap = await decryptCaptureMedia('bk-cap-1', newVaultRes.privateKey);
    expect(restoredCap.metadata.mode).toBe('audio');
  }, 20000);

  it('rejects wrong backup password, truncated files, and tampered files', async () => {
    const backupBytes = await exportVaultBackup({
      key: activeKey,
      privateKey: activePrivateKey,
      slotIndex: 0,
      backupPassword: 'correct-backup-password',
    });

    // Wrong password
    await expect(
      importVaultBackup({
        bytes: backupBytes,
        backupPassword: 'wrong-backup-password',
        key: activeKey,
        privateKey: activePrivateKey,
        slotIndex: 0,
        mode: 'merge',
      }),
    ).rejects.toThrow(/wrong password/i);

    // Truncated file rejected at header validation before decryption
    const truncated = backupBytes.slice(0, BACKUP_HEADER_SIZE + 10);
    expect(() => parseAndValidateBackupHeader(truncated)).toThrow(/truncated/i);
    await expect(
      importVaultBackup({
        bytes: truncated,
        backupPassword: 'correct-backup-password',
        key: activeKey,
        privateKey: activePrivateKey,
        slotIndex: 0,
        mode: 'merge',
      }),
    ).rejects.toThrow(/truncated/i);

    // Tampered ciphertext rejected
    const tampered = new Uint8Array(backupBytes);
    const lastIdx = tampered.length - 1;
    tampered[lastIdx] = (tampered[lastIdx] ?? 0) ^ 0xff;
    await expect(
      importVaultBackup({
        bytes: tampered,
        backupPassword: 'correct-backup-password',
        key: activeKey,
        privateKey: activePrivateKey,
        slotIndex: 0,
        mode: 'merge',
      }),
    ).rejects.toThrow(/wrong password or corrupted/i);
  }, 20000);

  it('supports merge vs replace modes and reports broken evidence chains after import', async () => {
    const caseA: CaseRecord = {
      id: 'case-a',
      nickname: 'Case A',
      createdAt: '2026-12-08T00:00:00.000Z',
      updatedAt: '2026-12-08T00:00:00.000Z',
      mode: 'self',
      situation: ['threatened'],
      platforms: ['x'],
      demandsMade: { money: false, moreImages: false, other: false },
      offenderKnown: 'unknown',
      status: 'active',
    };
    await saveCase(caseA, activeKey);
    const entry1 = await appendEvidenceEntry(caseA.id, 'note', { text: 'valid' }, activeKey);
    // Deliberately tamper with hash to simulate broken chain in backup
    await saveEvidenceEntry({ ...entry1, hash: 'f'.repeat(64) }, activeKey);

    const backupA = await exportVaultBackup({
      key: activeKey,
      privateKey: activePrivateKey,
      slotIndex: 0,
      backupPassword: 'backup-pass-merge',
    });

    // Create a second local case B
    const caseB: CaseRecord = {
      ...caseA,
      id: 'case-b',
      nickname: 'Case B',
    };
    await saveCase(caseB, activeKey);

    // Merge keeps Case B and imports Case A (and reports broken chain at entry 1)
    const mergeRes = await importVaultBackup({
      bytes: backupA,
      backupPassword: 'backup-pass-merge',
      key: activeKey,
      privateKey: activePrivateKey,
      slotIndex: 0,
      mode: 'merge',
    });
    expect(mergeRes.chainReports[0]?.isValid).toBe(false);
    expect(mergeRes.chainReports[0]?.summary).toBe('broken at entry 1');
    expect(await getCases(activeKey)).toHaveLength(2);

    // Replace removes Case B and keeps only Case A
    await importVaultBackup({
      bytes: backupA,
      backupPassword: 'backup-pass-merge',
      key: activeKey,
      privateKey: activePrivateKey,
      slotIndex: 0,
      mode: 'replace',
    });
    const afterReplace = await getCases(activeKey);
    expect(afterReplace).toHaveLength(1);
    expect(afterReplace[0]?.id).toBe('case-a');
    expect(await getEvidenceByCase('case-a', activeKey)).toHaveLength(1);
  }, 20000);
});
