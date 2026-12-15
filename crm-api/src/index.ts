import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { handleDocument, handleHealth, handleLead } from './crm';

// Vercel service entrypoint. vercel.json rewrites /api/crm/* here.
const app = new Hono();

/**
 * The consent and document upload apps also run on their own domains, opened from
 * the CRM with ?leadid=. They call this proxy, so only their origins may use it
 * from a browser; the CRM credentials stay on this server.
 */
const LINK_APP_ORIGIN = /^https:\/\/(consentsme|documentsuploadsme)(-[a-z0-9-]+)?\.vercel\.app$/;
const DEV_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1):517[45]$/;
app.use(
  '/api/crm/*',
  cors({
    origin: (origin) => (LINK_APP_ORIGIN.test(origin) || DEV_ORIGIN.test(origin) ? origin : null),
    allowMethods: ['GET', 'POST', 'OPTIONS'],
    allowHeaders: ['Content-Type'],
    maxAge: 600,
  })
);

app.post('/api/crm/lead', (c) => handleLead(c.req.raw));
app.post('/lead', (c) => handleLead(c.req.raw));
app.post('/api/crm/document', (c) => handleDocument(c.req.raw));
app.get('/api/crm/health', () => handleHealth());
app.all('*', (c) => c.json({ ok: false, message: 'Not found' }, 404));

export default app;
