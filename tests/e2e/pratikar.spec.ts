import { test, expect } from '@playwright/test';

test.describe('Pratikar PWA E2E Journey', () => {
  test('First-launch language picker -> Home -> Guided Path (<30s) -> Takedown Wizard -> More', async ({
    page,
  }) => {
    await page.goto('/');

    // 1. First launch: one-tap language picker -> straight to Home (no password wall)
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

    // 4. 5-step Takedown Wizard
    await page.getByRole('button', { name: /Ask app to remove it/i }).click();
    await expect(page.getByText('Which app or site is it on?')).toBeVisible();
    await page.getByRole('button', { name: /Next/i }).click();
    await page.getByRole('button', { name: /Next/i }).click();
    await page.getByRole('button', { name: /Next/i }).click();
    await page.getByRole('button', { name: /Next/i }).click();
    await page.getByRole('button', { name: /I sent it - start 24-hour timer/i }).click();
    await expect(page.getByText('24-hour timer started')).toBeVisible();
    await expect(page.getByRole('button', { name: /Not removed yet\? Next step/i })).toBeVisible();

    // 5. More -> Helplines & Try with sample data
    await page.getByRole('link', { name: /More/i }).click();
    await expect(page.getByText('More tools')).toBeVisible();
    await page.getByRole('button', { name: /Helplines/i }).click();
    await expect(page.getByText('Official Channels & Legal SOP')).toBeVisible();
  });
});
