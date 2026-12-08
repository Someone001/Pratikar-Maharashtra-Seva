import { test, expect } from '@playwright/test';

test.describe('Pratikar PWA E2E Journey', () => {
  test('Complete Victim and Helper User Journey', async ({ page }) => {
    await page.goto('/');

    // 1. Verify Onboarding and Legal Disclaimers
    await expect(page.getByText('What Pratikar Does')).toBeVisible();
    await expect(page.getByText('What Pratikar is NOT')).toBeVisible();
    await expect(page.getByText('Rule 3(2)(b)')).toBeVisible();

    // Advance to Safety Check 1
    await page.getByRole('button', { name: /start/i }).click();
    await page.getByText('Yes, I am safe right now').click();
    await expect(page.getByText('Age Safety Verification')).toBeVisible();

    // 2. Test Minor Protection Stop Safeguard
    await page.getByText('No, under 18 years old').click();
    await expect(page.getByText('Immediate Child Protection Protocol')).toBeVisible();
    await expect(page.getByText('1098').first()).toBeVisible();
    await expect(page.getByText('cybercrime.gov.in').first()).toBeVisible();

    // Advance as adult helper
    await page.getByText('I am an adult helper assisting on their behalf').click();
    await expect(page.getByText('Set up quick capture')).toBeVisible();
    await page.getByRole('button', { name: /Continue to Vault Setup/i }).click();

    // 3. Vault Setup
    await expect(page.getByText('Create Your Local Vault Passphrase')).toBeVisible();
    await page
      .getByPlaceholder('Enter a strong passphrase or PIN (minimum 8 characters)')
      .fill('safe-password-2026');
    await page.getByPlaceholder('Re-enter your passphrase').fill('safe-password-2026');
    await page.getByRole('button', { name: 'Create Encrypted Vault & Continue' }).click();

    // 4. Simplified Home (3 primary actions)
    await expect(page.getByText('You are safe here')).toBeVisible();
    await expect(page.getByRole('button', { name: /Get help now/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Quick capture/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /My cases/i })).toBeVisible();

    // Create a new case via My cases
    await page.getByRole('button', { name: /My cases/i }).click();
    await expect(page.getByText('Case Management')).toBeVisible();

    await page.getByRole('button', { name: 'New Case' }).first().click();
    await page.getByPlaceholder('e.g., Case 1').fill('Instagram Threat Incident');
    await page.getByLabel('Reporting Mode').selectOption('self');
    await page.getByLabel('Being threatened with sharing / sextortion / blackmail').check();
    await page.getByRole('button', { name: 'Save Case' }).click();

    await expect(page.getByText('Instagram Threat Incident')).toBeVisible();

    // 5. Guided Path (<30s first step) -> 5-step Takedown Wizard
    await page.getByRole('link', { name: /Get help/i }).click();
    await expect(page.getByText('Are you safe right now?')).toBeVisible();
    await page.getByRole('button', { name: /Yes, I am in a safe place/i }).click();
    await page.getByRole('button', { name: /18 or older/i }).click();
    await expect(page.getByText('Do not pay money.')).toBeVisible();
    await page.getByRole('button', { name: /Ask platform to remove it/i }).click();

    // Step 1: Platform -> Step 2: Link -> Step 3: Details -> Step 4: Review -> Step 5: Copy/Share
    await expect(page.getByText('Which app or site is it on?')).toBeVisible();
    await page.getByRole('button', { name: /Next/i }).click();
    await expect(page.getByText('Add the link (optional)')).toBeVisible();
    await page.getByRole('button', { name: /Next/i }).click();
    await expect(page.getByText('What happened?')).toBeVisible();
    await page.getByRole('button', { name: /Next/i }).click();
    await expect(page.getByText('Review your 24-hour request')).toBeVisible();
    await page.getByRole('button', { name: /Next/i }).click();
    await expect(page.getByText('Copy and send your request')).toBeVisible();
    await page.getByRole('button', { name: /I sent it - start 24-hour timer/i }).click();
    await expect(page.getByText('24-hour timer started')).toBeVisible();

    // 6. Navigate via More -> Evidence Vault
    await page.getByRole('link', { name: /More/i }).click();
    await page.getByRole('button', { name: /Evidence Vault/i }).click();
    await expect(page.getByText('Tamper-Evident Evidence Vault')).toBeVisible();

    await page.getByRole('button', { name: 'Add Evidence Record' }).first().click();
    await page.getByPlaceholder(/record factual observations/i).fill('Received blackmail message on DM');
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(page.getByText('Received blackmail message on DM')).toBeVisible();
    await expect(page.getByText('Hash chain verified: all cryptographic links intact.')).toBeVisible();

    // 7. More -> Police Summary
    await page.getByRole('link', { name: /More/i }).click();
    await page.getByRole('button', { name: /Police Summary/i }).click();
    await expect(page.getByText('NCII Redress & Evidence Summary')).toBeVisible();
    await expect(page.getByText('Instagram Threat Incident')).toBeVisible();

    // 8. More -> Helplines & Official Guide
    await page.getByRole('link', { name: /More/i }).click();
    await page.getByRole('button', { name: /Helplines/i }).click();
    await expect(page.getByText('Official Channels & Legal SOP')).toBeVisible();
    await expect(page.getByText('National Cybercrime Helpline 1930')).toBeVisible();
  });
});
