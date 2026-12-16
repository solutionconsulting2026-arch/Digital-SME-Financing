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

    // The summary rail shows no facility before the customer has described the need
    await expect(page.getByTestId('summary-no-recommendation')).toBeVisible();
    await page.getByLabel(/i confirm these details are correct/i).check();

    await page.getByRole('button', { name: /^continue/i }).click();

    // Step 3: Your need. The AI advisor recommends the facility (no product picker)
    await expect(page).toHaveURL(/\/apply\/need/);
    await expect(page.getByRole('radiogroup', { name: /sme financing products/i })).toHaveCount(0);
    await page.getByLabel(/what do you need the financing for/i).selectOption(
      'Install solar panels or energy-efficient equipment'
    );
    await expect(page.getByTestId('ai-product-name')).toHaveText(/BNM Fund/, { timeout: 5000 });
    await expect(page.getByTestId('ai-recommendation')).toContainText(/% match/);
    // 2–3 ranked facilities; best match preselected, applicant can pick another
    const options = page.getByRole('radiogroup', { name: /recommended facilities/i }).getByRole('radio');
    await expect(options).toHaveCount(3);
    await expect(page.getByTestId('ai-option-TL_BNM')).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('ai-option-TL_ONLINE').click();
    await expect(page.getByTestId('ai-product-name')).toHaveText(/SME Online/);
    await page.getByTestId('ai-option-TL_BNM').click();
    await expect(page.getByTestId('ai-product-name')).toHaveText(/BNM Fund/);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/step3-need-ai-1440.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/step3-need-ai-390.png`, fullPage: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: /continue with selected facility/i }).last().click();

    // Step 3: Review & submit (closes the application and creates the CRM record)
    await expect(page).toHaveURL(/\/apply\/review/);
    await page.getByLabel(/declaration of truth/i).check();
    await page.getByLabel(/product disclosure sheet/i).check();
    await page.getByLabel(/terms & conditions/i).check();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/step3-review-1440.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/step3-review-390.png`, fullPage: true });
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

    // CRM: the document link is refused until every business owner has consented
    const crmTask = (ref: string, type: string) =>
      page.evaluate(
        async ([r, t]) =>
          (
            await fetch(`/api/demo/applications/${r}/tasks`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ type: t }),
            })
          ).status,
        [ref, type]
      );
    expect(await crmTask(appRef, 'DOCUMENT_UPLOAD')).toBe(409);

    // CRM: send consent links to the business owners (60% applicant and 30% director; 10% needs none)
    expect(await crmTask(appRef, 'DIRECTOR_CONSENT')).toBe(200);
    const consentCard = page.getByTestId('consent-task');
    await expect(consentCard).toBeVisible({ timeout: 9000 });
    await expect(consentCard.getByText('0 of 2 consented')).toBeVisible();
    await expect(page.getByTestId('consent-link-dir-1')).toHaveAttribute('href', `/consent/${appRef}/dir-1`);

    if (process.env.CONSENT_APP_DIR && process.env.DOCUMENTS_APP_DIR) {
      // A readable 640x400 test image (passes the AI quality check; a 1x1 pixel would be flagged as blurry)
      const png = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="100%" height="100%" fill="#d9e4ef"/>${Array.from(
          { length: 12 },
          (_, i) => `<text x="30" y="${40 + i * 30}" font-family="sans-serif" font-size="20" fill="#1d1f24">MYKAD TEST LINE ${i + 1}</text>`
        ).join('')}</svg>`
      );
      // Each director opens their SMS link (consentsme app)
      for (const [id, name] of [
        ['dir-1', 'Siti Binti Kassim'],
        ['dir-2', 'Lim Wei Jian'],
      ]) {
        await page.goto(`/consent/${appRef}/${id}`);
        await page.getByRole('button', { name: /fill from sms/i }).click();
        await page.getByRole('button', { name: /request otp/i }).click();
        const otp = ((await page.getByTestId('demo-otp').innerText()).match(/\d{6}/) || [''])[0];
        for (let i = 0; i < 6; i++) await page.getByLabel(`OTP digit ${i + 1}`).fill(otp[i]);
        // On a computer the MyKad is uploaded as a file and the selfie taken with the webcam
        await page.getByTestId('mykad-upload').setInputFiles({ name: 'id.svg', mimeType: 'image/svg+xml', buffer: png });
        for (const label of ['Selfie (liveness)']) {
          // Opens the in-page camera; with no camera in the test browser, use its phone-camera/gallery fallback
          await page.getByRole('button', { name: `Take ${label} for ${name}` }).click();
          await page.getByTestId('camera').locator('input[type=file]').setInputFiles({ name: 'id.svg', mimeType: 'image/svg+xml', buffer: png });
          await page.getByTestId('camera-use').click();
        }
        await expect(page.getByTestId('ai-identity')).toContainText(/passive liveness/i, { timeout: 8000 });
        await expect(page.getByTestId('ai-identity')).not.toContainText(/analysing/i, { timeout: 8000 });
        await page.getByLabel(/credit checks/i).check();
        await page.getByLabel(/privacy notice/i).check();
        if (id === 'dir-2') {
          await page.screenshot({ path: `${SCREENSHOT_DIR}/link-consent-1440.png`, fullPage: true });
          await page.setViewportSize({ width: 390, height: 844 });
          await page.screenshot({ path: `${SCREENSHOT_DIR}/link-consent-390.png`, fullPage: true });
          await page.setViewportSize({ width: 1440, height: 900 });
        }
        await page.getByTestId('give-consent').click();
        await expect(page.getByText(/consent received/i)).toBeVisible({ timeout: 8000 });
      }

      // CRM: every owner consented, so the document link can be sent
      await page.goto(`/track/${appRef}`);
      await expect(page.getByTestId('consent-task').getByText('2 of 2 consented')).toBeVisible({ timeout: 9000 });
      expect(await crmTask(appRef, 'DOCUMENT_UPLOAD')).toBe(200);
      await expect(page.getByTestId('document-link')).toBeVisible({ timeout: 9000 });
      await page.getByTestId('document-link').click();

      // Customer uploads documents (documentsuploadsme app)
      await expect(page).toHaveURL(new RegExp(`/documents/${appRef}`));
      await page.getByRole('button', { name: /send otp/i }).click();
      for (let i = 0; i < 6; i++) await page.getByLabel(`OTP digit ${i + 1}`).fill('123456'[i]);
      await page.getByRole('button', { name: /verify & continue/i }).click();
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
      await expect(page.getByTestId('doc-ai')).toHaveCount(2, { timeout: 8000 });
      await expect(page.getByTestId('ai-readiness')).toContainText(/cash-flow/i);
      await page.getByLabel('Yes', { exact: true }).check();
      await page.getByLabel(/tax identification number/i).fill('C2517451009');
      await page.screenshot({ path: `${SCREENSHOT_DIR}/link-documents-1440.png`, fullPage: true });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({ path: `${SCREENSHOT_DIR}/link-documents-390.png`, fullPage: true });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.getByRole('button', { name: /submit documents/i }).click();
      await expect(page.getByText(/documents received/i)).toBeVisible({ timeout: 8000 });
      await page.getByRole('link', { name: /track my application/i }).click();
      await expect(page.getByTestId('document-task').getByText('Received', { exact: true })).toBeVisible({ timeout: 9000 });
    }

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
