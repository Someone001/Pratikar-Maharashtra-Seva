import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('WCAG 2.1 AA Accessibility Audit', () => {
  test('Language Picker, Home, Guided Path, More, and Helplines should have no WCAG AA violations at 360px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/');

    await expect(page.getByText('Choose your language')).toBeVisible();
    const langScan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(langScan.violations).toEqual([]);

    await page.getByRole('button', { name: /English/i }).click();
    await expect(page.getByText('You are safe here')).toBeVisible();
    const homeScan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(homeScan.violations).toEqual([]);

    await page.getByRole('link', { name: /Get help/i }).click();
    const guidedScan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(guidedScan.violations).toEqual([]);

    await page.getByRole('link', { name: /More/i }).click();
    const moreScan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(moreScan.violations).toEqual([]);

    await page.getByRole('button', { name: /Helplines/i }).click();
    const helplinesScan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(helplinesScan.violations).toEqual([]);
  });
});
