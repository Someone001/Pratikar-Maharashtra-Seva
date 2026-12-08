import { test, expect } from '@playwright/test';

test.describe('10 December Demo Stability Gate', () => {
  test('sample data load/erase, proof timeline check, backup export, both install options, and zero console/page errors', async ({
    page,
    request,
  }) => {
    // Verify both manifests are served
    const mainManifest = await request.get('/manifest.webmanifest');
    expect(mainManifest.ok()).toBe(true);
    const notesManifest = await request.get('/manifest-notes.webmanifest');
    expect(notesManifest.ok()).toBe(true);

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto('/');
    await page.getByRole('button', { name: /English/i }).click();
    await page.getByRole('button', { name: /My cases/i }).click();
    await page.getByPlaceholder('123456').fill('112233');
    await page.getByRole('button', { name: /Save & continue/i }).click();

    // 1. Settings -> Advanced -> Try with sample data & Erase sample data
    await page.getByRole('link', { name: /More/i }).click();
    await page.getByRole('button', { name: /Settings/i }).click();
    await page.evaluate(() => {
      const ev = new Event('beforeinstallprompt');
      (ev as unknown as { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }).prompt = async () => {};
      (ev as unknown as { userChoice: Promise<{ outcome: string }> }).userChoice = Promise.resolve({ outcome: 'dismissed' });
      window.dispatchEvent(ev);
    });
    await page.locator('details summary').click();

    // Verify both install options are present when installable
    await expect(page.getByText(/Install as Pratikar/i)).toBeVisible();
    await expect(page.getByText(/Install as Notes/i)).toBeVisible();

    await page.getByRole('button', { name: /Try with sample data/i }).click();
    await expect(page.getByRole('button', { name: /My cases/i })).toBeVisible();

    // Verify fake sample case exists in My cases
    await page.getByRole('link', { name: /My cases/i }).click();
    await expect(page.getByText(/Demo Case/i)).toBeVisible();

    // Verify Proof timeline check works on the sample case
    await page.evaluate(() => {
      window.location.hash = '#/evidence';
    });
    await page.getByRole('button', { name: /Check proof timeline/i }).click();
    await expect(page.getByText(/Proof timeline is intact/i)).toBeVisible();

    // Erase sample data
    await page.getByRole('link', { name: /More/i }).click();
    await page.getByRole('button', { name: /Settings/i }).click();
    await page.locator('details summary').click();
    await page.getByRole('button', { name: /Erase sample data/i }).click();
    await expect(page.getByText('Sample data erased.')).toBeVisible();

    // 2. Backup export updates Last backup: today
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Backup/i }).click();
    await page.getByLabel('Backup password').first().fill('BackupPass123!');
    await page.getByLabel('Confirm Backup Password').fill('BackupPass123!');
    await page.getByRole('button', { name: /Export backup/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^notes-backup-.*\.dat$/);
    await expect(page.getByText(/Locked backup saved/i)).toBeVisible();

    await page.getByRole('button', { name: /Close/i }).first().click();
    await page.getByRole('link', { name: /Home/i }).click();
    await expect(page.getByText('Last backup: today')).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
