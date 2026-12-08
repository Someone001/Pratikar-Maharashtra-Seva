import React from 'react';
import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { VaultProvider, useVault } from '../../src/features/vault/VaultContext';

const LockTester: React.FC = () => {
  const { isInitialized, isUnlocked, activeKey, initVault, lock } = useVault();
  return (
    <div>
      <button type="button" onClick={() => void initVault('123456')}>
        Init
      </button>
      <button type="button" onClick={() => lock(true)}>
        Lock
      </button>
      <span data-testid="state">
        {isInitialized ? 'init' : 'uninit'}|{isUnlocked ? 'unlocked' : 'locked'}|
        {activeKey ? 'hasKey' : 'noKey'}
      </span>
    </div>
  );
};

describe('Single idempotent lock() behavior', () => {
  beforeEach(() => {
    localStorage.clear();
    window.location.hash = '#/cases';
  });

  it('purges keys, sets state to locked, resets hash, and is idempotent on repeated calls', async () => {
    render(
      <VaultProvider>
        <LockTester />
      </VaultProvider>,
    );

    fireEvent.click(screen.getByText('Init'));
    await waitFor(
      () => {
        expect(screen.getByTestId('state')).toHaveTextContent('init|unlocked|hasKey');
      },
      { timeout: 5000 },
    );

    // Press Lock repeatedly
    fireEvent.click(screen.getByText('Lock'));
    fireEvent.click(screen.getByText('Lock'));

    await waitFor(() => {
      expect(screen.getByTestId('state')).toHaveTextContent('init|locked|noKey');
    });
    expect(window.location.hash).toBe('#/');
  });
});
