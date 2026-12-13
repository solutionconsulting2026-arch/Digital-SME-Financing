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
const CRM_DOC_ENDPOINT = import.meta.env.VITE_CRM_DOC_ENDPOINT || '/api/crm/document';

/** A file to attach to the CRM lead (e.g. a director's MyKad photo). */
export interface CrmDocument {
  key: string;
  fileName: string;
  /** Either an in-memory file/blob or a data URL. */
  blob?: Blob;
  dataUrl?: string;
}

/** Vercel functions accept at most 4.5 MB per request. */
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

const MAX_IMAGE_DIM = 1600;

/** Images are downscaled to JPEG so each upload stays well under the 4.5 MB function limit. */
async function toUploadBlob(doc: CrmDocument): Promise<{ blob: Blob; fileName: string }> {
  const original = doc.blob ?? (await (await fetch(doc.dataUrl!)).blob());
  if (!original.type.startsWith('image/') || original.type === 'image/svg+xml') {
    return { blob: original, fileName: doc.fileName };
  }
  try {
    const bitmap = await createImageBitmap(original);
    const scale = Math.min(1, MAX_IMAGE_DIM / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.82)
    );
    if (!blob) throw new Error('canvas.toBlob returned null');
    return { blob, fileName: doc.fileName.replace(/\.[^.]+$/, '') + '.jpg' };
  } catch (err) {
    console.warn('[crm] image compression failed, sending original:', err);
    return { blob: original, fileName: doc.fileName };
  }
}

async function uploadDocument(leadId: string, doc: CrmDocument) {
  const { blob, fileName } = await toUploadBlob(doc);
  if (blob.size > MAX_UPLOAD_BYTES) {
    throw new Error(`${fileName} is ${(blob.size / 1048576).toFixed(1)} MB; the upload limit is 4 MB`);
  }
  const fd = new FormData();
  fd.append('leadId', leadId);
  fd.append('file', blob, fileName);
  const res = await fetch(CRM_DOC_ENDPOINT, { method: 'POST', body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data.message || `Document upload HTTP ${res.status}`);
  return data as { fileId?: number | string };
}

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

async function runSync(target: number, documents: CrmDocument[]) {
  let sync = currentSync();

  try {
    if (!sync.leadId) {
      const { draft } = useDraftStore.getState();
      const contact =
        draft.directors.find((d) => d.id === draft.contactDirectorId) || draft.directors[0];
      const leadName = draft.company.name || draft.business.brn;
      const { leadId } = await callCrm({
        action: 'create',
        lead: { leadName, lastName: contact?.name || leadName, productId: draft.productId },
      });
      sync = { ...sync, leadId, stage: CRM_STAGE.NEW_LEAD, lastError: undefined };
      save(sync);
      console.info(`[crm] Lead ${leadId} created at "${CRM_STAGES[sync.stage]}"`);
    }

    const advanceTo = async (stage: number) => {
      while (sync.stage < stage) {
        await callCrm({ action: 'update', leadId: sync.leadId });
        sync = { ...sync, stage: sync.stage + 1, lastError: undefined };
        save(sync);
        console.info(`[crm] Lead ${sync.leadId} moved to "${CRM_STAGES[sync.stage]}"`);
      }
    };

    // Attach documents while the lead is in the stage just before `target`
    // (Documents step: before Pending Consent; Consent step: before Credit Approval).
    if (documents.length > 0) {
      await advanceTo(Math.max(CRM_STAGE.NEW_LEAD, target - 1));
      for (const doc of documents) {
        if (sync.uploadedDocs?.includes(doc.key)) continue;
        try {
          const { fileId } = await uploadDocument(sync.leadId!, doc);
          sync = { ...sync, uploadedDocs: [...(sync.uploadedDocs || []), doc.key] };
          save(sync);
          console.info(`[crm] Uploaded ${doc.fileName} to lead ${sync.leadId} (FileId ${fileId})`);
        } catch (err) {
          // A failed attachment must not stop the lead from progressing.
          const message = err instanceof Error ? err.message : String(err);
          console.error(`[crm] upload of ${doc.fileName} failed:`, message);
          sync = { ...sync, lastError: message };
          save(sync);
        }
      }
    }

    await advanceTo(target);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[crm] sync failed:', message);
    save({ ...sync, lastError: message });
  }
}

let queue: Promise<void> = Promise.resolve();

/**
 * Create the lead if needed, then advance it until it reaches `target`.
 * `documents` are attached to the lead just before its final move to `target`.
 */
export function syncCrmLead(target: number, documents: CrmDocument[] = []): Promise<void> {
  // Never rejects: CRM problems must not block the customer journey.
  queue = queue.then(() => runSync(target, documents)).catch((err) => console.error('[crm] sync error:', err));
  return queue;
}
