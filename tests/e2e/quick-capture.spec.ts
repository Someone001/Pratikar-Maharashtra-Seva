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

    // 1. Language picker -> Home
    await page.getByRole('button', { name: /English/i }).click();
    await expect(page.getByText('You are safe here')).toBeVisible();

    // 2. Tap Record proof -> prompts to lock private space with PIN
    await page.getByRole('button', { name: /Record proof/i }).click();
    await expect(page.getByText('Lock your private space')).toBeVisible();
    await page.getByPlaceholder('123456').fill('123456');
    await page.getByRole('button', { name: /Save & continue/i }).click();

    // 3. Lock the private space to reach the lock screen
    await page.getByRole('button', { name: /lock/i }).first().click();
    await expect(page.getByTestId('capture-inbox-count')).toHaveText('Inbox: 0');

    // 4. Record video while locked
    await page.getByRole('button', { name: /^Video$/i }).click();
    await expect(page.getByText(/Recording video/i)).toBeVisible();
    await page.waitForTimeout(800);

    // 5. Stop & seal to inbox
    await page.getByRole('button', { name: /Stop & Seal to Inbox/i }).click();
    await expect(page.getByText(/Saved securely on this device\. Log in to view\./i)).toBeVisible();
    await expect(page.getByTestId('capture-inbox-count')).toHaveText('Inbox: 1');

    // 6. Reload the page to verify IndexedDB persistence across reload
    await page.reload();
    await expect(page.getByTestId('capture-inbox-count')).toHaveText('Inbox: 1');

    // 7. Unlock and open Quick Capture inbox via More
    await page.getByLabel(/passphrase/i).fill('123456');
    await page.getByRole('button', { name: /unlock/i }).click();
    await page.getByRole('link', { name: /More/i }).click();
    await page.getByRole('button', { name: /Quick Capture inbox/i }).click();
    await expect(page.getByText('Quick Capture Inbox')).toBeVisible();
    await expect(page.getByText('VIDEO')).toBeVisible();
    await expect(page.getByText(/SHA-256:/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Play \/ View/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Export \(encrypted\)/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Delete/i })).toBeVisible();
  });
});
