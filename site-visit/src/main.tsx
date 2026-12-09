import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import './lib/i18n';
import App from './App';

registerSW({ immediate: true });

async function enableMocking() {
  const configuredBase = import.meta.env.VITE_API_BASE;
  if (configuredBase && !configuredBase.startsWith('/')) {
    return;
  }
  const { worker } = await import('./mocks/browser');
  await worker.start({
    serviceWorker: {
      url: `${import.meta.env.BASE_URL}mockServiceWorker.js`,
    },
    onUnhandledRequest: 'bypass',
  });
}

enableMocking().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
});
