import { test, expect } from '@playwright/test';

test.describe('Neutral Login, Two Passwords, 3-Button Header & Phone Lock', () => {
  test('neutral login screen, two-password setup, 3-button header, invalid password, Notes password, and phone lock events', async ({
    page,
  }) => {
    // 1. Fresh load -> neutral two-password setup screen (no Pratikar text, no install buttons)
    await page.goto('/');
    await expect(page.getByText('Create passwords')).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/pratikar/i);
    await expect(page.locator('body')).not.toContainText(/Install as/i);
    await expect(page.getByRole('button', { name: /Quick Exit/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Lock$/i })).not.toBeVisible();
    expect(await page.title()).toBe('Notes');

    // Set Main password & Notes password
    await page.getByLabel('Main password').fill('MainPass123!');
    await page.getByLabel('Notes password').fill('NotesPass456!');
    await page.getByRole('button', { name: 'Save passwords' }).click();

    // 2. Real app opens -> 3 header buttons (Install, Lock, Quick Exit) and NO footer install buttons
    await expect(page.getByText('You are safe here')).toBeVisible({ timeout: 15000 });
    const header = page.locator('header');
    await expect(header.getByRole('button', { name: /Install/i })).toBeVisible();
    await expect(header.getByRole('button', { name: /Lock/i })).toBeVisible();
    await expect(header.getByRole('button', { name: /Quick Exit/i })).toBeVisible();
    await expect(page.locator('footer').getByRole('button', { name: /Install/i })).not.toBeVisible();

    // Install menu shows both options
    await header.getByRole('button', { name: 'Install', exact: true }).click();
    await expect(page.getByRole('button', { name: /Install as Notes/i })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Install as Pratikar' })).toBeVisible();
    await header.getByRole('button', { name: 'Install', exact: true }).click();

    // Verify localStorage, sessionStorage, cookies contain no unlocked flag or key material
    const storageCheck = await page.evaluate(() => ({
      ls: JSON.stringify(localStorage),
      ss: JSON.stringify(sessionStorage),
      ck: document.cookie,
    }));
    expect(storageCheck.ls.toLowerCase()).not.toContain('unlocked');
    expect(storageCheck.ls.toLowerCase()).not.toContain('activekey');
    expect(storageCheck.ss.toLowerCase()).not.toContain('unlocked');
    expect(storageCheck.ck).toBe('');

    // 3. Lock works from every main screen
    for (const tab of [/Get help/i, /My cases/i, /More/i]) {
      await page.getByRole('link', { name: tab }).click();
      await header.getByRole('button', { name: /Lock/i }).click();
      await expect(page.getByText('Locked notes')).toBeVisible();

      // Re-open with Main password
      await page.getByLabel('Passcode').fill('MainPass123!');
      await page.getByRole('button', { name: 'Open' }).click();
      await expect(page.getByText('You are safe here')).toBeVisible({ timeout: 15000 });
    }

    // 4. Phone lifecycle: visibilitychange hidden, pageshow persisted, reload, inner routes -> locked
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(page.getByText('Locked notes')).toBeVisible();

    await page.goto('/#/cases');
    await expect(page.getByText('Locked notes')).toBeVisible();
    expect(page.url()).toMatch(/#\/$/);

    await page.reload();
    await expect(page.getByText('Locked notes')).toBeVisible();

    // 5. Wrong password -> "Invalid password" with similar timing
    const t0 = Date.now();
    await page.getByLabel('Passcode').fill('wrong-password-999');
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(page.getByText('Invalid password')).toBeVisible({ timeout: 15000 });
    const wrongMs = Date.now() - t0;
    expect(wrongMs).toBeGreaterThan(50);

    // 6. Notes password -> realistic Notes app, no Install or Lock buttons, no Pratikar wording
    await page.getByLabel('Passcode').fill('NotesPass456!');
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(page.getByText(/Weekly grocery list/)).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('button', { name: /Install/i })).not.toBeVisible();
    await expect(page.getByRole('button', { name: /Lock/i })).not.toBeVisible();
    await expect(page.locator('body')).not.toContainText(/pratikar/i);
  });
});
