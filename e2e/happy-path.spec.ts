import fs from 'node:fs';
import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = 'screenshots';

test.describe('RHB SME Financing Happy Path', () => {
  test('apply -> submit -> demo-panel AIP offer -> accept -> approved + screenshots (390px & 1440px)', async ({
    page,
  }) => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

    // 1. Check 360px has zero horizontal overflow
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/apply');
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);

    // 2. Capture Landing at 390px and 1440px
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/landing-390.png`, fullPage: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(
      page.getByRole('heading', { name: /financing for your business, decided in days/i })
    ).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/landing-1440.png`, fullPage: true });

    // Verify no Demo button or Demo mode pill is shown
    await expect(page.getByRole('button', { name: /^demo$/i })).toHaveCount(0);
    await expect(page.getByText(/demo portal/i)).toHaveCount(0);

    // Start application -> Step 1: Business verification
    await page.getByRole('button', { name: /start application/i }).click();
    await expect(page).toHaveURL(/\/apply\/business/);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/step1-business-1440.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/step1-business-390.png`, fullPage: true });
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.getByLabel(/business registration no/i).fill('201901031904');
    await page.getByLabel(/date of incorporation/i).fill('2019-03-14');
    await page.getByLabel(/applicant mobile number/i).fill('0123456789');
    await page.getByLabel(/applicant email/i).fill('siti@nusantaraorganic.com.my');
    await page.getByRole('button', { name: /send otp/i }).click();

    for (let i = 0; i < 6; i++) {
      await page.getByLabel(`OTP digit ${i + 1}`).fill('123456'[i]);
    }
    await page.getByRole('button', { name: /verify & continue/i }).click();

    // Step 2: Details & financing
    await expect(page).toHaveURL(/\/apply\/details/, { timeout: 12000 });
    await expect(
      page.getByText(/Welcome back\. We've used your existing records\./i)
    ).toBeVisible();
    await expect(
      page.getByText('MAJU JAYA ENGINEERING SDN. BHD').first()
    ).toBeVisible();

    await page.screenshot({ path: `${SCREENSHOT_DIR}/step2-details-1440.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/step2-details-390.png`, fullPage: true });
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.getByLabel(/i confirm these details are correct/i).check();
    await page.getByRole('button', { name: /continue/i }).click();

    // Step 3: Business owner consent (before documents, as in the RHB journey)
    await expect(page).toHaveURL(/\/apply\/consent/);
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64'
    );
    const identity = async (scope: ReturnType<typeof page.getByTestId>, name: string) => {
      for (const label of ['MyKad front', 'MyKad back', 'Selfie (liveness)']) {
        await scope.getByLabel(`${label} for ${name}`).setInputFiles({ name: 'id.png', mimeType: 'image/png', buffer: png });
      }
    };

    // Applicant (60%): MyKad + selfie + last 4 NRIC + consent + face match
    const applicant = page.getByTestId('director-consent-dir-1');
    await identity(applicant, 'Siti Binti Kassim');
    await applicant.getByLabel(/last 4 digits of your mykad/i).fill('5482');
    await applicant.getByLabel(/credit checks/i).check();
    await applicant.getByLabel(/privacy notice/i).check();
    await applicant.getByTestId('verify-consent-dir-1').click();
    await expect(applicant.getByText(/verified in this application/i)).toBeVisible({ timeout: 5000 });

    // Director with 30%: SMS with reference ID, then OTP + MyKad + selfie on this device
    const owner = page.getByTestId('director-consent-dir-2');
    await owner.getByLabel(/director's mobile number/i).fill('0129876543');
    await owner.getByTestId('send-sms-dir-2').click();
    const ref = (await owner.getByTestId('ref-dir-2').innerText()).replace(/\s/g, '');
    expect(ref).toMatch(/^\d{16}$/);
    await owner.getByTestId('on-device-dir-2').click();
    await owner.getByLabel('Mobile number', { exact: true }).fill('0129876543');
    await owner.getByLabel(/16-digit reference id/i).fill(ref);
    await owner.getByLabel(/last 4 digits of mykad/i).fill('5103');
    await owner.getByRole('button', { name: /request otp/i }).click();
    const otp = ((await owner.getByTestId('demo-otp-dir-2').innerText()).match(/\d{6}/) || [''])[0];
    for (let i = 0; i < 6; i++) await owner.getByLabel(`OTP digit ${i + 1}`).fill(otp[i]);
    await identity(owner, 'Lim Wei Jian');
    await owner.getByLabel(/credit checks/i).check();
    await owner.getByLabel(/privacy notice/i).check();
    await owner.getByTestId('verify-consent-dir-2').click();
    await expect(owner.getByText(/consented through sms link/i)).toBeVisible({ timeout: 5000 });

    // Director with 10% is inactive: no consent needed
    await expect(page.getByTestId('director-consent-dir-3').getByText(/not required/i)).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/step3-consent-1440.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/step3-consent-390.png`, fullPage: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: /continue to documents/i }).last().click();

    // Step 4: Documents, e-Invoice/TIN, declaration & submit
    await expect(page).toHaveURL(/\/apply\/documents/);
    await page.locator('#upload-bank-statements').setInputFiles({
      name: 'RHB_Bank_Statements_Jun_Nov_2026.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n%Sample bank statement\n'),
    });
    await page.locator('#upload-ssm-docs').setInputFiles({
      name: 'SSM_Company_Profile_Section14_58.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n%Sample SSM profile\n'),
    });
    await page.getByLabel('Yes', { exact: true }).check();
    await page.getByLabel(/tax identification number/i).fill('C2517451009');
    await page.getByLabel(/declaration of truth/i).check();
    await page.getByLabel(/product disclosure sheet/i).check();
    await page.getByLabel(/terms & conditions/i).check();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/step4-documents-1440.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/step4-documents-390.png`, fullPage: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: /submit application/i }).last().click();

    // Confirmation
    await expect(page).toHaveURL(/\/apply\/done\/APP-2026-/, { timeout: 10000 });
    await expect(page.getByRole('heading', { name: /application submitted/i })).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/confirmation-1440.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/confirmation-390.png`, fullPage: true });
    await page.setViewportSize({ width: 1440, height: 900 });

    const appUrl = page.url();
    const appRef = appUrl.split('/').pop() || 'APP-2026-01801';

    await page.getByRole('button', { name: /track my application/i }).click();

    // Tracker
    await expect(page).toHaveURL(new RegExp(`/track/${appRef}`));
    await expect(page.getByText('MAJU JAYA ENGINEERING SDN. BHD')).toBeVisible();

    // Simulate CRM sending Offer in Principle -> picked up by 5s tracker poll
    await page.evaluate(async (ref) => {
      await fetch(`/api/demo/applications/${ref}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'AIP_OFFER',
          payload: { amount: 500000, tenureMonths: 60, ratePct: 5.5 },
        }),
      });
    }, appRef);

    // Wait for 5s poll to surface the AIP offer card
    await expect(
      page.getByRole('heading', { name: /your offer in principle/i })
    ).toBeVisible({ timeout: 9000 });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/tracker-offer-1440.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/tracker-offer-390.png`, fullPage: true });
    await page.setViewportSize({ width: 1440, height: 900 });

    // Accept the Offer
    await page.getByRole('button', { name: /accept offer/i }).click();
    await page.getByLabel(/i confirm that i am authorised/i).check();
    await page.getByRole('button', { name: /confirm & accept/i }).click();
    await expect(page.getByText(/offer accepted/i)).toBeVisible({ timeout: 8000 });

    // Simulate CRM final approval -> picked up by 5s tracker poll
    await page.evaluate(async (ref) => {
      await fetch(`/api/demo/applications/${ref}/stage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage: 'APPROVED' }),
      });
    }, appRef);

    await expect(
      page.getByRole('heading', { name: /congratulations! your financing is approved/i })
    ).toBeVisible({ timeout: 9000 });

    // Visit eKYC capture screen and capture screenshots at 390px and 1440px
    await page.goto(`/kyc/${appRef}/dir-1#token=demo`);
    await page.getByLabel(/i consent to rhb bank processing/i).check();
    await page.getByRole('button', { name: /begin verification/i }).click();
    await expect(page.getByRole('heading', { name: /capture mykad front/i })).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/ekyc-capture-1440.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/ekyc-capture-390.png`, fullPage: true });
  });
});
