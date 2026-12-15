import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Local dev: run the link apps (Digital-SME-Consent on 5174, Digital-SME-Documents on 5175)
// and they are served under this app's origin, as in production.
const CONSENT_DEV = process.env.CONSENT_DEV_URL || 'http://127.0.0.1:5174';
const DOCUMENTS_DEV = process.env.DOCUMENTS_DEV_URL || 'http://127.0.0.1:5175';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/consent': { target: CONSENT_DEV, changeOrigin: true },
      '/documents': { target: DOCUMENTS_DEV, changeOrigin: true },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
