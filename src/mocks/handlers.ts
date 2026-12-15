import { http, HttpResponse, delay } from 'msw';
import { calcInstalment, scorecardFor } from '../lib/finance';
import { extractMYPhoneDigits } from '../lib/validation';
import { theme } from '../theme';
import type {
  ApplicationTask,
  CrmLeadSync,
  CrmStage,
  DraftApplication,
  PrescreenResponse,
  TrackedApplication,
} from '../types/api';
import { getDb, persistDb } from './db';
import { ASSIGNED_RMS, PRESCREEN_FIXTURES } from './fixtures';

const DEMO_OTP = '123456';

async function realisticDelay() {
  if (typeof window !== 'undefined' && (window as any).__MSW_FAST__) {
    await delay(50);
    return;
  }
  if (import.meta.env.MODE === 'test') {
    await delay(10);
    return;
  }
  const ms = 600 + Math.floor(Math.random() * 1200);
  await delay(ms);
}

function errorJson(status: number, code: string, message: string) {
  return HttpResponse.json({ code, message }, { status });
}

const consentDone = (d: TrackedApplication['directors'][number]) =>
  d.consent?.status === 'CONSENTED' || d.consent?.status === 'MANUAL';

/** Directors who must consent (applicant, or 25% or more) and have not yet. */
function pendingConsents(app: TrackedApplication) {
  return app.directors.filter((d) => d.consentRequired && !consentDone(d));
}

function newReferenceId() {
  let id = String(1 + Math.floor(Math.random() * 9));
  while (id.length < 16) id += Math.floor(Math.random() * 10);
  return id;
}

/** Demo mobile for a director when the CRM has none on file. */
function demoMobile(idx: number) {
  return `01${2 + (idx % 7)}-${String(3456789 + idx * 1111).slice(0, 3)} ${String(6789 + idx * 37).slice(-4)}`;
}

