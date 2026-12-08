import { test, expect } from '@playwright/test';

test.describe('Always Start Locked & Route Guard', () => {
  test('always starts locked on reload, reopen, inner routes, visibilitychange, bfcache, and stores no unlocked flag', async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    // 1. First-run setup (no vault -> LanguagePicker -> create passcode via My cases)
    await page.goto('/');
    await page.getByRole('button', { name: /English/i }).click();
    await page.getByRole('button', { name: /My cases/i }).click();
    await page.getByPlaceholder('123456').fill('112233');
    await page.getByRole('button', { name: /Save & continue/i }).click();
    await expect(page.getByRole('button', { name: /Lock/i }).first()).toBeVisible({ timeout: 15000 });

    // Verify localStorage, sessionStorage, and cookies have NO unlocked flag or key material
    const storageCheck = await page.evaluate(() => {
      const ls = JSON.stringify(localStorage);
      const ss = JSON.stringify(sessionStorage);
      const ck = document.cookie;
      return { ls, ss, ck };
    });
    expect(storageCheck.ls.toLowerCase()).not.toContain('unlocked');
    expect(storageCheck.ls.toLowerCase()).not.toContain('activekey');
    expect(storageCheck.ss.toLowerCase()).not.toContain('unlocked');
    expect(storageCheck.ck).toBe('');

    // 2. Reload -> shows lock screen
    await page.reload();
    await expect(page.locator('#unlock-passphrase-input')).toBeVisible();

    // 3. Direct visit to inner routes while locked redirects to lock screen
    for (const route of ['/#/home', '/#/cases', '/#/settings', '/#/more']) {
      await page.goto(route);
      await expect(page.locator('#unlock-passphrase-input')).toBeVisible();
      expect(page.url()).toMatch(/#\/$/);
    }

    // 4. Close page and reopen -> shows lock screen
    await page.close();
    const page2 = await context.newPage();
    await page2.goto('/#/cases');
    await expect(page2.locator('#unlock-passphrase-input')).toBeVisible();

    // 5. Unlock -> visibilitychange hidden locks
    await page2.locator('#unlock-passphrase-input').fill('112233');
    await page2.getByRole('button', { name: /unlock/i }).click();
    await expect(page2.getByText('You are safe here')).toBeVisible({ timeout: 15000 });

    await page2.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(page2.locator('#unlock-passphrase-input')).toBeVisible();

    // 6. Unlock -> pageshow (bfcache persisted=true) locks
    await page2.locator('#unlock-passphrase-input').fill('112233');
    await page2.getByRole('button', { name: /unlock/i }).click();
    await expect(page2.getByText('You are safe here')).toBeVisible({ timeout: 15000 });

    await page2.evaluate(() => {
      const ev = new PageTransitionEvent('pageshow', { persisted: true });
      window.dispatchEvent(ev);
    });
    await expect(page2.locator('#unlock-passphrase-input')).toBeVisible();

    // 7. Notes mode: reload / inner route -> Notes lock screen, wrong password -> Notes app, real password -> real app
    await page2.goto('/#/notes');
    await expect(page2.getByText('Locked notes')).toBeVisible();

    await page2.getByLabel('Passcode').fill('wrong-pass');
    await page2.getByRole('button', { name: 'Open' }).click();
    await expect(page2.getByText('Weekly grocery list')).toBeVisible({ timeout: 15000 });

    await page2.reload();
    await expect(page2.getByText('Locked notes')).toBeVisible();

    await page2.getByLabel('Passcode').fill('112233');
    await page2.getByRole('button', { name: 'Open' }).click();
    await expect(page2.getByText('You are safe here')).toBeVisible({ timeout: 15000 });

    await context.close();
  });
});
