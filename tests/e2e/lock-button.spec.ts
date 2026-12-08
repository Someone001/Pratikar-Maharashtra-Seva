import { test, expect } from '@playwright/test';

test.describe('Lock Button & Multi-Tab Lock', () => {
  test('unlock -> Lock from main screens -> reload -> multi-tab lock -> emergency delete + new vault -> Notes mode lock', async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    // 1. First-run setup
    await page.goto('/');
    await page.getByRole('button', { name: /English/i }).click();
    await page.getByRole('button', { name: /My cases/i }).click();
    await page.getByPlaceholder('123456').fill('112233');
    await page.getByRole('button', { name: /Save & continue/i }).click();

    // 2. Lock from Home -> shows lock screen
    await page.getByRole('button', { name: /Lock/i }).first().click();
    await expect(page.getByLabel(/passphrase/i)).toBeVisible();

    // 3. Unlock -> Lock from Get help, My cases, More, Settings
    for (const tab of [/Get help/i, /My cases/i, /More/i]) {
      await page.getByLabel(/passphrase/i).fill('112233');
      await page.getByRole('button', { name: /unlock/i }).click();
      await page.getByRole('link', { name: tab }).click();
      await page.getByRole('button', { name: /Lock/i }).first().click();
      await expect(page.getByLabel(/passphrase/i)).toBeVisible();
    }

    // 4. Reload after Lock -> still shows lock screen
    await page.reload();
    await expect(page.getByLabel(/passphrase/i)).toBeVisible();

    // 5. Multi-tab: unlock in tab 1, open tab 2, lock in tab 1 -> both show lock screen
    await page.getByLabel(/passphrase/i).fill('112233');
    await page.getByRole('button', { name: /unlock/i }).click();
    await expect(page.getByRole('button', { name: /Lock/i }).first()).toBeVisible();

    const page2 = await context.newPage();
    await page2.goto('/');
    await expect(page2.getByLabel(/passphrase/i)).toBeVisible();

    await page.getByRole('button', { name: /Lock/i }).first().click();
    await expect(page.getByLabel(/passphrase/i)).toBeVisible();
    await expect(page2.getByLabel(/passphrase/i)).toBeVisible();
    await page2.close();

    // 6. Emergency delete -> new vault -> Lock works
    await page.getByLabel(/passphrase/i).fill('112233');
    await page.getByRole('button', { name: /unlock/i }).click();
    await page.getByRole('link', { name: /More/i }).click();
    await page.getByRole('button', { name: /Settings/i }).click();
    await page.getByRole('button', { name: /Emergency delete/i }).click();
    const holdBtn = page.getByRole('button', { name: 'Hold 3s to delete' });
    const box = await holdBtn.boundingBox();
    if (!box) throw new Error('Hold button missing');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(3200);
    await page.mouse.up();
    await expect(page.getByText('Choose your language')).toBeVisible({ timeout: 15000 });

    await page.getByRole('button', { name: /English/i }).click();
    await page.getByRole('button', { name: /My cases/i }).click();
    await page.getByPlaceholder('123456').fill('445566');
    await page.getByRole('button', { name: /Save & continue/i }).click();
    await page.getByRole('button', { name: /Lock/i }).first().click();
    await expect(page.getByLabel(/passphrase/i)).toBeVisible();

    // 7. Lock in Notes mode shows Notes lock screen
    await page.goto('/#/notes');
    await page.getByLabel('Passcode').fill('445566');
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(page.getByRole('button', { name: /Lock/i }).first()).toBeVisible({ timeout: 15000 });
    await page.getByRole('button', { name: /Lock/i }).first().click();
    await expect(page.getByText('Locked notes')).toBeVisible();

    await context.close();
  });
});
