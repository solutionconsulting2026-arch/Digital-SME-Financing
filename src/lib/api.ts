import type {
  ApplicationTask,
  CrmLeadSync,
  CrmStage,
  DraftApplication,
  PrescreenResponse,
  TrackedApplication,
} from '../types/api';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';

export class ApiClientError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init?.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiClientError(
      data.code || 'UNKNOWN_ERROR',
      data.message || 'Something went wrong. Please try again.',
      res.status
    );
  }
  return data as T;
}

export const api = {
  sendOtp(mobile: string) {
    return requestJson<{ requestId: string; expiresIn: number }>('/otp/send', {
      method: 'POST',
      body: JSON.stringify({ mobile }),
    });
  },

  verifyOtp(requestId: string, otp: string) {
    return requestJson<{ verified: boolean; token: string }>('/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ requestId, otp }),
    });
  },

  prescreen(brn: string, incorporationDate: string) {
    return requestJson<PrescreenResponse>('/prescreen', {
      method: 'POST',
      body: JSON.stringify({ brn, incorporationDate }),
    });
  },

  saveDraft(draft: DraftApplication) {
    return requestJson<{ draftId: string; savedAt: string }>('/drafts', {
      method: 'POST',
      body: JSON.stringify(draft),
    });
  },

  getDraft(brn: string, mobile: string, token: string) {
    const params = new URLSearchParams({ brn, mobile });
    return requestJson<DraftApplication>(`/drafts?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  submitApplication(
    draft: DraftApplication & { scorecard: 'SME_FAST_200K' | 'IPINTAS' }
  ) {
    return requestJson<{
      ref: string;
      stage: CrmStage;
      assignedRm: { name: string; phone: string; email: string };
    }>('/applications', {
      method: 'POST',
      body: JSON.stringify(draft),
    });
  },

  getApplication(ref: string) {
    return requestJson<TrackedApplication>(`/applications/${encodeURIComponent(ref)}`);
  },

  uploadDocument(
    ref: string,
    payload: {
      file: File;
      bank?: string;
      fromMonth?: string;
      toMonth?: string;
      taskId: string;
      markComplete?: boolean;
    }
  ) {
    const fd = new FormData();
    fd.append('file', payload.file);
    if (payload.bank) fd.append('bank', payload.bank);
    if (payload.fromMonth) fd.append('fromMonth', payload.fromMonth);
    if (payload.toMonth) fd.append('toMonth', payload.toMonth);
    fd.append('taskId', payload.taskId);
    fd.append('markComplete', payload.markComplete ? 'true' : 'false');

    return requestJson<{ docId: string }>(
      `/applications/${encodeURIComponent(ref)}/documents`,
      {
        method: 'POST',
        body: fd,
      }
    );
  },

  /** Stores the CRMNEXT lead sync state on the application record. */
  saveApplicationCrm(ref: string, crm: CrmLeadSync) {
    return requestJson<{ ok: boolean }>(`/applications/${encodeURIComponent(ref)}/crm`, {
      method: 'POST',
      body: JSON.stringify(crm),
    });
  },

  /** A director gives consent through the link the RM sent from the CRM. */
  submitConsent(
    ref: string,
    directorId: string,
    payload: { referenceId: string; faceMatchScore: number }
  ) {
    return requestJson<TrackedApplication>(
      `/applications/${encodeURIComponent(ref)}/consent/${encodeURIComponent(directorId)}`,
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },

  /** The customer finishes the document link (files are uploaded first with uploadDocument). */
  submitDocuments(
    ref: string,
    payload: { taskId: string; einvoice: { registered?: 'YES' | 'NO'; tin?: string } }
  ) {
    return requestJson<TrackedApplication>(
      `/applications/${encodeURIComponent(ref)}/documents/submit`,
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },

  submitKyc(
    ref: string,
    directorId: string,
    payload: {
      frontImg: string;
      backImg: string;
      selfieImg: string;
      signature: string;
      ocrNric?: string;
    }
  ) {
    return requestJson<{ status: 'VERIFIED' | 'MISMATCH' }>(
      `/applications/${encodeURIComponent(ref)}/kyc/${encodeURIComponent(directorId)}`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  acceptAip(ref: string) {
    return requestJson<TrackedApplication>(
      `/applications/${encodeURIComponent(ref)}/aip/accept`,
      {
        method: 'POST',
        body: JSON.stringify({ acceptTnc: true }),
      }
    );
  },

  declineAip(ref: string, reason: string, comment?: string) {
    return requestJson<TrackedApplication>(
      `/applications/${encodeURIComponent(ref)}/aip/decline`,
      {
        method: 'POST',
        body: JSON.stringify({ reason, comment }),
      }
    );
  },

  changeAip(ref: string, amount: number, tenure: number, comment: string) {
    return requestJson<TrackedApplication>(
      `/applications/${encodeURIComponent(ref)}/aip/change`,
      {
        method: 'POST',
        body: JSON.stringify({ amount, tenure, comment }),
      }
    );
  },

  confirmSiteVisit(ref: string, slot: string, action: 'CONFIRM' | 'RESCHEDULE' = 'CONFIRM') {
    return requestJson<TrackedApplication>(
      `/applications/${encodeURIComponent(ref)}/site-visit/confirm`,
      {
        method: 'POST',
        body: JSON.stringify({ slot, action }),
      }
    );
  },

  // Demo panel helpers
  demoSetStage(ref: string, stage: CrmStage, declineCategory?: string) {
    return requestJson<TrackedApplication>(
      `/demo/applications/${encodeURIComponent(ref)}/stage`,
      {
        method: 'POST',
        body: JSON.stringify({ stage, declineCategory }),
      }
    );
  },

  demoAddTask(ref: string, type: ApplicationTask['type'], payload?: Record<string, any>) {
    return requestJson<TrackedApplication>(
      `/demo/applications/${encodeURIComponent(ref)}/tasks`,
      {
        method: 'POST',
        body: JSON.stringify({ type, payload }),
      }
    );
  },

  demoCompleteTaskByRm(ref: string, taskId: string) {
    return requestJson<TrackedApplication>(
      `/demo/applications/${encodeURIComponent(ref)}/tasks/${encodeURIComponent(taskId)}/rm-complete`,
      {
        method: 'POST',
      }
    );
  },

  demoSetTakeover(ref: string, takenOverBy?: string) {
    return requestJson<TrackedApplication>(
      `/demo/applications/${encodeURIComponent(ref)}/takeover`,
      {
        method: 'POST',
        body: JSON.stringify({ takenOverBy }),
      }
    );
  },

  demoTogglePrescreenError(enabled: boolean) {
    return requestJson<{ enabled: boolean }>('/demo/prescreen-error', {
      method: 'POST',
      body: JSON.stringify({ enabled }),
    });
  },
};
