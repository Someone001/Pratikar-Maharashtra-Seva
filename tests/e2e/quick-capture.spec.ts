import { test, expect } from '@playwright/test';

test.use({
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  },
  permissions: ['camera', 'microphone'],
});

test.describe('Quick Capture Smoke Test (Fake Media Devices)', () => {
  test('records video while locked, persists across reload, and is visible & playable in Quick Capture inbox after login', async ({
    page,
  }) => {
    await page.goto('/');

    // Complete onboarding (18+ -> Set up quick capture -> Vault setup)
    await page.getByRole('button', { name: /start/i }).click();
    await page.getByText('Yes, I am safe right now').click();
    await page.getByText('18 or older').click();

    await expect(page.getByText('Set up quick capture')).toBeVisible();
    await page.getByRole('button', { name: /Continue to Vault Setup/i }).click();

    await page
      .getByPlaceholder('Enter a strong passphrase or PIN (minimum 8 characters)')
      .fill('capture-smoke-2026');
    await page.getByPlaceholder('Re-enter your passphrase').fill('capture-smoke-2026');
    await page.getByRole('button', { name: 'Create Encrypted Vault & Continue' }).click();

    await expect(page.getByText('You are safe here')).toBeVisible();

    // Lock the vault to reach the lock screen
    await page.getByRole('button', { name: /lock/i }).first().click();
    await expect(page.getByTestId('capture-inbox-count')).toHaveText('Inbox: 0');

    // Record video while locked
    await page.getByRole('button', { name: /^Video$/i }).click();
    await expect(page.getByText(/Recording video/i)).toBeVisible();
    await page.waitForTimeout(800);

    // Stop & seal to inbox
    await page.getByRole('button', { name: /Stop & Seal to Inbox/i }).click();
    await expect(page.getByText(/Saved securely on this device\. Log in to view\./i)).toBeVisible();
    await expect(page.getByTestId('capture-inbox-count')).toHaveText('Inbox: 1');

    // Reload the page to verify IndexedDB persistence across reload
    await page.reload();
    await expect(page.getByTestId('capture-inbox-count')).toHaveText('Inbox: 1');

    // Unlock and open Quick Capture inbox
    await page.getByLabel(/passphrase/i).fill('capture-smoke-2026');
    await page.getByRole('button', { name: /unlock/i }).click();
    await expect(page.getByText(/Captured Evidence Waiting in Inbox/i)).toBeVisible();

    await page.getByRole('button', { name: /Review Inbox/i }).click();
    await expect(page.getByText('Quick Capture Inbox')).toBeVisible();
    await expect(page.getByText('VIDEO')).toBeVisible();
    await expect(page.getByText(/SHA-256:/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Play \/ View/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Export \(encrypted\)/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Delete/i })).toBeVisible();
  });
});
