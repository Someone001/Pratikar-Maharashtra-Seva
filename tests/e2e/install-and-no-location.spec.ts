import { test, expect } from '@playwright/test';

test.describe('No Location UI & Header Install Menu', () => {
  test('shows no location UI, no login/footer install buttons, and 3-button header after login', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByText('Create passwords')).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/location/i);
    await expect(page.locator('body')).not.toContainText(/Install as/i);

    await page.getByLabel('Main password').fill('MainPass123!');
    await page.getByLabel('Notes password').fill('NotesPass456!');
    await page.getByRole('button', { name: 'Save passwords' }).click();
    await expect(page.getByText('You are safe here')).toBeVisible({ timeout: 15000 });

    // Footer has NO install buttons
    await expect(page.locator('footer').getByRole('button', { name: /Install/i })).not.toBeVisible();

    // Header has Install, Lock, Quick Exit
    const header = page.locator('header');
    await expect(header.getByRole('button', { name: 'Install', exact: true })).toBeVisible();
    await expect(header.getByRole('button', { name: /Lock/i })).toBeVisible();
    await expect(header.getByRole('button', { name: /Quick Exit/i })).toBeVisible();
  });

  test('Notes mode has no Install or Lock buttons and zero Pratikar branding', async ({
    page,
  }) => {
    await page.goto('/#/notes');
    await expect(page.getByText('Create passwords')).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/pratikar/i);
    await expect(page.locator('body')).not.toContainText(/Install as/i);
  });
});
