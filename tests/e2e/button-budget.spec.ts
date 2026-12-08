import { test, expect, type Page } from '@playwright/test';

async function checkScreenBudgetAndFontSize(page: Page, screenName: string) {
  const result = await page.evaluate(() => {
    const isVisible = (el: Element): boolean => {
      const closedDetails = el.closest('details:not([open])');
      if (closedDetails && !el.closest('summary')) {
        return false;
      }
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };

    const interactiveSelectors = 'button, a[href], input, select, textarea';
    const allInteractive = Array.from(document.querySelectorAll(interactiveSelectors));
    const counted = allInteractive.filter((el) => {
      if (!isVisible(el)) return false;
      if (el.closest('[data-panic-button="true"]') || el.hasAttribute('data-panic-button')) {
        return false;
      }
      if (el.closest('nav[aria-label="Main Navigation"]')) {
        return false;
      }
      return true;
    });

    const textSelectors = 'main p, main button, main label, main h1, main h2, main h3, main li';
    const textEls = Array.from(document.querySelectorAll(textSelectors)).filter(isVisible);
    const smallTexts = textEls
      .map((el) => ({
        tag: el.tagName,
        text: (el.textContent || '').trim().slice(0, 30),
        fontSize: parseFloat(window.getComputedStyle(el).fontSize),
      }))
      .filter((item) => item.text.length > 0 && item.fontSize < 16);

    const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth;

    return {
      interactiveCount: counted.length,
      smallTexts,
      overflow,
    };
  });

  expect(result.interactiveCount, `${screenName}: >4 interactive elements`).toBeLessThanOrEqual(4);
  expect(result.smallTexts, `${screenName}: text below 16px`).toEqual([]);
  expect(result.overflow, `${screenName}: horizontal overflow at 360px`).toBe(false);
}

test.describe('Button Budget, 16px Floor, 360px & 200% Text Size', () => {
  test('enforces <=4 interactive elements and >=16px text on every main screen at 360px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/');

    // 1. Language Picker
    await expect(page.getByText('Choose your language')).toBeVisible();
    await checkScreenBudgetAndFontSize(page, 'LanguagePicker');
    await page.getByRole('button', { name: /English/i }).click();

    // 2. Home
    await expect(page.getByText('You are safe here')).toBeVisible();
    await checkScreenBudgetAndFontSize(page, 'Home');

    // 3. Guided Path
    await page.getByRole('button', { name: /I need help now/i }).click();
    await expect(page.getByText('What is happening?')).toBeVisible();
    await checkScreenBudgetAndFontSize(page, 'GuidedPath-Step1');

    await page.getByRole('button', { name: /Someone is threatening me/i }).click();
    await expect(page.getByText(/How old/i)).toBeVisible();
    await checkScreenBudgetAndFontSize(page, 'GuidedPath-Step2');

    await page.getByRole('button', { name: /18 or older/i }).click();
    await expect(page.getByText('Do not pay money.')).toBeVisible();
    await checkScreenBudgetAndFontSize(page, 'GuidedPath-Step3');

    // 4. Takedown Wizard
    await page.getByRole('button', { name: /Ask app to remove it/i }).click();
    await expect(page.getByText('Paste the link and pick the app')).toBeVisible();
    await checkScreenBudgetAndFontSize(page, 'TakedownWizard-Step1');

    await page.getByRole('button', { name: /Next/i }).click();
    await expect(page.getByText('Check your removal request')).toBeVisible();
    await checkScreenBudgetAndFontSize(page, 'TakedownWizard-Step2');

    await page.getByRole('button', { name: /Copy request & finish/i }).click();
    await expect(page.getByText('You are done. Here is what happens next.')).toBeVisible();
    await checkScreenBudgetAndFontSize(page, 'TakedownWizard-Done');

    // 5. More
    await page.getByRole('link', { name: /More/i }).click();
    await expect(page.getByText('More tools')).toBeVisible();
    await checkScreenBudgetAndFontSize(page, 'More');

    // 6. Settings
    await page.getByRole('button', { name: /Settings/i }).click();
    await expect(page.getByText('Lock time')).toBeVisible();
    await checkScreenBudgetAndFontSize(page, 'Settings');

    // 7. Verify 200% text size scaling at 360px has no horizontal overflow
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });
    await page.getByRole('link', { name: /Home/i }).click();
    const overflowAt200 = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflowAt200).toBe(false);
  });
});
