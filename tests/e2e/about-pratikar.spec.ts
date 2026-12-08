import { test, expect } from '@playwright/test';

const BANNED_TECH = /\b(sha-?256|aes-?256|pbkdf2|indexeddb|rsa-oaep|workbox|csp)\b/i;

test.describe('About Pratikar Screen', () => {
  test('opens from Settings, expands/collapses sections, keeps top plain, shows build & last checked, and fits 360px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/');

    // Two-password setup -> Main password
    await page.getByLabel('Main password').fill('MainPass123!');
    await page.getByLabel('Notes password').fill('NotesPass456!');
    await page.getByRole('button', { name: 'Save passwords' }).click();
    await expect(page.getByText('You are safe here')).toBeVisible({ timeout: 15000 });

    // More -> Settings -> About Pratikar
    await page.getByRole('link', { name: /More/i }).click();
    await page.getByRole('button', { name: /Settings/i }).click();
    await page.getByRole('button', { name: 'About Pratikar' }).click();

    await expect(page.getByRole('heading', { name: 'About Pratikar' })).toBeVisible();

    // Top plain-language card has no banned technical words
    const topCardText = await page.locator('main .rounded-lg').first().innerText();
    expect(topCardText).not.toMatch(BANNED_TECH);

    // While all sections collapsed, technical words are not visible in main
    const collapsedText = await page.locator('main').innerText();
    expect(collapsedText).not.toMatch(BANNED_TECH);

    // Expand "Laws and helplines" -> shows Last checked from channels.json
    await page.getByRole('button', { name: 'Laws and helplines' }).click();
    await expect(page.getByText(/Last checked: 2026-03-01/).first()).toBeVisible();

    // Expand "Technical details" -> collapses previous section and shows technical details
    await page.getByRole('button', { name: 'Technical details' }).click();
    await expect(page.getByText(/Last checked: 2026-03-01/)).not.toBeVisible();
    await expect(page.getByText(/AES-256-GCM/i)).toBeVisible();

    // Expand "App information" -> shows build version & MIT License
    await page.getByRole('button', { name: 'App information' }).click();
    await expect(page.getByText(/Build version:/i)).toBeVisible();
    await expect(page.getByText(/MIT License/)).toBeVisible();

    // Zero horizontal overflow at 360px
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    // Lock -> Notes password -> Notes app never shows About Pratikar
    await page.locator('header').getByRole('button', { name: /Lock/i }).click();
    await page.getByLabel('Passcode').fill('NotesPass456!');
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(page.getByText(/Weekly grocery list/)).toBeVisible({ timeout: 15000 });
    await expect(page.locator('body')).not.toContainText('About Pratikar');
  });
});
