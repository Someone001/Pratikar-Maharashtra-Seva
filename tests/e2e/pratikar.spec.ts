import { test, expect } from '@playwright/test';

test.describe('Pratikar PWA E2E Journey', () => {
  test('First-launch language picker -> Home -> Guided Path (<30s) -> Takedown Wizard -> Done -> More', async ({
    page,
  }) => {
    await page.goto('/');

    // 1. First launch: one-tap language picker -> straight to Home
    await expect(page.getByText('Choose your language')).toBeVisible();
    await page.getByRole('button', { name: /English/i }).click();

    // 2. Home: reassuring line + 3 large buttons
    await expect(page.getByText('You are safe here')).toBeVisible();
    await expect(page.getByText('You are not alone. You did nothing wrong.')).toBeVisible();
    await expect(page.getByRole('button', { name: /I need help now/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Record proof/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /My cases/i })).toBeVisible();

    // 3. "I need help now" -> "What is happening?" -> Age check -> First actionable step
    await page.getByRole('button', { name: /I need help now/i }).click();
    await expect(page.getByText('What is happening?')).toBeVisible();
    await page.getByRole('button', { name: /Someone is threatening me/i }).click();
    await page.getByRole('button', { name: /18 or older/i }).click();
    await expect(page.getByText('Do not pay money.')).toBeVisible();

    // 4. 3-step Takedown Wizard with platform auto-detect + Done screen
    await page.getByRole('button', { name: /Ask app to remove it/i }).click();
    await expect(page.getByText('Paste the link and pick the app')).toBeVisible();
    await page.getByPlaceholder('https://instagram.com/...').fill('https://x.com/example/status/123');
    await expect(page.getByLabel(/Which app or site/i)).toHaveValue('x-twitter');
    await page.getByRole('button', { name: /Next/i }).click();

    await expect(page.getByText('Check your removal request')).toBeVisible();
    await page.getByRole('button', { name: /Copy request & finish/i }).click();

    await expect(page.getByText('You are done. Here is what happens next.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Not removed yet\? Next step/i })).toBeVisible();

    // 5. More -> Helplines
    await page.getByRole('link', { name: /More/i }).click();
    await expect(page.getByText('More tools')).toBeVisible();
    await page.getByRole('button', { name: /Helplines/i }).click();
    await expect(page.getByText('Official Channels & Legal SOP')).toBeVisible();
  });
});
