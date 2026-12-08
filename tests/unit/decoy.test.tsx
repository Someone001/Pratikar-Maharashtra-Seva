import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { I18nProvider } from '../../src/lib/i18n';
import { VaultProvider, useVault } from '../../src/features/vault/VaultContext';
import { UnlockView } from '../../src/features/vault/UnlockView';
import { DailyNotesView } from '../../src/features/decoy/DailyNotesView';
import { createVault, unlockVault } from '../../src/lib/crypto';
import {
  decryptCaptureMedia,
  encryptToVault,
  getCaptureInboxItems,
  getCases,
  getDecoyNotes,
  getVaultMetadata,
  saveCaptureInboxItem,
  saveCase,
  saveVaultMetadata,
  updateAlternatePassphrase,
  wipeAllData,
} from '../../src/lib/storage';
import type { CaseRecord } from '../../src/types';

describe('Two-Slot Alternate (Decoy) Vault', () => {
  beforeEach(async () => {
    await wipeAllData();
  });

  it('always creates two slots of identical structure and field lengths, even without an alternate password', async () => {
    const { vault: singleVault } = await createVault('real-passphrase-1');
    expect(singleVault.slots).toHaveLength(2);

    const s0 = singleVault.slots[0]!;
    const s1 = singleVault.slots[1]!;
    expect(s1.kdf.name).toBe(s0.kdf.name);
    expect(s1.kdf.hash).toBe(s0.kdf.hash);
    expect(s1.kdf.iterations).toBe(s0.kdf.iterations);
    expect(s1.kdf.salt.length).toBe(s0.kdf.salt.length);
    expect(s1.verifier.iv.length).toBe(s0.verifier.iv.length);
    expect(s1.verifier.ciphertext.length).toBe(s0.verifier.ciphertext.length);
    expect(s1.publicKey.length).toBe(s0.publicKey.length);
    expect(s1.wrappedPrivateKey.iv.length).toBe(s0.wrappedPrivateKey.iv.length);
    expect(s1.wrappedPrivateKey.ciphertext.length).toBe(s0.wrappedPrivateKey.ciphertext.length);
  });

  it('unlocks both real and alternate passwords, runs both PBKDF2 derivations, and gives identical wrong-password failure', async () => {
    const { vault } = await createVault('real-passphrase-2026', 'alt-passphrase-2026');
    await saveVaultMetadata(vault);

    const deriveSpy = vi.spyOn(crypto.subtle, 'deriveKey');

    const realUnlock = await unlockVault('real-passphrase-2026', vault);
    expect(realUnlock?.slotIndex).toBe(0);
    expect(deriveSpy).toHaveBeenCalledTimes(2);

    deriveSpy.mockClear();
    const altUnlock = await unlockVault('alt-passphrase-2026', vault);
    expect(altUnlock?.slotIndex).toBe(1);
    expect(deriveSpy).toHaveBeenCalledTimes(2);

    deriveSpy.mockClear();
    const badUnlock = await unlockVault('wrong-passphrase-2026', vault);
    expect(badUnlock).toBeNull();
    expect(deriveSpy).toHaveBeenCalledTimes(2);

    deriveSpy.mockRestore();
  }, 20000);

  it('isolates alternate slot keys from real cases and capture inbox', async () => {
    const { vault, key: realKey } = await createVault('real-vault-key', 'alt-vault-key');
    await saveVaultMetadata(vault);

    const realCase: CaseRecord = {
      id: 'real-case-isolated',
      nickname: 'Confidential Real Case',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      mode: 'self',
      situation: ['threatened'],
      platforms: ['instagram'],
      demandsMade: { money: true, moreImages: false, other: false },
      offenderKnown: 'unknown',
      status: 'active',
    };
    await saveCase(realCase, realKey);

    const sealedCapture = await encryptToVault(new TextEncoder().encode('real-capture-meta'));
    await saveCaptureInboxItem({
      id: 'cap-isolated-1',
      createdAt: new Date().toISOString(),
      wrappedKey: 'dGVzdA==',
      encryptedMeta: sealedCapture,
      status: 'complete',
    });

    const altUnlock = await unlockVault('alt-vault-key', vault);
    expect(altUnlock).not.toBeNull();
    const altKey = altUnlock!.key;
    const altPrivateKey = altUnlock!.privateKey!;

    // Alternate key cannot decrypt real cases
    const casesReadWithAlt = await getCases(altKey);
    expect(casesReadWithAlt).toHaveLength(0);

    // Alternate private key cannot decrypt real capture inbox items
    await expect(getCaptureInboxItems(altPrivateKey)).rejects.toThrow();
    await expect(decryptCaptureMedia('cap-isolated-1', altPrivateKey)).rejects.toThrow();

    // Alternate notes cannot be decrypted with real key
    const decoyNotes = await getDecoyNotes(altKey);
    expect(decoyNotes.length).toBeGreaterThan(0);
    // Reading decoy notes with realKey yields no decrypted notes (and does not leak alt notes)
    const notesWithRealKey = await getDecoyNotes(realKey);
    expect(notesWithRealKey).toHaveLength(0);
  }, 20000);

  it('requires the real password to change or remove the alternate password', async () => {
    const { vault } = await createVault('real-master-pass', 'initial-alt-pass');
    await saveVaultMetadata(vault);

    // Alternate password cannot change itself
    await expect(updateAlternatePassphrase('initial-alt-pass', 'new-alt-pass')).rejects.toThrow();

    // Wrong password cannot change or remove alternate password
    await expect(updateAlternatePassphrase('wrong-pass', null)).rejects.toThrow();

    // Real password can change alternate password
    await updateAlternatePassphrase('real-master-pass', 'updated-alt-pass');
    const updatedVault = (await getVaultMetadata())!;
    expect(await unlockVault('initial-alt-pass', updatedVault)).toBeNull();
    expect((await unlockVault('updated-alt-pass', updatedVault))?.slotIndex).toBe(1);

    // Real password can remove alternate password (replaces slot 1 with random data)
    await updateAlternatePassphrase('real-master-pass', null);
    const clearedVault = (await getVaultMetadata())!;
    expect(await unlockVault('updated-alt-pass', clearedVault)).toBeNull();
    expect((await unlockVault('real-master-pass', clearedVault))?.slotIndex).toBe(0);
  }, 20000);

  it('renders Daily Notes & Task Checklist in alternate slot without revealing slot identity or real data', async () => {
    const { vault } = await createVault('real-ui-pass', 'alt-ui-pass');
    await saveVaultMetadata(vault);

    const Harness = () => {
      const { isUnlocked, activeSlotIndex } = useVault();
      if (!isUnlocked) return <UnlockView />;
      if (activeSlotIndex === 1) return <DailyNotesView />;
      return <div>Real Workspace</div>;
    };

    render(
      <I18nProvider>
        <VaultProvider>
          <Harness />
        </VaultProvider>
      </I18nProvider>,
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/passphrase/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/passphrase/i), {
      target: { value: 'alt-ui-pass' },
    });
    fireEvent.click(screen.getByRole('button', { name: /unlock/i }));

    await waitFor(
      () => {
        expect(screen.getByText('Daily Notes & Task Checklist')).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    // Pre-filled harmless demo notes are visible and editable
    await waitFor(
      () => {
        expect(screen.getByText('Grocery & Household List')).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    // No mention of decoy, alternate slot, Quick Capture, evidence, backups, or cases
    expect(screen.queryByText(/decoy/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/quick capture/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/evidence/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Real Workspace/i)).not.toBeInTheDocument();
  });
});
