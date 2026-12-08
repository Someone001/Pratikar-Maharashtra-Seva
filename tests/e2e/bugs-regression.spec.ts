import { test, expect } from '@playwright/test';

test.describe('Bug Regression Suite (Playwright)', () => {
  test('Bug 1: Emergency delete resets to first-run screen, then new vault -> lock -> reload -> unlock works', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /English/i }).click();

    // Create vault via My cases
    await page.getByRole('button', { name: /My cases/i }).click();
    await page.getByPlaceholder('123456').fill('112233');
    await page.getByRole('button', { name: /Save & continue/i }).click();

    // Go to More -> Settings -> Emergency delete
    await page.getByRole('link', { name: /More/i }).click();
    await page.getByRole('button', { name: /Settings/i }).click();
    await page.getByRole('button', { name: /Emergency delete/i }).click();
    const holdBtn = page.getByRole('button', { name: 'Hold 3s to delete' });
    const box = await holdBtn.boundingBox();
    if (!box) throw new Error('Hold button missing');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(3200);
    await page.mouse.up();

    // First-run language picker must appear
    await expect(page.getByText('Choose your language')).toBeVisible();

    // Create a new vault, lock, reload, and unlock
    await page.getByRole('button', { name: /English/i }).click();
    await page.getByRole('button', { name: /My cases/i }).click();
    await page.getByPlaceholder('123456').fill('445566');
    await page.getByRole('button', { name: /Save & continue/i }).click();

    await page.getByRole('button', { name: /lock/i }).first().click();
    await expect(page.getByLabel(/passphrase/i)).toBeVisible();

    await page.reload();
    await expect(page.getByLabel(/passphrase/i)).toBeVisible();

    await page.getByLabel(/passphrase/i).fill('445566');
    await page.getByRole('button', { name: /unlock/i }).click();
    await expect(page.getByText(/You are safe here/i)).toBeVisible();
  });

  test('Bug 2: Case summary wraps long URLs, hashes, and Devanagari text with zero horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 794, height: 1123 }); // A4 portrait pixel width at 96dpi
    await page.goto('/');
    await page.getByRole('button', { name: /English/i }).click();

    await page.getByRole('button', { name: /My cases/i }).click();
    await page.getByPlaceholder('123456').fill('778899');
    await page.getByRole('button', { name: /Save & continue/i }).click();

    await page.getByRole('button', { name: 'New Case' }).first().click();
    await page.getByPlaceholder('e.g., Case 1').fill('A4 Print Case मराठी / हिन्दी');
    await page.getByLabel('Reporting Mode').selectOption('self');
    await page.getByLabel('Being threatened with sharing / sextortion / blackmail').check();
    await page.getByRole('button', { name: 'Save Case' }).click();
    await expect(page.getByText(/A4 Print Case/i).first()).toBeVisible();

    // Add evidence with long URL and Marathi/Hindi text
    await page.evaluate(() => {
      window.location.hash = '#/evidence';
    });
    await page.getByRole('button', { name: 'Add Evidence Record' }).first().click();
    const longUrl = 'https://example.com/' + 'very-long-segment-'.repeat(8);
    await page
      .getByPlaceholder(/record factual observations/i)
      .fill(`संमती नसलेली सामग्री / धमकी ${longUrl}`);
    await page.getByRole('button', { name: 'Save' }).click();

    // Open Police Summary
    await page.evaluate(() => {
      window.location.hash = '#/documents';
    });
    await expect(page.getByText(/Case & Evidence Summary/i)).toBeVisible();
    await expect(page.getByText(/संमती नसलेली सामग्री/i)).toBeVisible();

    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(overflow).toBe(false);
  });
});
