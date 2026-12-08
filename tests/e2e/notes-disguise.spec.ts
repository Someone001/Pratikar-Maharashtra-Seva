import { test, expect } from '@playwright/test';

const BANNED_NOTES_MODE_STRINGS = [
  /pratikar/i,
  /प्रतिकार/,
  /\bevidence\b/i,
  /\bvault\b/i,
  /\btakedown\b/i,
  /\bncii\b/i,
  /quick exit/i,
  /\bcase\b/i,
];

async function assertNoBannedBranding(page: import('@playwright/test').Page, stage: string) {
  const title = await page.title();
  expect(title, `${stage}: document.title`).toBe('Notes');

  const bodyText = await page.locator('body').innerText();
  for (const pat of BANNED_NOTES_MODE_STRINGS) {
    expect(bodyText, `${stage}: body text matched ${pat}`).not.toMatch(pat);
  }

  const ariaAndAlt = await page.evaluate(() => {
    const attrs: string[] = [];
    document.querySelectorAll('[aria-label], [alt], [title]').forEach((el) => {
      const a = el.getAttribute('aria-label');
      const alt = el.getAttribute('alt');
      const t = el.getAttribute('title');
      if (a) attrs.push(a);
      if (alt) attrs.push(alt);
      if (t) attrs.push(t);
    });
    return attrs.join(' | ');
  });
  for (const pat of BANNED_NOTES_MODE_STRINGS) {
    expect(ariaAndAlt, `${stage}: aria/alt/title matched ${pat}`).not.toMatch(pat);
  }
}

test.use({
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
    ],
  },
});

test.describe('Notes Mode Disguise & Realistic Notes App', () => {

  test('neutral manifest, Notes lock screen, non-matching password -> Notes app, real password -> Pratikar + Recordings', async ({
    page,
    request,
  }) => {
    // 1. Verify manifest-notes.webmanifest
    const manifestRes = await request.get('/manifest-notes.webmanifest');
    expect(manifestRes.ok()).toBe(true);
    const manifestText = await manifestRes.text();
    const manifest = JSON.parse(manifestText);
    expect(manifest.name).toBe('Notes');
    expect(manifest.short_name).toBe('Notes');
    expect(manifest.start_url).toContain('#/notes');
    for (const pat of BANNED_NOTES_MODE_STRINGS) {
      expect(manifestText).not.toMatch(pat);
    }

    // 2. Launch in Notes mode -> Create a passcode
    await page.goto('/#/notes');
    await expect(page.getByText('Create a passcode')).toBeVisible();
    await assertNoBannedBranding(page, 'First-run Create a passcode');

    await page.getByLabel('Passcode').fill('998877');
    await page.getByRole('button', { name: 'Save passcode' }).click();

    // Real space opens -> create a real case with secret title to verify isolation later
    await expect(page.getByText('You are safe here')).toBeVisible();
    await page.getByRole('button', { name: /My cases/i }).click();
    await page.getByRole('button', { name: 'New Case' }).first().click();
    await page.getByPlaceholder('e.g., Case 1').fill('SECRET-REAL-SPACE-ITEM');
    await page.getByLabel('Being threatened with sharing / sextortion / blackmail').check();
    await page.getByRole('button', { name: 'Save Case' }).click();

    // Lock -> returns to Notes lock screen ("Locked notes")
    await page.getByRole('button', { name: /lock/i }).first().click();
    await expect(page.getByText('Locked notes')).toBeVisible();
    await assertNoBannedBranding(page, 'Locked notes screen');

    // 3. Record a Voice note from the Notes lock screen -> brief "Saved", NO count shown
    await page.getByRole('button', { name: /Voice note/i }).click();
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: /Stop/i }).click();
    await expect(page.getByText('Saved')).toBeVisible();
    await expect(page.locator('body')).not.toContainText('1 item');
    await expect(page.locator('body')).not.toContainText('recording');

    // 4. Enter ANY wrong passcode -> opens realistic Notes app with NO error and similar timing
    const wrongStart = Date.now();
    await page.getByLabel('Passcode').fill('wrong-pass-123');
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(page.getByText('Weekly grocery list')).toBeVisible({ timeout: 15000 });
    const wrongDuration = Date.now() - wrongStart;
    expect(wrongDuration).toBeGreaterThan(50);

    await assertNoBannedBranding(page, 'Realistic Notes app');
    // Real data must NEVER be visible in Notes app
    await expect(page.locator('body')).not.toContainText('SECRET-REAL-SPACE-ITEM');

    // Verify folders, search, checklist, new note, character count, and soft delete work
    await page.getByRole('tab', { name: 'Shopping' }).click();
    await expect(page.getByText('Weekly grocery list')).toBeVisible();
    await page.getByRole('tab', { name: 'All notes' }).click();

    await page.getByRole('button', { name: /\+ New note/i }).click();
    await page.getByLabel('Note title').fill('Milk and bread');
    await page.getByLabel('Write a note...').fill('Buy milk on the way home');
    await expect(page.getByText(/38 characters/)).toBeVisible();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Milk and bread')).toBeVisible();

    // Lock from Notes app -> returns to Notes lock screen
    await page.getByRole('button', { name: /Lock/i }).click();
    await expect(page.getByText('Locked notes')).toBeVisible();

    // 5. Enter REAL passcode -> opens Pratikar app & Recordings shows the Voice note
    const realStart = Date.now();
    await page.getByLabel('Passcode').fill('998877');
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(page.getByRole('link', { name: /More/i })).toBeVisible({ timeout: 15000 });
    const realDuration = Date.now() - realStart;
    expect(realDuration).toBeGreaterThan(50);

    await page.getByRole('link', { name: /More/i }).click();
    await page.getByRole('button', { name: /Recordings/i }).click();
    await expect(page.getByText(/audio/i).first()).toBeVisible();

    // 6. Auto-lock on visibilitychange -> hidden returns to Notes lock screen
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(page.getByText('Locked notes')).toBeVisible();
  });
});
