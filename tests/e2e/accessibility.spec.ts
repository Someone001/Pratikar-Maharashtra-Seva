import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('WCAG 2.1 AA Accessibility Audit', () => {
  test('Onboarding View should have no WCAG AA violations', async ({ page }) => {
    await page.goto('/');
    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();

    expect(accessibilityScanResults.violations).toEqual([]);
  });

  test('Home, Guided Path, More, and Helplines should have no WCAG AA violations', async ({
    page,
  }) => {
    await page.goto('/');

    // Quick onboarding through safety check
    await page.getByRole('button', { name: /start/i }).click();
    await page.getByText('Yes, I am safe right now').click();
    await page.getByText('No, under 18 years old').click();
    await page.getByText('I am an adult helper assisting on their behalf').click();
    await page.getByRole('button', { name: /Continue to Vault Setup/i }).click();
    await page
      .getByPlaceholder('Enter a strong passphrase or PIN (minimum 8 characters)')
      .fill('safe-password-2026');
    await page.getByPlaceholder('Re-enter your passphrase').fill('safe-password-2026');
    await page.getByRole('button', { name: 'Create Encrypted Vault & Continue' }).click();

    await expect(page.getByText('You are safe here')).toBeVisible();
    const homeScan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(homeScan.violations).toEqual([]);

    // Guided Path
    await page.getByRole('link', { name: /Get help/i }).click();
    const guidedScan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(guidedScan.violations).toEqual([]);

    // More -> Helplines
    await page.getByRole('link', { name: /More/i }).click();
    const moreScan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(moreScan.violations).toEqual([]);

    await page.getByRole('button', { name: /Helplines/i }).click();
    const helplinesScan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(helplinesScan.violations).toEqual([]);
  });
});
