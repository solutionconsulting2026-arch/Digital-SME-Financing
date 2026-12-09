import { svApi } from '../lib/api';
import { generateSiteVisitPdfBlob } from '../lib/pdf/ReportDocument';
import {
  buildCrestMapping,
  flqResult,
  overallCompletionPct,
  suggestedRisk,
} from '../lib/svRules';
import type { SiteVisitSubmission } from '../types/sv';
import { loadPhotoBlob } from './blobStore';
import { useVisitStore } from './visitStore';

let retryTimer: number | null = null;
let retryAttempt = 0;

export async function processSubmissionQueue(): Promise<boolean> {
  const store = useVisitStore.getState();
  const { draft, context, forceOffline } = store;
  if (!draft || !context) return false;

  const isOffline = forceOffline || (typeof navigator !== 'undefined' && !navigator.onLine);
  if (isOffline) {
    store.setSubmission({
      status: 'QUEUED',
      progress: 0,
      error: 'Waiting for network connection. Will submit automatically when online.',
    });
    scheduleRetry();
    return false;
  }

  try {
    store.setSubmission({ status: 'UPLOADING', progress: 5 });

    // 1. Upload photos first (with per-file progress)
    const uploadedPhotoIds: string[] = [];
    const totalSteps = draft.photos.length + 2;

    for (let i = 0; i < draft.photos.length; i++) {
      const ph = draft.photos[i];
      const blob =
        (ph.annotatedBlobKey ? await loadPhotoBlob(ph.annotatedBlobKey) : undefined) ||
        (await loadPhotoBlob(ph.blobKey)) ||
        new Blob(['placeholder'], { type: 'image/jpeg' });

      const uploaded = await svApi.uploadPhoto(draft.visitId, blob, {
        id: ph.id,
        locationId: ph.locationId,
        category: ph.category,
        takenAt: ph.takenAt,
        pins: ph.pins,
      });
      uploadedPhotoIds.push(uploaded.photoId);

      const pct = Math.round(((i + 1) / totalSteps) * 100);
      useVisitStore.getState().setSubmission({ status: 'UPLOADING', progress: pct });
    }

    // 2. Generate & upload PDF report
    const tempReportId = `SVR-2026-${String(Math.floor(10000 + Math.random() * 89999))}`;
    const pdfBlob = await generateSiteVisitPdfBlob(draft, context, tempReportId);
    const reportRes = await svApi.uploadReport(draft.visitId, pdfBlob);

    useVisitStore
      .getState()
      .setSubmission({ status: 'UPLOADING', progress: 90, reportId: reportRes.reportId });

    // 3. Submit final JSON payload + CREST mapping
    const startMs = draft.startedAt ? new Date(draft.startedAt).getTime() : Date.now();
    const endMs = draft.checkOut?.at ? new Date(draft.checkOut.at).getTime() : Date.now();
    const durationMin = Math.max(1, Math.round((endMs - startMs) / 60000));

    const payload: SiteVisitSubmission = {
      draft,
      photoIds: uploadedPhotoIds,
      reportId: reportRes.reportId,
      derived: {
        flqResult: flqResult(draft.flq).status,
        suggestedRisk: suggestedRisk(draft).risk,
        finalRisk: draft.recommendation.risk,
        completionPct: overallCompletionPct(draft, context),
        durationMin,
      },
      crestMapping: {
        siteInspection: buildCrestMapping(draft, context),
      },
    };

    const finalRes = await svApi.submitVisit(draft.visitId, payload);
    retryAttempt = 0;
    if (retryTimer) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }

    await useVisitStore.getState().markSubmissionComplete(finalRes.reportId);
    useVisitStore.getState().addToast({
      title: 'Site visit submitted',
      message: `Report ${finalRes.reportId} synced to CRM.`,
      tone: 'success',
    });
    return true;
  } catch (err) {
    const stillOffline =
      useVisitStore.getState().forceOffline ||
      (typeof navigator !== 'undefined' && !navigator.onLine);
    useVisitStore.getState().setSubmission({
      status: stillOffline ? 'QUEUED' : 'FAILED',
      progress: 0,
      error: stillOffline
        ? 'Offline: queued for automatic upload when online.'
        : err instanceof Error
          ? err.message
          : 'Upload failed. Will retry automatically.',
    });
    scheduleRetry();
    return false;
  }
}

function scheduleRetry() {
  if (typeof window === 'undefined') return;
  if (retryTimer) window.clearTimeout(retryTimer);
  const delayMs = Math.min(30000, 3000 * Math.pow(2, retryAttempt));
  retryAttempt += 1;
  retryTimer = window.setTimeout(() => {
    const state = useVisitStore.getState();
    if (state.draft?.submission?.status === 'QUEUED' || state.draft?.submission?.status === 'FAILED') {
      processSubmissionQueue();
    }
  }, delayMs);
}
