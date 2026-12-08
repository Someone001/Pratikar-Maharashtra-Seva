import { test, expect } from '@playwright/test';

test.describe('No Location UI & Lock/Footer Install Buttons', () => {
  test('shows both install buttons on normal lock screen and footer, and no location UI anywhere', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /English/i }).click();
    await page.getByRole('button', { name: /My cases/i }).click();
    await page.getByPlaceholder('123456').fill('112233');
    await page.getByRole('button', { name: /Save & continue/i }).click();
    await expect(page.getByRole('button', { name: /Lock/i }).first()).toBeVisible({ timeout: 15000 });

    // Footer shows both install buttons after login
    await expect(page.locator('footer').getByRole('button', { name: /Install as Pratikar/i })).toBeVisible();
    await expect(page.locator('footer').getByRole('button', { name: /Install as Notes/i })).toBeVisible();

    // Lock -> normal lock screen shows both install buttons and no location toggle
    await page.getByRole('button', { name: /Lock/i }).first().click();
    await expect(page.getByRole('button', { name: /Install as Pratikar/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Install as Notes/i })).toBeVisible();
    await expect(page.getByText('Looks like a normal notes app on your phone')).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/location/i);
  });

  test('Notes mode lock screen shows only neutral Add to home screen button and zero Pratikar branding', async ({
    page,
  }) => {
    await page.goto('/#/notes');
    await expect(page.getByRole('button', { name: 'Add to home screen' })).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/pratikar/i);
    await expect(page.locator('body')).not.toContainText(/Install as/i);
  });
});
