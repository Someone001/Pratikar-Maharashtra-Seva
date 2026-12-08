import { describe, it, expect, beforeEach } from 'vitest';
import { createVault } from '../../src/lib/crypto';
import { appendEvidenceEntry, verifyEvidenceChain } from '../../src/lib/hashchain';
import {
  getEvidenceByCase,
  getVaultMetadata,
  hasVault,
  saveCase,
  saveEvidenceEntry,
  saveVaultMetadata,
  wipeAllData,
} from '../../src/lib/storage';
import type { CaseRecord } from '../../src/types';

describe('Bug Regression Suite (Vitest)', () => {
  beforeEach(async () => {
    await wipeAllData();
  });

  it('Bug 1: wipeAllData clears IndexedDB cleanly and restores uninitialized state', async () => {
    const { vault } = await createVault('wipe-test-pass');
    await saveVaultMetadata(vault);
    expect(await hasVault()).toBe(true);

    await wipeAllData();
    expect(await hasVault()).toBe(false);
    expect(await getVaultMetadata()).toBeNull();
  });

  it('Bug 3: serializes rapid concurrent appends, handles undefined fields & Unicode NFC/NFD, and survives reload', async () => {
    const { vault, key } = await createVault('hash-race-pass');
    await saveVaultMetadata(vault);

    const caseRec: CaseRecord = {
      id: 'race-case-1',
      nickname: 'Race Test',
      createdAt: '2026-12-08T00:00:00.000Z',
      updatedAt: '2026-12-08T00:00:00.000Z',
      mode: 'self',
      situation: ['threatened'],
      platforms: ['instagram'],
      demandsMade: { money: false, moreImages: false, other: false },
      offenderKnown: 'unknown',
      status: 'active',
    };
    await saveCase(caseRec, key);

    // 10 rapid concurrent appends with undefined fields and Devanagari/combining Unicode
    const combiningText = 'नि\u0915\u093e\u0932 धमकी e\u0301'.normalize('NFD');
    await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        appendEvidenceEntry(
          caseRec.id,
          'note',
          {
            text: `${combiningText} #${idx + 1}`,
            optionalField: undefined,
          },
          key,
        ),
      ),
    );

    const loaded = await getEvidenceByCase(caseRec.id, key);
    expect(loaded).toHaveLength(10);
    expect(loaded.map((e) => e.seq)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

    const res = await verifyEvidenceChain(loaded);
    expect(res.isValid).toBe(true);

    // Tamper entry #4 and check plain reason + technical detail
    const fourth = loaded[3]!;
    await saveEvidenceEntry({ ...fourth, fields: { text: 'tampered' } }, key);
    const reloadedAfterTamper = await getEvidenceByCase(caseRec.id, key);
    const failed = await verifyEvidenceChain(reloadedAfterTamper);
    expect(failed.isValid).toBe(false);
    expect(failed.brokenSeq).toBe(4);
    expect(failed.reason).toContain('#4');
    expect(failed.error).toBeDefined();
  }, 15000);
});
