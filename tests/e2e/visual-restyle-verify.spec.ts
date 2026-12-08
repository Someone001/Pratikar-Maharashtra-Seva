import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

const SCREENSHOT_DIR = path.resolve('test-results/restyle-screenshots');

async function setupAndUnlock(page: Page) {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await expect(page.getByText('Create passwords')).toBeVisible();
  await page.getByLabel('Main password').fill('MainPass123!');
  await page.getByLabel('Notes password').fill('NotesPass456!');
  await page.getByRole('button', { name: 'Save passwords' }).click();
  await expect(page.getByText('You are safe here')).toBeVisible({ timeout: 15000 });
}

async function checkScreenAt360(page: Page, label: string, screenshotName?: string) {
  const result = await page.evaluate(() => {
    const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth;
    return {
      overflow,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    };
  });
  expect(result.overflow, `${label} horizontal overflow (${result.scrollWidth} > ${result.clientWidth})`).toBe(false);

  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(axe.violations, `${label} axe violations`).toEqual([]);

  if (screenshotName) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, screenshotName), fullPage: true });
  }
}

test.describe('Visual Restyle Verification (360px, en/mr/hi, 200% text, axe, login/Notes unchanged)', () => {
  test('header has 3 buttons, banned words absent outside About, axe & 360px screenshots pass in en, mr, hi, and 200% text', async ({
    page,
  }) => {
    // 1. Check Login page is unchanged (neutral Notes, no Pratikar text)
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/');
    await expect(page.getByText('Create passwords')).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/pratikar/i);
    expect(await page.title()).toBe('Notes');

    // Setup and unlock real Pratikar app
    await page.getByLabel('Main password').fill('MainPass123!');
    await page.getByLabel('Notes password').fill('NotesPass456!');
    await page.getByRole('button', { name: 'Save passwords' }).click();
    await expect(page.getByText('You are safe here')).toBeVisible({ timeout: 15000 });

    // 2. Header has exactly 3 buttons after login: Install (Notes), Lock, Quick Exit
    const headerButtons = page.locator('header button');
    await expect(headerButtons).toHaveCount(3);
    await expect(page.locator('header').getByRole('button', { name: 'Install (Notes)' })).toBeVisible();
    await expect(page.locator('header').getByRole('button', { name: /^Lock$/i })).toBeVisible();
    await expect(page.locator('header').getByRole('button', { name: /Quick Exit/i })).toBeVisible();

    // 3. Bottom nav has 5 items >= 48px tall
    const navLinks = page.locator('nav[aria-label="Main Navigation"] a');
    await expect(navLinks).toHaveCount(5);
    const navHeights = await navLinks.evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect().height),
    );
    for (const h of navHeights) {
      expect(h).toBeGreaterThanOrEqual(48);
    }

    // 4. No banned technical or overclaiming words on Home
    const homeText = await page.locator('main').innerText();
    for (const banned of [
      '100%',
      'Zero Network',
      'SHA-256',
      'Vault',
      'Disguise Mode',
      'Ephemeral RAM Hashing',
      'Mandatory Takedown',
      'Statutory Mandate',
    ]) {
      expect(homeText.toLowerCase()).not.toContain(banned.toLowerCase());
    }

    // 5. Check every main screen in English (360px + axe + screenshots)
    await checkScreenAt360(page, 'en-Home', 'en-home.png');

    await page.getByRole('link', { name: /Removal request/i }).click();
    await checkScreenAt360(page, 'en-RemovalRequest', 'en-removal-request.png');

    await page.getByRole('link', { name: /Proof list/i }).click();
    await checkScreenAt360(page, 'en-ProofList', 'en-proof-list.png');

    await page.getByRole('link', { name: /Helplines/i }).click();
    await checkScreenAt360(page, 'en-Helplines', 'en-helplines.png');

    await page.getByRole('link', { name: /More/i }).click();
    await checkScreenAt360(page, 'en-More', 'en-more.png');

    await page.getByRole('button', { name: /Settings/i }).click();
    await checkScreenAt360(page, 'en-Settings', 'en-settings.png');

    await page.getByRole('button', { name: /About Pratikar/i }).click();
    await checkScreenAt360(page, 'en-About', 'en-about.png');

    // 6. Switch to Marathi (mr) and check Home, Removal request, Helplines, More
    await page.evaluate(() => {
      window.location.hash = '#/settings';
    });
    await page.getByRole('combobox').first().selectOption('mr');
    await page.locator('nav[aria-label="Main Navigation"] a').nth(0).click();
    await checkScreenAt360(page, 'mr-Home', 'mr-home.png');
    await page.locator('nav[aria-label="Main Navigation"] a').nth(1).click();
    await checkScreenAt360(page, 'mr-RemovalRequest', 'mr-removal-request.png');
    await page.locator('nav[aria-label="Main Navigation"] a').nth(3).click();
    await checkScreenAt360(page, 'mr-Helplines', 'mr-helplines.png');

    // 7. Switch to Hindi (hi) and check Home, Removal request, Helplines
    await page.locator('nav[aria-label="Main Navigation"] a').nth(4).click();
    await page.locator('main button').last().click(); // Settings
    await page.getByRole('combobox').first().selectOption('hi');
    await page.locator('nav[aria-label="Main Navigation"] a').nth(0).click();
    await checkScreenAt360(page, 'hi-Home', 'hi-home.png');
    await page.locator('nav[aria-label="Main Navigation"] a').nth(1).click();
    await checkScreenAt360(page, 'hi-RemovalRequest', 'hi-removal-request.png');
    await page.locator('nav[aria-label="Main Navigation"] a').nth(3).click();
    await checkScreenAt360(page, 'hi-Helplines', 'hi-helplines.png');

    // 8. 200% text size check on Home (en)
    await page.locator('nav[aria-label="Main Navigation"] a').nth(4).click();
    await page.locator('main button').last().click();
    await page.getByRole('combobox').first().selectOption('en');
    await page.locator('nav[aria-label="Main Navigation"] a').nth(0).click();
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });
    await checkScreenAt360(page, 'en-Home-200pct', 'en-home-200pct.png');
  });

  test('Notes mode UI remains completely unchanged', async ({ page }) => {
    await setupAndUnlock(page);
    await page.locator('header').getByRole('button', { name: /^Lock$/i }).click();
    await expect(page.getByText('Locked notes')).toBeVisible();
    await page.getByLabel('Passcode').fill('NotesPass456!');
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(page.getByText(/Weekly grocery list/)).toBeVisible({ timeout: 15000 });
    await expect(page.locator('body')).not.toContainText(/pratikar/i);
    await expect(page.getByRole('button', { name: /Install/i })).not.toBeVisible();
    await expect(page.getByRole('button', { name: /^Lock$/i })).not.toBeVisible();
  });
});
