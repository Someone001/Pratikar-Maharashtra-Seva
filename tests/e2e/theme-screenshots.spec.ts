import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('White/Black/Blue Theme, Contrast & 360px Screenshots (en/mr/hi)', () => {
  for (const lang of ['en', 'mr', 'hi'] as const) {
    test(`captures 360px screenshots and verifies zero contrast violations (${lang})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto('/');

      // 1. Language Picker
      const langRegex =
        lang === 'en' ? /English/i : lang === 'mr' ? /मराठी/i : /हिन्दी/i;
      await page.screenshot({ path: `test-results/theme-${lang}-lang.png` });
      await page.getByRole('button', { name: langRegex }).click();

      // 2. Home
      await page.screenshot({ path: `test-results/theme-${lang}-home.png` });
      const overflowHome = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflowHome).toBe(false);
      const axeHome = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      expect(axeHome.violations).toEqual([]);

      // 3. Guided Path
      await page.locator('nav[aria-label="Main Navigation"] a').nth(1).click();
      await page.screenshot({ path: `test-results/theme-${lang}-guided.png` });
      const axeGuided = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      expect(axeGuided.violations).toEqual([]);

      // 4. More
      await page.locator('nav[aria-label="Main Navigation"] a').nth(3).click();
      await page.screenshot({ path: `test-results/theme-${lang}-more.png` });
      const axeMore = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      expect(axeMore.violations).toEqual([]);
    });
  }

  test('Notes mode remains visually unchanged (#FAF6EE warm cream)', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/#/notes');
    await expect(page.getByText('Create a passcode')).toBeVisible();
    const bg = await page.evaluate(() => {
      const el = document.querySelector('div.min-h-screen');
      return el ? window.getComputedStyle(el).backgroundColor : '';
    });
    expect(bg).toBe('rgb(250, 246, 238)');
    await page.screenshot({ path: 'test-results/theme-notes-unchanged.png' });
  });
});