export const handlers = [
  // POST /api/otp/send
  http.post('/api/otp/send', async ({ request }) => {
    await realisticDelay();
    const body = (await request.json()) as { mobile: string };
    const db = getDb();
    const requestId = `otp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    db.otpRequests[requestId] = {
      mobile: body.mobile,
      attempts: 0,
    };
    persistDb();
    return HttpResponse.json({ requestId, expiresIn: 300 });
  }),

  // POST /api/otp/verify
  http.post('/api/otp/verify', async ({ request }) => {
    await realisticDelay();
    const body = (await request.json()) as { requestId: string; otp: string };
    const db = getDb();
    const record = db.otpRequests[body.requestId];

    if (!record) {
      // Allow demo verification even if page reloaded mid-flow
      if (body.otp === DEMO_OTP) {
        return HttpResponse.json({ verified: true, token: `tok-${Date.now()}` });
      }
      return errorJson(400, 'OTP_EXPIRED', 'Your verification code has expired. Please request a new one.');
    }

    if (record.lockedUntil && Date.now() < record.lockedUntil) {
      return errorJson(
        429,
        'OTP_LOCKED',
        'Too many incorrect attempts. Please wait 10 minutes before requesting a new code.'
      );
    }

    if (body.otp !== DEMO_OTP) {
      record.attempts += 1;
      if (record.attempts >= 3) {
        record.lockedUntil = Date.now() + 10 * 60 * 1000;
        persistDb();
        return errorJson(
          429,
          'OTP_LOCKED',
          'Too many incorrect attempts. Please try again in 10 minutes.'
        );
      }
      persistDb();
      return errorJson(
        400,
        'OTP_INVALID',
        `That code doesn't match. You have ${3 - record.attempts} attempt(s) left.`
      );
    }

    delete db.otpRequests[body.requestId];
    persistDb();
    return HttpResponse.json({ verified: true, token: `tok-${Date.now()}` });
  }),

  // POST /api/prescreen
  http.post('/api/prescreen', async ({ request }) => {
    await realisticDelay();
    const db = getDb();
    if (db.simulatePrescreenError) {
      return errorJson(
        503,
        'BUREAU_TIMEOUT',
        'SSM and CTOS services took too long to respond. Please try again.'
      );
    }

    const body = (await request.json()) as { brn: string; incorporationDate: string };
    const cleanedBrn = body.brn.replace(/\D/g, '');
    const fixture = PRESCREEN_FIXTURES[cleanedBrn];

    if (fixture) {
      const response: PrescreenResponse = structuredClone(fixture);
      if (response.ssmUnavailable && body.incorporationDate) {
        response.company.incorporationDate = body.incorporationDate;
      }
      return HttpResponse.json(response);
    }

    const generic: PrescreenResponse = {
      customerType: 'NTB',
      ongoingApplication: false,
      company: {
        name: 'MAJU JAYA ENGINEERING SDN. BHD',
        entityType: 'Private Limited (Sdn Bhd)',
        incorporationDate: body.incorporationDate,
        msic: {
          code: '71102',
          description: 'Engineering activities and related technical consultancy',
        },
        registeredAddress: 'No. 12, Jalan Maju Jaya, Taman Maju Jaya, 55100 Kuala Lumpur',
        paidUpCapital: 250000,
      },
      directors: [
        {
          id: 'dir-1',
          name: 'Azlan Shah bin Mahmood',
          nric: '860410-14-5217',
          role: 'Managing Director',
          sharePct: 100,
          direct: true,
        },
      ],
    };

    return HttpResponse.json(generic);
  }),

  // POST /api/drafts
  http.post('/api/drafts', async ({ request }) => {
    await delay(150);
    const body = (await request.json()) as DraftApplication;
    const db = getDb();
    const savedAt = new Date().toISOString();
    const key = `${body.business.brn.replace(/\D/g, '')}:${extractMYPhoneDigits(body.business.mobile)}`;
    db.drafts[body.draftId] = { ...body, savedAt };
    if (body.business.brn && body.business.mobile) {
      db.drafts[key] = { ...body, savedAt };
    }
    persistDb();
    return HttpResponse.json({ draftId: body.draftId, savedAt });
  }),

  // GET /api/drafts?brn=&mobile=
  http.get('/api/drafts', async ({ request }) => {
    await realisticDelay();
    const url = new URL(request.url);
    const brn = (url.searchParams.get('brn') || '').replace(/\D/g, '');
    const mobile = extractMYPhoneDigits(url.searchParams.get('mobile') || '');
    const db = getDb();
    const key = `${brn}:${mobile}`;
    const draft = db.drafts[key];
    if (!draft) {
      return errorJson(
        404,
        'DRAFT_NOT_FOUND',
        'No saved application found for that BRN and mobile number.'
      );
    }
    return HttpResponse.json(draft);
  }),

  // POST /api/applications
  http.post('/api/applications', async ({ request }) => {
    await realisticDelay();
    const body = (await request.json()) as DraftApplication & {
      scorecard?: 'SME_FAST_200K' | 'IPINTAS';
    };
    const db = getDb();
    const seq = db.nextAppSeq++;
    const ref = `APP-2026-${String(seq).padStart(5, '0')}`;
    const rm = ASSIGNED_RMS[seq % ASSIGNED_RMS.length];
    const scorecard = body.scorecard || scorecardFor(body.financing.amount);

    const tracked: TrackedApplication = {
      ref,
      companyName: body.company.name || `Company ${body.business.brn}`,
      brn: body.business.brn,
      product: body.productId,
      amount: body.financing.amount,
      tenureMonths: body.financing.tenureMonths,
      concept: body.concept,
      scorecard,
      stage: 'PENDING_CONSENT',
      assignedRm: rm,
      applicantMobile: body.business.mobile,
      tasks: [],
      directors: body.directors.map((d, idx) => {
        const applicantId = body.contactDirectorId || body.directors[0]?.id;
        return {
          id: d.id || `dir-${idx + 1}`,
          name: d.name,
          nric: d.nric,
          role: d.role,
          sharePct: d.sharePct,
          isApplicant: d.id === applicantId,
          consentRequired: d.id === applicantId || Number(d.sharePct) >= 25,
          kycStatus: 'PENDING',
          kycToken: `kyc-${ref}-${d.id || idx + 1}`,
        };
      }),
      documents: (body.documents || []).map((doc) => ({
        docId: doc.id,
        fileName: doc.fileName,
        sizeBytes: doc.sizeBytes,
        bank: doc.bank,
        fromMonth: doc.fromMonth,
        toMonth: doc.toMonth,
        taskId: 'initial-submission',
        uploadedAt: doc.uploadedAt,
      })),
      activity: [
        {
          at: new Date().toISOString(),
          text: `Your RM will send a consent link to each business owner, then a link to upload your documents.`,
        },
        {
          at: new Date().toISOString(),
          text: `Application ${ref} submitted and assigned to ${rm.name}.`,
        },
      ],
    };

    db.applications[ref] = tracked;
    persistDb();

    return HttpResponse.json({
      ref,
      stage: 'PENDING_CONSENT' as CrmStage,
      assignedRm: rm,
    });
  }),

  // GET /api/applications/:ref
  http.get('/api/applications/:ref', async ({ params }) => {
    await delay(120);
    const ref = String(params.ref).toUpperCase();
    const db = getDb();
    const app = db.applications[ref];
    if (!app) {
      return errorJson(
        404,
        'APPLICATION_NOT_FOUND',
        `We couldn't find application ${ref}. Please check your reference number.`
      );
    }
    return HttpResponse.json(app);
  }),

  // POST /api/applications/:ref/documents
  http.post('/api/applications/:ref/documents', async ({ params, request }) => {
    await realisticDelay();
    const ref = String(params.ref).toUpperCase();
    const db = getDb();
    const app = db.applications[ref];
    if (!app) {
      return errorJson(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const bank = String(formData.get('bank') || '');
    const fromMonth = String(formData.get('fromMonth') || '');
    const toMonth = String(formData.get('toMonth') || '');
    const taskId = String(formData.get('taskId') || '');
    const markComplete = String(formData.get('markComplete') || 'false') === 'true';

    const docId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const fileName = file?.name || 'document.pdf';

    app.documents.push({
      docId,
      fileName,
      sizeBytes: file?.size || 245000,
      bank: bank || undefined,
      fromMonth: fromMonth || undefined,
      toMonth: toMonth || undefined,
      taskId,
      uploadedAt: new Date().toISOString(),
    });

    if (markComplete) {
      const task = app.tasks.find((t) => t.id === taskId);
      if (task) {
        task.status = 'DONE';
      }
      const label =
        task?.type === 'UPLOAD_BANK_STATEMENTS'
          ? 'bank statements'
          : task?.payload?.documentName || 'supporting document';
      app.activity.unshift({
        at: new Date().toISOString(),
        text: `You uploaded ${label} (${fileName}).`,
      });
    }

    persistDb();
    return HttpResponse.json({ docId });
  }),

  // POST /api/applications/:ref/crm  (stores the CRMNEXT lead sync state on the application)
  http.post('/api/applications/:ref/crm', async ({ params, request }) => {
    await delay(80);
    const ref = String(params.ref).toUpperCase();
    const db = getDb();
    const app = db.applications[ref];
    if (!app) return errorJson(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    app.crm = (await request.json()) as CrmLeadSync;
    persistDb();
    return HttpResponse.json({ ok: true });
  }),

  // POST /api/applications/:ref/consent/:directorId  (director consent through the CRM link)
  http.post('/api/applications/:ref/consent/:directorId', async ({ params, request }) => {
    await realisticDelay();
    const ref = String(params.ref).toUpperCase();
    const db = getDb();
    const app = db.applications[ref];
    if (!app) return errorJson(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    const director = app.directors.find((d) => d.id === String(params.directorId));
    if (!director) return errorJson(404, 'DIRECTOR_NOT_FOUND', 'Director not found on this application.');
    if (!director.consent || director.consent.status === 'PENDING') {
      return errorJson(409, 'LINK_NOT_SENT', 'No consent link has been sent to this director yet.');
    }
    if (consentDone(director)) return HttpResponse.json(app);

    const body = (await request.json()) as { faceMatchScore?: number; referenceId?: string };
    if (body.referenceId && body.referenceId !== director.consent.referenceId) {
      return errorJson(400, 'REFERENCE_MISMATCH', 'The reference ID does not match this consent link.');
    }

    director.consent = {
      ...director.consent,
      status: 'CONSENTED',
      method: 'SMS_LINK',
      consentedAt: new Date().toISOString(),
      faceMatchScore: body.faceMatchScore,
    };
    director.kycStatus = 'VERIFIED';
    app.activity.unshift({
      at: new Date().toISOString(),
      text: `${director.name} verified their identity and gave consent for credit checks.`,
    });

    if (pendingConsents(app).length === 0) {
      app.tasks
        .filter((t) => t.type === 'DIRECTOR_CONSENT' && t.status === 'OPEN')
        .forEach((t) => (t.status = 'DONE'));
      app.activity.unshift({
        at: new Date().toISOString(),
        text: 'All business owners have consented. Your RM will now send you a link to upload documents.',
      });
    }
    persistDb();
    return HttpResponse.json(app);
  }),

  // POST /api/applications/:ref/documents/submit  (customer finishes the document link)
  http.post('/api/applications/:ref/documents/submit', async ({ params, request }) => {
    await realisticDelay();
    const ref = String(params.ref).toUpperCase();
    const db = getDb();
    const app = db.applications[ref];
    if (!app) return errorJson(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    const body = (await request.json()) as {
      taskId?: string;
      einvoice?: TrackedApplication['einvoice'];
    };
    const task = app.tasks.find(
      (t) => t.type === 'DOCUMENT_UPLOAD' && (body.taskId ? t.id === body.taskId : t.status === 'OPEN')
    );
    if (!task) return errorJson(409, 'LINK_NOT_SENT', 'No document request is open for this application.');
    if (task.status === 'OPEN') {
      task.status = 'DONE';
      app.einvoice = body.einvoice;
      app.stage = 'APPLICATION_RECEIVED';
      const count = app.documents.filter((d) => d.taskId === task.id).length;
      app.activity.unshift({
        at: new Date().toISOString(),
        text: `You uploaded ${count} document(s). Your application is now with credit assessment.`,
      });
      persistDb();
    }
    return HttpResponse.json(app);
  }),

  // POST /api/applications/:ref/kyc/:directorId
  http.post('/api/applications/:ref/kyc/:directorId', async ({ params, request }) => {
    await realisticDelay();
    const ref = String(params.ref).toUpperCase();
    const directorId = String(params.directorId);
    const db = getDb();
    const app = db.applications[ref];
    if (!app) {
      return errorJson(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    }

    const body = (await request.json()) as {
      frontImg: string;
      backImg: string;
      selfieImg: string;
      signature: string;
      ocrNric?: string;
    };

    const director = app.directors.find((d) => d.id === directorId);
    if (!director) {
      return errorJson(404, 'DIRECTOR_NOT_FOUND', 'Director not found on this application.');
    }

    const expectedDigits = director.nric.replace(/\D/g, '');
    const ocrDigits = (body.ocrNric || director.nric).replace(/\D/g, '');
    const status = expectedDigits && ocrDigits !== expectedDigits ? 'MISMATCH' : 'VERIFIED';

    director.kycStatus = status;

    if (status === 'VERIFIED') {
      const ekycTask = app.tasks.find((t) => t.type === 'DIRECTOR_EKYC' && t.status === 'OPEN');
      if (ekycTask) {
        const allVerified = app.directors.every((d) => d.kycStatus === 'VERIFIED');
        if (allVerified) {
          ekycTask.status = 'DONE';
        }
      }
      app.activity.unshift({
        at: new Date().toISOString(),
        text: `${director.name} completed digital identity verification.`,
      });
    } else {
      app.activity.unshift({
        at: new Date().toISOString(),
        text: `Identity verification NRIC mismatch flagged for ${director.name}.`,
      });
    }

    persistDb();
    return HttpResponse.json({ status });
  }),

  // POST /api/applications/:ref/aip/accept
  http.post('/api/applications/:ref/aip/accept', async ({ params, request }) => {
    await realisticDelay();
    const ref = String(params.ref).toUpperCase();
    const body = (await request.json()) as { acceptTnc: boolean };
    const db = getDb();
    const app = db.applications[ref];
    if (!app || !app.aip) {
      return errorJson(404, 'OFFER_NOT_FOUND', 'Offer in principle not found.');
    }
    if (!body.acceptTnc) {
      return errorJson(400, 'TNC_REQUIRED', 'Please accept the offer terms and conditions.');
    }

    app.aip.status = 'ACCEPTED';
    const task = app.tasks.find((t) => t.type === 'AIP_OFFER' && t.status === 'OPEN');
    if (task) task.status = 'DONE';
    app.stage = 'RMTL_CONCURRENCE';
    app.activity.unshift({
      at: new Date().toISOString(),
      text: 'You accepted the offer in principle. Moving to final approval.',
    });

    persistDb();
    return HttpResponse.json(app);
  }),

  // POST /api/applications/:ref/aip/decline
  http.post('/api/applications/:ref/aip/decline', async ({ params, request }) => {
    await realisticDelay();
    const ref = String(params.ref).toUpperCase();
    const body = (await request.json()) as { reason: string; comment?: string };
    const db = getDb();
    const app = db.applications[ref];
    if (!app || !app.aip) {
      return errorJson(404, 'OFFER_NOT_FOUND', 'Offer in principle not found.');
    }

    app.aip.status = 'DECLINED';
    app.aip.declineReason = body.comment ? `${body.reason}: ${body.comment}` : body.reason;
    const task = app.tasks.find((t) => t.type === 'AIP_OFFER' && t.status === 'OPEN');
    if (task) task.status = 'DONE';
    app.stage = 'DECLINED';
    app.declineCategory = `Offer declined by applicant (${body.reason})`;
    app.activity.unshift({
      at: new Date().toISOString(),
      text: `You declined the offer in principle (${body.reason}).`,
    });

    persistDb();
    return HttpResponse.json(app);
  }),

  // POST /api/applications/:ref/aip/change
  http.post('/api/applications/:ref/aip/change', async ({ params, request }) => {
    await realisticDelay();
    const ref = String(params.ref).toUpperCase();
    const body = (await request.json()) as { amount: number; tenure: number; comment: string };
    const db = getDb();
    const app = db.applications[ref];
    if (!app || !app.aip) {
      return errorJson(404, 'OFFER_NOT_FOUND', 'Offer in principle not found.');
    }

    app.aip.status = 'CHANGE_REQUESTED';
    app.aip.changeRequest = body;
    const task = app.tasks.find((t) => t.type === 'AIP_OFFER' && t.status === 'OPEN');
    if (task) task.status = 'DONE';
    app.activity.unshift({
      at: new Date().toISOString(),
      text: `You requested a revision to your offer in principle (RM ${body.amount.toLocaleString('en-MY')} over ${body.tenure} months).`,
    });

    persistDb();
    return HttpResponse.json(app);
  }),

  // POST /api/applications/:ref/site-visit/confirm
  http.post('/api/applications/:ref/site-visit/confirm', async ({ params, request }) => {
    await realisticDelay();
    const ref = String(params.ref).toUpperCase();
    const body = (await request.json()) as { slot: string; action?: 'CONFIRM' | 'RESCHEDULE' };
    const db = getDb();
    const app = db.applications[ref];
    if (!app) {
      return errorJson(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    }

    const task = app.tasks.find((t) => t.type === 'SITE_VISIT_SCHEDULE' && t.status === 'OPEN');
    if (task) {
      task.payload.confirmedSlot = body.slot;
      task.payload.action = body.action || 'CONFIRM';
      task.status = 'DONE';
    }
    app.activity.unshift({
      at: new Date().toISOString(),
      text:
        body.action === 'RESCHEDULE'
          ? `You proposed a new site visit slot: ${body.slot}.`
          : `You confirmed the site visit for ${body.slot}.`,
    });

    persistDb();
    return HttpResponse.json(app);
  }),

  // --- Demo panel endpoints (writes into MSW in-memory store so polling detects it) ---
  http.post('/api/demo/applications/:ref/stage', async ({ params, request }) => {
    const ref = String(params.ref).toUpperCase();
    const body = (await request.json()) as { stage: CrmStage; declineCategory?: string };
    const db = getDb();
    const app = db.applications[ref];
    if (!app) return errorJson(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

    app.stage = body.stage;
    if (body.declineCategory) {
      app.declineCategory = body.declineCategory;
    }
    app.activity.unshift({
      at: new Date().toISOString(),
      text:
        body.stage === 'APPROVED'
          ? 'Congratulations! Your financing application has been approved.'
          : body.stage === 'DECLINED'
            ? 'Your application could not be approved at this time.'
            : `Application status updated to ${body.stage.replace(/_/g, ' ').toLowerCase()}.`,
    });
    persistDb();
    return HttpResponse.json(app);
  }),

  http.post('/api/demo/applications/:ref/tasks', async ({ params, request }) => {
    const ref = String(params.ref).toUpperCase();
    const body = (await request.json()) as {
      type: ApplicationTask['type'];
      payload?: Record<string, any>;
    };
    const db = getDb();
    const app = db.applications[ref];
    if (!app) return errorJson(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

    const taskId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const dueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    if (body.type === 'DIRECTOR_CONSENT') {
      const pending = pendingConsents(app);
      if (pending.length === 0) {
        return errorJson(409, 'NOTHING_PENDING', 'Every business owner has already consented.');
      }
      const mobiles: Record<string, string> = body.payload?.mobiles || {};
      pending.forEach((d) => {
        const idx = app.directors.indexOf(d);
        d.consent = {
          directorId: d.id,
          status: 'SMS_SENT',
          mobile: mobiles[d.id] || d.consent?.mobile || (d.isApplicant && app.applicantMobile) || demoMobile(idx),
          referenceId: newReferenceId(),
          sentAt: new Date().toISOString(),
          faceMatchAttempts: 0,
        };
        d.kycStatus = 'LINK_SENT';
      });
      // A resend replaces the open consent request.
      app.tasks = app.tasks.filter((t) => !(t.type === 'DIRECTOR_CONSENT' && t.status === 'OPEN'));
      app.stage = 'PENDING_CONSENT';
      app.activity.unshift({
        at: new Date().toISOString(),
        text: `Your RM sent consent links by SMS to ${pending.length} business owner(s).`,
      });
    } else if (body.type === 'DOCUMENT_UPLOAD') {
      const pending = pendingConsents(app);
      if (pending.length > 0) {
        return errorJson(
          409,
          'CONSENT_PENDING',
          `Waiting for consent from ${pending.map((d) => d.name).join(', ')}. Send the document link after every business owner has consented.`
        );
      }
      if (app.tasks.some((t) => t.type === 'DOCUMENT_UPLOAD' && t.status === 'OPEN')) {
        return errorJson(409, 'ALREADY_SENT', 'A document link is already open for this application.');
      }
      app.stage = 'PENDING_DOCUMENTS';
      app.activity.unshift({
        at: new Date().toISOString(),
        text: 'Your RM sent you a secure link to upload your documents.',
      });
    } else if (body.type === 'DIRECTOR_EKYC') {
      app.directors = app.directors.map((d) => ({
        ...d,
        kycStatus: d.kycStatus === 'VERIFIED' ? 'VERIFIED' : 'LINK_SENT',
      }));
      app.stage = 'PENDING_CONSENT';
      app.activity.unshift({
        at: new Date().toISOString(),
        text: 'Your RM sent digital identity verification (eKYC) links to directors.',
      });
    } else if (body.type === 'UPLOAD_BANK_STATEMENTS') {
      app.stage = 'PENDING_DOCUMENTS';
      app.activity.unshift({
        at: new Date().toISOString(),
        text: 'Your RM requested 6 months of business bank statements.',
      });
    } else if (body.type === 'UPLOAD_SUPPORTING_DOC') {
      app.stage = 'PENDING_DOCUMENTS';
      const docName = body.payload?.documentName || 'FY2025 management accounts';
      app.activity.unshift({
        at: new Date().toISOString(),
        text: `Your RM requested supporting document: ${docName}.`,
      });
    } else if (body.type === 'AIP_OFFER') {
      const amount = Number(body.payload?.amount || app.amount);
      const tenureMonths = Number(body.payload?.tenureMonths || app.tenureMonths);
      const ratePct = Number(body.payload?.ratePct || theme.products[app.product].ratePct);
      const instalment = calcInstalment(amount, ratePct, tenureMonths);
      const validUntil = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

      app.aip = {
        amount,
        tenureMonths,
        ratePct,
        instalment,
        validUntil,
        conditions: [
          'Execution of formal Letter of Offer and facility agreement',
          'Directors joint and several personal guarantee',
          'Updated 6 months business current account statements prior to disbursement',
        ],
        status: 'OFFERED',
      };
      app.stage = 'PENDING_AIP_ACCEPTANCE';
      app.activity.unshift({
        at: new Date().toISOString(),
        text: 'Offer in principle issued. Please review and respond within 14 days.',
      });
    } else if (body.type === 'SITE_VISIT_SCHEDULE') {
      app.stage = 'PENDING_SITE_VISIT';
      app.activity.unshift({
        at: new Date().toISOString(),
        text: `Your RM proposed a business premise site visit on ${body.payload?.proposedDate || '12 Dec 2026'} at ${body.payload?.proposedTime || '10:30 am'}.`,
      });
    }

    app.tasks.unshift({
      id: taskId,
      type: body.type,
      status: 'OPEN',
      dueDate,
      payload: body.payload || {},
    });

    persistDb();
    return HttpResponse.json(app);
  }),

  http.post('/api/demo/applications/:ref/tasks/:taskId/rm-complete', async ({ params }) => {
    const ref = String(params.ref).toUpperCase();
    const taskId = String(params.taskId);
    const db = getDb();
    const app = db.applications[ref];
    if (!app) return errorJson(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

    const task = app.tasks.find((t) => t.id === taskId);
    if (task) {
      task.status = 'DONE_BY_RM';
      if (task.type === 'DIRECTOR_EKYC') {
        app.directors = app.directors.map((d) => ({ ...d, kycStatus: 'VERIFIED' }));
      }
      if (task.type === 'DIRECTOR_CONSENT') {
        // Signed consent forms received at a branch.
        app.directors = app.directors.map((d) =>
          d.consentRequired && !consentDone(d)
            ? {
                ...d,
                kycStatus: 'VERIFIED',
                consent: {
                  ...(d.consent || { directorId: d.id }),
                  status: 'MANUAL',
                  method: 'MANUAL',
                  consentedAt: new Date().toISOString(),
                },
              }
            : d
        );
      }
      app.activity.unshift({
        at: new Date().toISOString(),
        text: `Your RM (${app.assignedRm.name}) completed a task on your behalf.`,
      });
    }
    persistDb();
    return HttpResponse.json(app);
  }),

  http.post('/api/demo/applications/:ref/takeover', async ({ params, request }) => {
    const ref = String(params.ref).toUpperCase();
    const body = (await request.json()) as { takenOverBy?: string };
    const db = getDb();
    const app = db.applications[ref];
    if (!app) return errorJson(404, 'APPLICATION_NOT_FOUND', 'Application not found.');

    app.takenOverBy = body.takenOverBy;
    app.activity.unshift({
      at: new Date().toISOString(),
      text: body.takenOverBy
        ? `Your RM ${body.takenOverBy} is now completing this application with you.`
        : 'RM take-over lock released.',
    });
    persistDb();
    return HttpResponse.json(app);
  }),

  http.post('/api/demo/prescreen-error', async ({ request }) => {
    const body = (await request.json()) as { enabled: boolean };
    const db = getDb();
    db.simulatePrescreenError = body.enabled;
    persistDb();
    return HttpResponse.json({ enabled: db.simulatePrescreenError });
  }),
];
