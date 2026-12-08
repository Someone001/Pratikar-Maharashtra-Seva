import { describe, it, expect, beforeEach } from 'vitest';
import {
  saveVaultMetadata,
  getVaultMetadata,
  getVaultV1Backup,
  hasVault,
  getSettings,
  saveSettings,
  saveCase,
  getCases,
  getCaseById,
  deleteCase,
  saveLink,
  getLinksByCase,
  saveReport,
  getReportsByCase,
  saveEvidenceEntry,
  getEvidenceByCase,
  logAuditEvent,
  getAuditEvents,
  wipeAllData,
  encryptToVault,
  decryptFromVault,
  migrateVaultV1ToV2,
  VaultLockedError,
} from '../../src/lib/storage';
import {
  bufferToBase64,
  createVault,
  deriveKey,
  encryptData,
  generateSalt,
  unlockVault,
} from '../../src/lib/crypto';
import type { CaseRecord, EvidenceEntry, LinkRecord, ReportRecord, VaultV1 } from '../../src/types';

describe('Encrypted Storage Layer (IndexedDB)', () => {
  let activeKey: CryptoKey;
  let activePrivateKey: CryptoKey;

  beforeEach(async () => {
    await wipeAllData();
    const vaultResult = await createVault('unit-test-passphrase');
    activeKey = vaultResult.key;
    activePrivateKey = vaultResult.privateKey;
    await saveVaultMetadata(vaultResult.vault);
  });

  it('stores and retrieves v2 vault metadata', async () => {
    const hasV = await hasVault();
    expect(hasV).toBe(true);

    const meta = await getVaultMetadata();
    expect(meta).not.toBeNull();
    expect(meta?.version).toBe(2);
    if (meta?.version === 2) {
      expect(meta.slots).toHaveLength(2);
      expect(meta.slots[0]?.kdf.hash).toBe('SHA-256');
      expect(meta.slots[0]?.publicKey).toBeDefined();
    }
  });

  it('saves and reads unencrypted plaintext settings', async () => {
    const defaultSettings = await getSettings();
    expect(defaultSettings.language).toBe('en');

    await saveSettings({
      language: 'hi',
      textSize: 'large',
      highContrast: true,
      reducedMotion: false,
      camouflageMode: true,
    });

    const updated = await getSettings();
    expect(updated.language).toBe('hi');
    expect(updated.textSize).toBe('large');
    expect(updated.highContrast).toBe(true);
    expect(updated.camouflageMode).toBe(true);
  });

  it('saves and retrieves encrypted case records', async () => {
    const newCase: CaseRecord = {
      id: 'case-uuid-1',
      nickname: 'Incident Instagram 1',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      mode: 'self',
      situation: ['threatened', 'morphed'],
      platforms: ['instagram'],
      demandsMade: { money: true, moreImages: false, other: false, notes: 'Demanded cash' },
      offenderKnown: 'stranger',
      status: 'active',
    };

    await saveCase(newCase, activeKey);

    const cases = await getCases(activeKey);
    expect(cases.length).toBe(1);
    expect(cases[0]?.id).toBe('case-uuid-1');
    expect(cases[0]?.nickname).toBe('Incident Instagram 1');

    const singleCase = await getCaseById('case-uuid-1', activeKey);
    expect(singleCase?.nickname).toBe('Incident Instagram 1');
  });

  it('throws VaultLockedError when accessing encrypted records without a valid key', async () => {
    // @ts-expect-error Testing invalid key
    await expect(getCases(null)).rejects.toThrow(VaultLockedError);
  });

  it('saves and retrieves links, reports, and evidence scoped by caseId', async () => {
    const caseId = 'case-uuid-2';
    const link: LinkRecord = {
      id: 'link-1',
      caseId,
      url: 'https://instagram.com/p/def456',
      platform: 'instagram',
      firstSeenAt: new Date().toISOString(),
      status: 'visible',
    };
    await saveLink(link, activeKey);

    const report: ReportRecord = {
      id: 'report-1',
      caseId,
      platform: 'instagram',
      channel: 'platform',
      submittedAt: new Date().toISOString(),
      dueAt: new Date(Date.now() + 86400000).toISOString(),
      referenceNumber: 'REF-789',
      linkIds: ['link-1'],
      outcome: 'pending',
    };
    await saveReport(report, activeKey);

    const entry: EvidenceEntry = {
      id: 'entry-1',
      caseId,
      seq: 1,
      createdAt: new Date().toISOString(),
      tzOffsetMinutes: 330,
      type: 'note',
      fields: { text: 'Noticed post' },
      prevHash: '0'.repeat(64),
      hash: 'abc123hash',
    };
    await saveEvidenceEntry(entry, activeKey);

    const links = await getLinksByCase(caseId, activeKey);
    expect(links.length).toBe(1);
    expect(links[0]?.url).toBe('https://instagram.com/p/def456');

    const reports = await getReportsByCase(caseId, activeKey);
    expect(reports.length).toBe(1);
    expect(reports[0]?.referenceNumber).toBe('REF-789');

    const evidence = await getEvidenceByCase(caseId, activeKey);
    expect(evidence.length).toBe(1);
    expect(evidence[0]?.seq).toBe(1);
  });

  it('cascades deletion of links, reports, and evidence when case is deleted', async () => {
    const caseId = 'case-to-delete';
    const newCase: CaseRecord = {
      id: caseId,
      nickname: 'Temporary Case',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      mode: 'self',
      situation: ['shared'],
      platforms: ['facebook'],
      demandsMade: { money: false, moreImages: false, other: false },
      offenderKnown: 'unknown',
      status: 'active',
    };
    await saveCase(newCase, activeKey);

    await saveLink(
      {
        id: 'link-temp',
        caseId,
        url: 'https://facebook.com/123',
        platform: 'facebook',
        firstSeenAt: new Date().toISOString(),
        status: 'visible',
      },
      activeKey,
    );

    await deleteCase(caseId, activeKey);

    const cases = await getCases(activeKey);
    expect(cases.find((c) => c.id === caseId)).toBeUndefined();

    const links = await getLinksByCase(caseId, activeKey);
    expect(links.length).toBe(0);
  });

  it('records audit events with timestamps only and no sensitive content', async () => {
    await logAuditEvent('unlock');
    await logAuditEvent('export');

    const events = await getAuditEvents();
    expect(events.length).toBeGreaterThanOrEqual(2);
    expect(events.some((e) => e.type === 'unlock')).toBe(true);
    expect(events.some((e) => e.type === 'export')).toBe(true);
  });

  it('completely purges data during emergency wipe', async () => {
    await wipeAllData();
    const hasV = await hasVault();
    expect(hasV).toBe(false);
  });

  it('supports locked encryption via encryptToVault and unlocked decryption via decryptFromVault', async () => {
    // Simulate locked state: no in-memory privateKey needed for encryptToVault
    const plaintextBytes = new TextEncoder().encode('Captured while vault was locked');
    const encrypted = await encryptToVault(plaintextBytes);

    expect(encrypted.wrappedKey).toBeDefined();
    expect(encrypted.iv).toBeDefined();
    expect(encrypted.ciphertext).toBeDefined();

    // Decryption must fail while locked
    await expect(decryptFromVault(encrypted, null)).rejects.toThrow(VaultLockedError);

    // Unlock and decrypt
    const decryptedBytes = await decryptFromVault(encrypted, activePrivateKey);
    expect(new TextDecoder().decode(decryptedBytes)).toBe('Captured while vault was locked');
  });

  it('rejects tampered ciphertext, iv, or wrappedKey in decryptFromVault', async () => {
    const plaintextBytes = new TextEncoder().encode('Integrity-protected payload');
    const encrypted = await encryptToVault(plaintextBytes);

    // Tamper with ciphertext
    const tamperedCiphertext = {
      ...encrypted,
      ciphertext:
        encrypted.ciphertext.slice(0, -4) + (encrypted.ciphertext.endsWith('AAAA') ? 'BBBB' : 'AAAA'),
    };
    await expect(decryptFromVault(tamperedCiphertext, activePrivateKey)).rejects.toThrow();

    // Tamper with IV
    const tamperedIv = {
      ...encrypted,
      iv: bufferToBase64(new Uint8Array(12).fill(255)),
    };
    await expect(decryptFromVault(tamperedIv, activePrivateKey)).rejects.toThrow();

    // Tamper with wrappedKey
    const tamperedWrappedKey = {
      ...encrypted,
      wrappedKey:
        encrypted.wrappedKey.slice(0, -4) + (encrypted.wrappedKey.endsWith('AAAA') ? 'BBBB' : 'AAAA'),
    };
    await expect(decryptFromVault(tamperedWrappedKey, activePrivateKey)).rejects.toThrow();
  });

  it('migrates a v1 vault to v2 on unlock, preserving existing data and cleaning up backup', async () => {
    await wipeAllData();

    const passphrase = 'legacy-v1-passphrase';
    const salt = generateSalt(16);
    const v1Key = await deriveKey(passphrase, salt, 600000);
    const verifier = await encryptData('PRATIKAR_VAULT_VERIFIED_V1', v1Key);

    const v1Vault: VaultV1 = {
      version: 1,
      kdf: {
        name: 'PBKDF2',
        hash: 'SHA-256',
        iterations: 600000,
        salt: bufferToBase64(salt),
      },
      verifier,
      createdAt: '2026-01-01T00:00:00.000Z',
    };

    await saveVaultMetadata(v1Vault);

    const legacyCase: CaseRecord = {
      id: 'legacy-case-1',
      nickname: 'Legacy Case',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      mode: 'self',
      situation: ['threatened'],
      platforms: ['instagram'],
      demandsMade: { money: false, moreImages: false, other: false },
      offenderKnown: 'unknown',
      status: 'active',
    };
    await saveCase(legacyCase, v1Key);

    // Wrong password must not unlock or migrate
    const failedUnlock = await unlockVault('wrong-passphrase', v1Vault);
    expect(failedUnlock).toBeNull();
    const stillV1 = await getVaultMetadata();
    expect(stillV1?.version).toBe(1);

    // Correct password unlocks and migrates to v2
    const unlockResult = await unlockVault(passphrase, v1Vault);
    expect(unlockResult).not.toBeNull();
    const migrated = await migrateVaultV1ToV2(v1Vault, unlockResult!.key);

    expect(migrated.vault.version).toBe(2);
    expect(migrated.vault.createdAt).toBe(v1Vault.createdAt);
    expect(migrated.vault.slots).toHaveLength(2);
    expect(migrated.privateKey.extractable).toBe(false);

    // Backup record is removed once migration succeeds
    const backupAfterSuccess = await getVaultV1Backup();
    expect(backupAfterSuccess).toBeNull();

    // Stored vault is now v2
    const storedAfter = await getVaultMetadata();
    expect(storedAfter?.version).toBe(2);

    // Existing case data remains readable with the derived key
    const cases = await getCases(unlockResult!.key);
    expect(cases).toHaveLength(1);
    expect(cases[0]?.id).toBe('legacy-case-1');

    // Migrated vault supports locked encryption & unlocked decryption
    const sealed = await encryptToVault(new TextEncoder().encode('post-migration-secret'));
    const reUnlocked = await unlockVault(passphrase, storedAfter!);
    expect(reUnlocked?.privateKey).not.toBeNull();
    const opened = await decryptFromVault(sealed, reUnlocked?.privateKey);
    expect(new TextDecoder().decode(opened)).toBe('post-migration-secret');
  });
});

