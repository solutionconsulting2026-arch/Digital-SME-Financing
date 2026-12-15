/**
 * Links the RM sends from the CRM after submission. Each is a separate app in its own repo,
 * served under this domain (vercel.json rewrites, vite dev proxy):
 *   /consent/:ref/:directorId   Digital-SME-Consent   (one per business owner)
 *   /documents/:ref             Digital-SME-Documents (to the applicant)
 * Same domain means the links share the demo data and the /api/crm proxy with this app.
 */
export const consentLink = (ref: string, directorId: string) =>
  `/consent/${encodeURIComponent(ref)}/${encodeURIComponent(directorId)}`;

export const documentLink = (ref: string) => `/documents/${encodeURIComponent(ref)}`;
