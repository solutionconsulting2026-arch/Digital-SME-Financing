import { defineConfig, devices } from '@playwright/test';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
// Optional: checkouts of the link apps, to test the full journey through the CRM links.
const consentDir = process.env.CONSENT_APP_DIR;
const documentsDir = process.env.DOCUMENTS_APP_DIR;

export default defineConfig({
  testDir: './e2e',
  timeout: 60000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4179',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Optional: use an already installed Chromium instead of `npx playwright install`.
        launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
      },
    },
  ],
  webServer: [
    {
      command: `${npm} run dev -- --host 127.0.0.1 --port 4179`,
      url: 'http://127.0.0.1:4179',
      reuseExistingServer: false,
      timeout: 60000,
    },
    ...(consentDir
      ? [{ command: `${npm} run dev -- --host 127.0.0.1 --port 5174 --strictPort`, cwd: consentDir, url: 'http://127.0.0.1:5174/consent/', timeout: 60000 }]
      : []),
    ...(documentsDir
      ? [{ command: `${npm} run dev -- --host 127.0.0.1 --port 5175 --strictPort`, cwd: documentsDir, url: 'http://127.0.0.1:5175/documents/', timeout: 60000 }]
      : []),
  ],
});
