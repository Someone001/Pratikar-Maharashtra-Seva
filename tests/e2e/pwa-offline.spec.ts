import { test, expect } from '@playwright/test';

test.describe('PWA Offline & Manifest Verification', () => {
  test('precaches assets, serves neutral manifest, and loads offline after hard reload', async ({
    page,
    context,
  }) => {
    await page.goto('/');

    // Wait for service worker to become ready
    await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.ready;
      }
    });

    // Verify neutral manifest is reachable and valid JSON
    const notesManifestRes = await page.request.get('/manifest-notes.webmanifest');
    expect(notesManifestRes.ok()).toBe(true);
    const notesManifest = await notesManifestRes.json();
    expect(notesManifest.name).toBe('Notes');
    expect(notesManifest.short_name).toBe('Notes');
    expect(notesManifest.display).toBe('standalone');

    // Go offline and perform a hard reload
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });

    await expect(page.getByText('Choose your language')).toBeVisible();
    await context.setOffline(false);
  });
});
