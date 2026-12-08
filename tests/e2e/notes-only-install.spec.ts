import { test, expect } from '@playwright/test';

test.describe('Notes-Only Install & Single Header Button', () => {
  test('manifest is Notes-only, page head is Notes, login unchanged, 3-button header triggers prompt, standalone hides button, /notes/ redirects', async ({
    page,
    request,
  }) => {
    // 1. Verify /manifest.webmanifest is Notes-only and contains no Pratikar
    const res = await request.get('/manifest.webmanifest');
    expect(res.ok()).toBe(true);
    const text = await res.text();
    expect(text).not.toMatch(/pratikar|प्रतिकार/i);
    const manifest = JSON.parse(text);
    expect(manifest.name).toBe('Notes');
    expect(manifest.short_name).toBe('Notes');
    expect(manifest.description).toBe('Simple notes');
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/#/');
    expect(manifest.icons.some((i: { src: string }) => i.src.includes('notes-192x192.png'))).toBe(true);

    // 2. /notes/ redirects to /#/
    await page.goto('/notes/');
    await expect(page.getByText('Create passwords')).toBeVisible();

    // 3. Page title, favicon, apple-touch-icon are Notes
    expect(await page.title()).toBe('Notes');
    const headAttrs = await page.evaluate(() => ({
      icon: document.querySelector('link[rel="icon"]')?.getAttribute('href'),
      apple: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href'),
    }));
    expect(headAttrs.icon).toBe('icons/notes-favicon.svg');
    expect(headAttrs.apple).toBe('icons/notes-apple-touch-icon.png');

    // Before login: only Quick Exit in header, no Install button
    await expect(page.locator('header').getByRole('button', { name: /Quick Exit/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Install \(Notes\)/i })).not.toBeVisible();

    // Create two passwords and log in
    await page.getByLabel('Main password').fill('MainPass123!');
    await page.getByLabel('Notes password').fill('NotesPass456!');
    await page.getByRole('button', { name: 'Save passwords' }).click();
    await expect(page.getByText('You are safe here')).toBeVisible({ timeout: 15000 });

    // 4. Header has 3 buttons: Install (Notes), Lock, Quick Exit (no dropdown menu)
    const header = page.locator('header');
    const installBtn = header.getByRole('button', { name: 'Install (Notes)' });
    await expect(installBtn).toBeVisible();
    await expect(header.getByRole('button', { name: /Lock/i })).toBeVisible();
    await expect(header.getByRole('button', { name: /Quick Exit/i })).toBeVisible();

    // 5. Clicking Install (Notes) triggers mocked beforeinstallprompt directly (no menu)
    await page.evaluate(() => {
      (window as unknown as { __promptCalled: number }).__promptCalled = 0;
      const ev = new Event('beforeinstallprompt');
      (ev as unknown as { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }).prompt =
        async () => {
          (window as unknown as { __promptCalled: number }).__promptCalled += 1;
        };
      (ev as unknown as { userChoice: Promise<{ outcome: string }> }).userChoice = Promise.resolve({
        outcome: 'dismissed',
      });
      window.dispatchEvent(ev);
    });
    await installBtn.click();
    const promptCount = await page.evaluate(
      () => (window as unknown as { __promptCalled: number }).__promptCalled,
    );
    expect(promptCount).toBe(1);
    await expect(page.getByText('Install as Pratikar')).not.toBeVisible();
  });

  test('hides Install (Notes) in standalone mode', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: (query: string) => ({
          matches: query === '(display-mode: standalone)',
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false,
        }),
      });
    });

    await page.goto('/');
    await page.getByLabel('Main password').fill('MainPass123!');
    await page.getByLabel('Notes password').fill('NotesPass456!');
    await page.getByRole('button', { name: 'Save passwords' }).click();
    await expect(page.getByText('You are safe here')).toBeVisible({ timeout: 15000 });

    await expect(page.locator('header').getByRole('button', { name: 'Install (Notes)' })).not.toBeVisible();
  });

  test('shows iPhone step guide when running on iOS Safari with no install prompt', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
        configurable: true,
      });
    });

    await page.goto('/');
    await page.getByLabel('Main password').fill('MainPass123!');
    await page.getByLabel('Notes password').fill('NotesPass456!');
    await page.getByRole('button', { name: 'Save passwords' }).click();
    await expect(page.getByText('You are safe here')).toBeVisible({ timeout: 15000 });

    await page.locator('header').getByRole('button', { name: 'Install (Notes)' }).click();
    await expect(page.getByText(/On iPhone, install the app first/i)).toBeVisible();
  });
});
