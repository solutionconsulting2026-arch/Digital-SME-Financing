import { useDraftStore } from '../store/draftStore';
import type { CrmLeadSync } from '../types/api';

/**
 * Moves the CRMNEXT lead through the SME Financing process as the customer
 * completes each step of the digital journey:
 *
 *   1  New Lead                       (Business verification done -> lead created)
 *   2  Document Collection Pending    (Company & director details confirmed)
 *   3  Pending Consent                (Documents step done)
 *   4  Credit Approval in Progress    (Consents accepted and application submitted)
 *
 * The CRM process advances one status per update call, so syncing to a stage
 * catches up any missed steps in order. Calls are queued so they never overlap.
 * CRM errors are logged and stored on the draft; they never block the customer.
 */
export const CRM_STAGES = [
  'Not created',
  'New Lead',
  'Document Collection Pending',
  'Pending Consent',
  'Credit Approval in Progress',
] as const;

export const CRM_STAGE = {
  NEW_LEAD: 1,
  PENDING_DOCUMENTS: 2,
  PENDING_CONSENT: 3,
  CREDIT_APPROVAL: 4,
} as const;

const CRM_ENDPOINT = import.meta.env.VITE_CRM_ENDPOINT || '/api/crm/lead';

async function callCrm(body: Record<string, unknown>): Promise<{ leadId: string }> {
  const res = await fetch(CRM_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.message || `CRM proxy HTTP ${res.status}`);
  }
  return data;
}

function currentSync(): CrmLeadSync {
  const { draft } = useDraftStore.getState();
  const brn = draft.business.brn;
  // A different BRN means a different business: start a new lead.
  if (draft.crm && draft.crm.brn === brn) return draft.crm;
  return { brn, stage: 0 };
}

function save(sync: CrmLeadSync) {
  try {
    useDraftStore.getState().setCrm({ ...sync, updatedAt: new Date().toISOString() });
  } catch (err) {
    console.warn('[crm] could not store sync state:', err);
  }
}

async function runSync(target: number) {
  let sync = currentSync();

  try {
    if (!sync.leadId) {
      const { draft } = useDraftStore.getState();
      const contact =
        draft.directors.find((d) => d.id === draft.contactDirectorId) || draft.directors[0];
      const leadName = draft.company.name || draft.business.brn;
      const { leadId } = await callCrm({
        action: 'create',
        lead: { leadName, lastName: contact?.name || leadName },
      });
      sync = { ...sync, leadId, stage: CRM_STAGE.NEW_LEAD, lastError: undefined };
      save(sync);
      console.info(`[crm] Lead ${leadId} created at "${CRM_STAGES[sync.stage]}"`);
    }

    while (sync.stage < target) {
      await callCrm({ action: 'update', leadId: sync.leadId });
      sync = { ...sync, stage: sync.stage + 1, lastError: undefined };
      save(sync);
      console.info(`[crm] Lead ${sync.leadId} moved to "${CRM_STAGES[sync.stage]}"`);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[crm] sync failed:', message);
    save({ ...sync, lastError: message });
  }
}

let queue: Promise<void> = Promise.resolve();

/** Create the lead if needed, then advance it until it reaches `target`. */
export function syncCrmLead(target: number): Promise<void> {
  // Never rejects: CRM problems must not block the customer journey.
  queue = queue.then(() => runSync(target)).catch((err) => console.error('[crm] sync error:', err));
  return queue;
}
