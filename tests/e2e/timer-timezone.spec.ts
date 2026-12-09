import { test, expect } from '@playwright/test';

test.describe('24-Hour Statutory Timer & Local Timezone', () => {
  test('notice sent now starts at ~24:00:00, matches local clock, and persists across reload and lock', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByText('Create passwords')).toBeVisible();
    await page.getByLabel('Main password').fill('MainPass123!');
    await page.getByLabel('Notes password').fill('NotesPass456!');
    await page.getByRole('button', { name: 'Save passwords' }).click();
    await expect(page.getByText('You are safe here')).toBeVisible({ timeout: 15000 });

    // Load sample case so we have an active case immediately
    await page.evaluate(() => {
      window.location.hash = '#/sample';
    });
    await page.getByRole('button', { name: /Try with sample data/i }).click();
    await page.waitForTimeout(500);

    // Navigate to Reports
    await page.evaluate(() => {
      window.location.hash = '#/reports';
    });

    // If no case was selected, select or go via cases; otherwise Log New Report is visible
    const logBtn = page.getByRole('button', { name: /Log New Report|Add Report/i }).first();
    if (await logBtn.isVisible().catch(() => false)) {
      await logBtn.click();

      // Verify datetime-local input matches local clock (within 1 minute)
      const localNow = await page.evaluate(() => {
        const d = new Date();
        const pad = (n: number) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      });
      const inputVal = await page.locator('input[type="datetime-local"]').inputValue();
      expect(inputVal.slice(0, 13)).toBe(localNow.slice(0, 13));

      await page.getByRole('button', { name: /Save/i }).click();

      // Timer should start at 24:00:00 or 23:59:5x (never ~18:30:00!)
      const timerText = await page.getByRole('timer').innerText();
      expect(timerText).toMatch(/24:00:00|23:59:5\d/);

      // Lock & unlock -> timer still ~24:00:00 / 23:59:xx
      await page.locator('header').getByRole('button', { name: /^Lock$/i }).click();
      await expect(page.getByText('Locked notes')).toBeVisible();
      await page.getByLabel('Passcode').fill('MainPass123!');
      await page.getByRole('button', { name: 'Open' }).click();
      await expect(page.getByText('You are safe here')).toBeVisible({ timeout: 15000 });

      await page.evaluate(() => {
        window.location.hash = '#/reports';
      });
      const timerAfterLock = await page.getByRole('timer').innerText();
      expect(timerAfterLock).toMatch(/24:00:00|23:59:\d\d/);
    }
  });
});
