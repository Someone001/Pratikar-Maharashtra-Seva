import { test, expect } from '@playwright/test';

test.describe('Backup Reminder & Safer Emergency Delete', () => {
  test('shows last backup status, triggers reminder after report, dismisses for the day, and enforces 3s hold-to-delete', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /English/i }).click();
    await page.getByRole('button', { name: /My cases/i }).click();
    await page.getByPlaceholder('123456').fill('112233');
    await page.getByRole('button', { name: /Save & continue/i }).click();

    // Create a case and send a removal request so reminder triggers
    await page.getByRole('button', { name: 'New Case' }).first().click();
    await page.getByPlaceholder('e.g., Case 1').fill('Reminder Case');
    await page.getByLabel('Being threatened with sharing / sextortion / blackmail').check();
    await page.getByRole('button', { name: 'Save Case' }).click();

    await page.getByRole('link', { name: /Get help/i }).click();
    await page.getByRole('button', { name: /Someone is threatening me/i }).click();
    await page.getByRole('button', { name: /18 or older/i }).click();
    await page.getByRole('button', { name: /Ask app to remove it/i }).click();
    await page.getByPlaceholder('https://instagram.com/...').fill('https://instagram.com/p/abc');
    await page.getByRole('button', { name: /Next/i }).click();
    await page.getByRole('button', { name: /Copy request & finish/i }).click();

    // Go to Home -> Last backup: never + reminder card visible
    await page.getByRole('link', { name: /Home/i }).click();
    await expect(page.getByText('Last backup: never')).toBeVisible();
    await expect(
      page.getByText('Everything is saved only on this phone. A backup protects your proof if the phone is lost or cleared.'),
    ).toBeVisible();

    // Dismiss reminder -> disappears and stays hidden after unlock
    await page.getByRole('button', { name: 'Dismiss' }).click();
    await expect(page.getByText('Save a backup')).not.toBeVisible();

    // Open Safer Emergency Delete -> Cancel has default focus, Back up first exists
    await page.getByRole('link', { name: /More/i }).click();
    await page.getByRole('button', { name: /Settings/i }).click();
    await page.getByRole('button', { name: /Emergency delete/i }).click();
    await expect(page.getByText('What will be deleted')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Back up first' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();

    // Early release (600ms) does NOT delete
    const holdBtn = page.getByRole('button', { name: 'Hold 3s to delete' });
    const box = await holdBtn.boundingBox();
    if (!box) throw new Error('Hold button missing');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(600);
    await page.mouse.up();
    await expect(page.getByText('What will be deleted')).toBeVisible();

    // Full 3.2s hold deletes and resets to first-run screen
    await page.mouse.down();
    await page.waitForTimeout(3200);
    await page.mouse.up();
    await expect(page.getByText('Choose your language')).toBeVisible({ timeout: 15000 });
  });

  test('Notes mode never shows backup reminder or safer emergency delete', async ({ page }) => {
    await page.goto('/#/notes');
    await page.getByLabel('Passcode').fill('112233');
    await page.getByRole('button', { name: 'Save passcode' }).click();
    await page.getByRole('button', { name: /Lock/i }).first().click();

    // Wrong passcode -> Notes app
    await page.getByLabel('Passcode').fill('wrong-notes');
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(page.getByText('Weekly grocery list')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('body')).not.toContainText('Last backup');
    await expect(page.locator('body')).not.toContainText('Back up now');
    await expect(page.locator('body')).not.toContainText('Hold 3s to delete');
  });
});
