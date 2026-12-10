import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { I18nProvider } from '../../src/lib/i18n';
import { VaultProvider, useVault } from '../../src/features/vault/VaultContext';
import { NotesLockView } from '../../src/features/notes/NotesLockView';
import { saveCase, getCases, wipeAllData } from '../../src/lib/storage';

const Harness: React.FC<{ onKey?: (k: CryptoKey) => void }> = ({ onKey }) => {
  const { isUnlocked, activeKey } = useVault();
  React.useEffect(() => {
    if (isUnlocked && activeKey && onKey) onKey(activeKey);
  }, [isUnlocked, activeKey, onKey]);
  if (isUnlocked && activeKey) {
    return <div data-testid="unlocked-marker">unlocked</div>;
  }
  return <NotesLockView />;
};

describe('Secret password reset on NotesLockView', () => {
  beforeEach(async () => {
    await wipeAllData();
    localStorage.clear();
  });

  it('triple tap shows setup screen; abandoning keeps data; saving new passwords wipes old data', async () => {
    let firstKey: CryptoKey | null = null;
    const { unmount } = render(
      <I18nProvider>
        <VaultProvider>
          <Harness onKey={(k) => { firstKey = k; }} />
        </VaultProvider>
      </I18nProvider>,
    );

    // 1. Initial setup
    await screen.findByText('Create passwords');
    fireEvent.change(screen.getByLabelText('Main password'), { target: { value: 'OldMain123!' } });
    fireEvent.change(screen.getByLabelText('Notes password'), { target: { value: 'OldNotes456!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save passwords' }));
    await screen.findByTestId('unlocked-marker', {}, { timeout: 10000 });

    // Seed a case into IndexedDB while unlocked
    await saveCase(
      {
        id: 'old-case-1',
        nickname: 'Old Case',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        mode: 'self',
        platforms: ['Instagram'],
        situation: 'sextortion',
        offenderRelationship: 'unknown',
        minorInvolved: false,
      },
      firstKey!,
    );
    unmount();

    // 2. Re-render locked -> triple tap logo -> setup screen appears
    const view2 = render(
      <I18nProvider>
        <VaultProvider>
          <Harness />
        </VaultProvider>
      </I18nProvider>,
    );
    await screen.findByText('Locked notes');
    const logo = screen.getByText('📝');
    fireEvent.click(logo);
    fireEvent.click(logo);
    fireEvent.click(logo);
    await screen.findByText('Create passwords');

    // 3. Abandoning without saving keeps old data
    view2.unmount();
    expect(await getCases(firstKey!)).toHaveLength(1);

    // 4. Triple tap again and save new passwords -> old data is wiped
    let newKey: CryptoKey | null = null;
    render(
      <I18nProvider>
        <VaultProvider>
          <Harness onKey={(k) => { newKey = k; }} />
        </VaultProvider>
      </I18nProvider>,
    );
    await screen.findByText('Locked notes');
    const logo2 = screen.getByText('📝');
    fireEvent.click(logo2);
    fireEvent.click(logo2);
    fireEvent.click(logo2);
    await screen.findByText('Create passwords');

    fireEvent.change(screen.getByLabelText('Main password'), { target: { value: 'NewMain789!' } });
    fireEvent.change(screen.getByLabelText('Notes password'), { target: { value: 'NewNotes012!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save passwords' }));

    await screen.findByTestId('unlocked-marker', {}, { timeout: 10000 });
    expect(await getCases(newKey!)).toHaveLength(0);
  }, 20000);
});
