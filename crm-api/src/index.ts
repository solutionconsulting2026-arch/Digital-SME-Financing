import { Hono } from 'hono';
import { handleDocument, handleHealth, handleLead } from './crm';

// Vercel service entrypoint. vercel.json rewrites /api/crm/* here.
const app = new Hono();

app.post('/api/crm/lead', (c) => handleLead(c.req.raw));
app.post('/lead', (c) => handleLead(c.req.raw));
app.post('/api/crm/document', (c) => handleDocument(c.req.raw));
app.get('/api/crm/health', () => handleHealth());
app.all('*', (c) => c.json({ ok: false, message: 'Not found' }, 404));

export default app;
