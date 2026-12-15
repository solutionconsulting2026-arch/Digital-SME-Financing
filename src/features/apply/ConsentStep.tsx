import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  FileSignature,
  MessageSquareText,
  RefreshCw,
  ScanFace,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { CRM_STAGE, consentRequired, syncCrmLead, type CrmDocument } from '../../lib/crm';
import { api } from '../../lib/api';
import { maskNRIC } from '../../lib/format';
import { useDraftStore } from '../../store/draftStore';
import type { Director, DirectorConsent } from '../../types/api';
import { AppShell } from '../../app/AppShell';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Field, inputBaseClass } from '../../components/Field';
import { OtpInput } from '../../components/OtpInput';

/** Consent links expire 5 days after the SMS is sent (SME Online Financing RM guide). */
const CONSENT_WINDOW_MS = 5 * 24 * 60 * 60 * 1000;
const MAX_FACE_MATCH_ATTEMPTS = 2;
const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

const CREDIT_TEXT =
  'I authorise RHB Bank to obtain and verify credit information on me and the company from CTOS, CCRIS (Bank Negara Malaysia) and other credit reporting agencies for this financing application.';
const PDPA_TEXT =
  'I have read the RHB Group Privacy Notice and agree to the processing of my personal data under the Personal Data Protection Act 2010.';

const done = (c?: DirectorConsent) => c?.status === 'CONSENTED' || c?.status === 'MANUAL';

function newReferenceId() {
  let id = String(1 + Math.floor(Math.random() * 9));
  while (id.length < 16) id += Math.floor(Math.random() * 10);
  return id;
}

const groupRef = (ref?: string) => (ref || '').replace(/(\d{4})(?=\d)/g, '$1 ');
const maskMobile = (m?: string) => {
  const d = (m || '').replace(/\D/g, '');
  return d.length > 4 ? `${d.slice(0, 3)}•••${d.slice(-4)}` : m || '';
};
const last4 = (nric: string) => nric.replace(/\D/g, '').slice(-4);
const fmtTime = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString('en-MY', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

/** Simulated liveness + face match of the selfie against the MyKad photo. */
async function runFaceMatch(): Promise<number> {
  await new Promise((r) => setTimeout(r, 1400));
  return 90 + Math.floor(Math.random() * 9);
}

function readFile(file: File): Promise<string | undefined> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(file);
  });
}

function sampleImage(label: string, name: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="100%" height="100%" rx="12" fill="#E6F0FA"/><rect x="12" y="12" width="296" height="176" rx="8" fill="#FFFFFF" stroke="#0057A8" stroke-width="2"/><text x="24" y="48" font-family="sans-serif" font-size="14" font-weight="bold" fill="#0057A8">${label}</text><text x="24" y="88" font-family="sans-serif" font-size="13" fill="#1D1F24">${name}</text></svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

export function ConsentStep() {
  const navigate = useNavigate();
  const draft = useDraftStore((s) => s.draft);
  const setStep = useDraftStore((s) => s.setStep);
  const [saving, setSaving] = useState(false);

  const applicantId = draft.contactDirectorId || draft.directors[0]?.id;
  const required = draft.directors.filter((d) => consentRequired(d, applicantId));
  const consented = required.filter((d) => done(draft.directorConsents?.[d.id]));
  const canContinue = required.length > 0 && consented.length === required.length;
  const waiting = required.length - consented.length;

  // Applicant first, then other owners who must consent, then inactive directors.
  const ordered = [...draft.directors].sort((a, b) => {
    const rank = (d: Director) => (d.id === applicantId ? 0 : consentRequired(d, applicantId) ? 1 : 2);
    return rank(a) - rank(b);
  });

  /** MyKad and selfie images to attach to the CRM lead. */
  const identityDocuments = (): CrmDocument[] => {
    const { draft: d } = useDraftStore.getState();
    return d.directors.flatMap((dir) => {
      const up = d.mykadUploads?.[dir.id];
      const base = dir.name.trim().replace(/[^A-Za-z0-9]+/g, '_') || dir.id;
      const ext = (name?: string) => name?.match(/\.[A-Za-z0-9]+$/)?.[0] || '.jpg';
      const docs: CrmDocument[] = [];
      if (up?.frontDataUrl)
        docs.push({ key: `${dir.id}-front`, fileName: `${base}_MyKad_Front${ext(up.frontFileName)}`, dataUrl: up.frontDataUrl });
      if (up?.backDataUrl)
        docs.push({ key: `${dir.id}-back`, fileName: `${base}_MyKad_Back${ext(up.backFileName)}`, dataUrl: up.backDataUrl });
      if (up?.selfieDataUrl)
        docs.push({ key: `${dir.id}-selfie`, fileName: `${base}_Selfie${ext(up.selfieFileName)}`, dataUrl: up.selfieDataUrl });
      return docs;
    });
  };

  const handleContinue = async () => {
    if (!canContinue) return;
    setSaving(true);
    setStep('documents');
    await Promise.all([
      api.saveDraft(useDraftStore.getState().draft).catch(() => {}),
      syncCrmLead(CRM_STAGE.PENDING_DOCUMENTS, identityDocuments()),
    ]);
    setSaving(false);
    navigate('/apply/documents');
  };

  const continueLabel = canContinue
    ? 'Continue to documents'
    : `Waiting for ${waiting} consent${waiting === 1 ? '' : 's'}`;

  return (
    <AppShell
      showStepper
      currentStepIndex={2}
      showSummaryRail
      stickyMobileCta={
        <Button fullWidth size="lg" loading={saving} disabled={!canContinue} onClick={handleContinue}>
          {continueLabel}
          {canContinue && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
        </Button>
      }
    >
      <div className="space-y-6">
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-22 font-semibold text-ink">Business owner consent</h1>
              <p className="mt-1 text-14 text-muted">
                Every director or shareholder with 25% or more must verify their identity and consent to credit
                checks before you upload documents. Consent links are valid for 5 days.
              </p>
            </div>
            <Badge tone={canContinue ? 'success' : 'warning'}>
              {consented.length} of {required.length} consented
            </Badge>
          </div>
          <div className="h-2 rounded-full bg-bg overflow-hidden" aria-hidden="true">
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${required.length ? (consented.length / required.length) * 100 : 0}%` }}
            />
          </div>
          <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-12 text-muted">
            <li className="flex items-center gap-2 rounded-xl bg-bg p-2.5">
              <UserCheck className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
              You verify with MyKad and selfie
            </li>
            <li className="flex items-center gap-2 rounded-xl bg-bg p-2.5">
              <MessageSquareText className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
              Other owners get an SMS with a reference ID
            </li>
            <li className="flex items-center gap-2 rounded-xl bg-bg p-2.5">
              <ShieldCheck className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
              Each owner consents with OTP and face match
            </li>
          </ol>
        </section>

        {ordered.map((dir) => (
          <DirectorConsentCard key={dir.id} director={dir} applicantId={applicantId} />
        ))}

        <div className="hidden sm:flex items-center justify-between pt-2">
          <Button variant="ghost" onClick={() => navigate('/apply/details')}>
            Back
          </Button>
          <Button size="lg" loading={saving} disabled={!canContinue} onClick={handleContinue}>
            {continueLabel}
            {canContinue && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
          </Button>
        </div>
      </div>
    </AppShell>
  );
}

function DirectorConsentCard({ director, applicantId }: { director: Director; applicantId?: string }) {
  const consent = useDraftStore((s) => s.draft.directorConsents?.[director.id]);
  const isApplicant = director.id === applicantId;
  const needed = consentRequired(director, applicantId);

  const badge = done(consent) ? (
    <Badge tone="success">{consent?.status === 'MANUAL' ? 'Manual consent' : 'Consented'}</Badge>
  ) : !needed ? (
    <Badge tone="neutral">Not required</Badge>
  ) : consent?.status === 'SMS_SENT' ? (
    <Badge tone="primary">SMS sent</Badge>
  ) : (
    <Badge tone="warning">Pending</Badge>
  );

  return (
    <section
      className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-4"
      data-testid={`director-consent-${director.id}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3.5">
        <div className="flex items-start gap-2.5">
          {isApplicant ? (
            <UserCheck className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <Users className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div>
            <h2 className="text-16 font-semibold text-ink">
              {director.name}{' '}
              {isApplicant && <span className="text-12 font-medium text-primary">(You · applicant)</span>}
            </h2>
            <p className="text-12 text-muted tabular-nums">
              {maskNRIC(director.nric)} · {director.role} · {director.sharePct}% shareholding
            </p>
          </div>
        </div>
        {badge}
      </div>

      {done(consent) ? (
        <ConsentedSummary consent={consent!} />
      ) : !needed ? (
        <p className="text-14 text-muted">
          Shareholding is under 25%, so this director is treated as inactive and no consent is needed.
        </p>
      ) : isApplicant ? (
        <ApplicantVerification director={director} consent={consent} />
      ) : (
        <OwnerSmsConsent director={director} consent={consent} />
      )}
    </section>
  );
}

function ConsentedSummary({ consent }: { consent: DirectorConsent }) {
  const how =
    consent.method === 'MANUAL'
      ? 'Signed consent form received at branch'
      : consent.method === 'SMS_LINK'
        ? 'Consented through SMS link with OTP'
        : 'Verified in this application';
  return (
    <div className="flex items-start gap-3 rounded-xl bg-success/10 p-3.5 text-14">
      <CheckCircle2 className="h-5 w-5 text-success shrink-0" aria-hidden="true" />
      <div>
        <p className="font-medium text-ink">{how}</p>
        <p className="text-12 text-muted">
          {fmtTime(consent.consentedAt)}
          {consent.faceMatchScore ? ` · Face match ${consent.faceMatchScore}%` : ''}
          {consent.referenceId ? ` · Ref ${groupRef(consent.referenceId)}` : ''}
        </p>
      </div>
    </div>
  );
}

type SlotKey = 'front' | 'back' | 'selfie';

/** MyKad front, back and selfie, captured with the phone camera. */
function IdentityCapture({ director }: { director: Director }) {
  const upload = useDraftStore((s) => s.draft.mykadUploads?.[director.id]);
  const setDirectorMyKad = useDraftStore((s) => s.setDirectorMyKad);

  const slots: { key: SlotKey; label: string; capture: 'user' | 'environment'; file?: string; url?: string }[] = [
    { key: 'front', label: 'MyKad front', capture: 'environment', file: upload?.frontFileName, url: upload?.frontDataUrl },
    { key: 'back', label: 'MyKad back', capture: 'environment', file: upload?.backFileName, url: upload?.backDataUrl },
    { key: 'selfie', label: 'Selfie (liveness)', capture: 'user', file: upload?.selfieFileName, url: upload?.selfieDataUrl },
  ];

  const set = (key: SlotKey, fileName?: string, dataUrl?: string) => {
    if (key === 'front') setDirectorMyKad(director.id, { frontFileName: fileName, frontDataUrl: dataUrl });
    if (key === 'back') setDirectorMyKad(director.id, { backFileName: fileName, backDataUrl: dataUrl });
    if (key === 'selfie') setDirectorMyKad(director.id, { selfieFileName: fileName, selfieDataUrl: dataUrl });
  };

  const fillSample = () => {
    const slug = director.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    setDirectorMyKad(director.id, {
      frontFileName: `${slug}_mykad_front.jpg`,
      frontDataUrl: sampleImage('MYKAD FRONT', director.name),
      backFileName: `${slug}_mykad_back.jpg`,
      backDataUrl: sampleImage('MYKAD BACK', director.name),
      selfieFileName: `${slug}_selfie.jpg`,
      selfieDataUrl: sampleImage('SELFIE', director.name),
    });
  };

  const complete = slots.every((s) => s.file);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-14 font-medium text-ink">Identity verification</p>
        {DEMO_MODE && !complete && (
          <Button variant="secondary" size="sm" onClick={fillSample}>
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Use sample MyKad &amp; selfie
          </Button>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {slots.map((slot) => (
          <div key={slot.key} className="rounded-xl border border-line bg-bg/40 p-3 space-y-2">
            <span className="text-12 font-medium text-ink block">
              {slot.label} <span className="text-danger">*</span>
            </span>
            {slot.file ? (
              <div className="space-y-2">
                {slot.url && (
                  <img
                    src={slot.url}
                    alt={`${slot.label} for ${director.name}`}
                    className="h-20 w-full rounded-lg object-cover"
                  />
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 min-w-0 text-12 text-ink">
                    <CheckCircle2 className="h-4 w-4 text-success shrink-0" aria-hidden="true" />
                    <span className="truncate">{slot.file}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => set(slot.key)}
                    aria-label={`Remove ${slot.label} for ${director.name}`}
                    className="p-1.5 text-muted hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <label className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-surface px-3 text-12 font-medium text-primary hover:border-primary">
                {slot.key === 'selfie' ? (
                  <ScanFace className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Camera className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{slot.key === 'selfie' ? 'Take selfie' : 'Take photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture={slot.capture}
                  aria-label={`${slot.label} for ${director.name}`}
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) set(slot.key, file.name, await readFile(file));
                  }}
                />
              </label>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function useIdentityComplete(directorId: string) {
  const up = useDraftStore((s) => s.draft.mykadUploads?.[directorId]);
  return !!(up?.frontFileName && up?.backFileName && up?.selfieFileName);
}

/** Face match with at most two attempts; after that the owner must consent manually at a branch. */
function FaceMatchButton({
  director,
  consent,
  ready,
  onPass,
}: {
  director: Director;
  consent?: DirectorConsent;
  ready: boolean;
  onPass: (score: number) => void;
}) {
  const setDirectorConsent = useDraftStore((s) => s.setDirectorConsent);
  const [running, setRunning] = useState(false);
  const attempts = consent?.faceMatchAttempts || 0;

  const run = async () => {
    setRunning(true);
    const score = await runFaceMatch();
    setDirectorConsent(director.id, { faceMatchAttempts: attempts + 1 });
    setRunning(false);
    onPass(score);
  };

  if (attempts >= MAX_FACE_MATCH_ATTEMPTS) {
    return (
      <p className="text-14 text-danger">
        Face match failed twice. Please visit an RHB branch to give consent manually.
      </p>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button loading={running} disabled={!ready} onClick={run} data-testid={`verify-consent-${director.id}`}>
        <ScanFace className="h-4 w-4" aria-hidden="true" />
        {running ? 'Matching face to MyKad…' : 'Verify & give consent'}
      </Button>
      <span className="text-12 text-muted">
        Face match attempt {attempts + 1} of {MAX_FACE_MATCH_ATTEMPTS}
      </span>
    </div>
  );
}

function ConsentTicks({
  values,
  onChange,
  idPrefix,
}: {
  values: { credit: boolean; pdpa: boolean };
  onChange: (v: Partial<{ credit: boolean; pdpa: boolean }>) => void;
  idPrefix: string;
}) {
  const items = [
    ['credit', 'Credit checks (CTOS & CCRIS)', CREDIT_TEXT],
    ['pdpa', 'Privacy notice (PDPA 2010)', PDPA_TEXT],
  ] as const;
  return (
    <div className="space-y-2">
      {items.map(([key, title, text]) => (
        <label
          key={key}
          htmlFor={`${idPrefix}-${key}`}
          className="flex items-start gap-3 rounded-xl border border-line bg-bg/40 p-3 cursor-pointer"
        >
          <input
            id={`${idPrefix}-${key}`}
            type="checkbox"
            checked={values[key]}
            onChange={(e) => onChange({ [key]: e.target.checked })}
            className="mt-1 h-4 w-4 rounded border-line text-primary focus:ring-primary"
          />
          <span>
            <span className="text-14 font-semibold text-ink">
              {title}
              <span className="text-danger ml-1" aria-hidden="true">
                *
              </span>
            </span>
            <span className="block text-12 text-muted mt-0.5">{text}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

function ApplicantVerification({ director, consent }: { director: Director; consent?: DirectorConsent }) {
  const consents = useDraftStore((s) => s.draft.consents);
  const updateConsents = useDraftStore((s) => s.updateConsents);
  const setDirectorConsent = useDraftStore((s) => s.setDirectorConsent);
  const identityDone = useIdentityComplete(director.id);
  const [nric4, setNric4] = useState('');
  const nricOk = nric4 === last4(director.nric);

  return (
    <div className="space-y-4">
      <IdentityCapture director={director} />
      <Field
        id={`nric4-${director.id}`}
        label="Last 4 digits of your MyKad number"
        error={nric4.length === 4 && !nricOk ? 'Does not match the MyKad number on record.' : undefined}
      >
        <input
          id={`nric4-${director.id}`}
          inputMode="numeric"
          maxLength={4}
          value={nric4}
          onChange={(e) => setNric4(e.target.value.replace(/\D/g, '').slice(0, 4))}
          className={`${inputBaseClass} max-w-[10rem] tabular-nums`}
          placeholder={DEMO_MODE ? last4(director.nric) : '••••'}
        />
      </Field>
      <ConsentTicks values={consents} onChange={updateConsents} idPrefix="applicant" />
      <FaceMatchButton
        director={director}
        consent={consent}
        ready={identityDone && nricOk && consents.credit && consents.pdpa}
        onPass={(score) =>
          setDirectorConsent(director.id, {
            status: 'CONSENTED',
            method: 'IN_APP',
            consentedAt: new Date().toISOString(),
            faceMatchScore: score,
          })
        }
      />
    </div>
  );
}

function useCountdown(sentAt?: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  if (!sentAt) return { expired: false, label: '' };
  const left = new Date(sentAt).getTime() + CONSENT_WINDOW_MS - now;
  if (left <= 0) return { expired: true, label: 'Expired, resend SMS' };
  const d = Math.floor(left / 86_400_000);
  const h = Math.floor((left % 86_400_000) / 3_600_000);
  const m = Math.floor((left % 3_600_000) / 60_000);
  return { expired: false, label: d > 0 ? `${d}d ${h}h left` : `${h}h ${m}m left` };
}

function OwnerSmsConsent({ director, consent }: { director: Director; consent?: DirectorConsent }) {
  const setDirectorConsent = useDraftStore((s) => s.setDirectorConsent);
  const [mobile, setMobile] = useState(consent?.mobile || '');
  const [onDevice, setOnDevice] = useState(false);
  const { expired, label } = useCountdown(consent?.sentAt);
  const mobileOk = /^0?1\d{8,9}$/.test(mobile.replace(/\D/g, '').replace(/^60/, ''));

  const send = () => {
    setOnDevice(false);
    setDirectorConsent(director.id, {
      status: 'SMS_SENT',
      mobile,
      referenceId: newReferenceId(),
      sentAt: new Date().toISOString(),
      faceMatchAttempts: 0,
    });
  };

  const markManual = () =>
    setDirectorConsent(director.id, {
      status: 'MANUAL',
      method: 'MANUAL',
      consentedAt: new Date().toISOString(),
    });

  if (consent?.status !== 'SMS_SENT') {
    return (
      <div className="space-y-3">
        <p className="text-14 text-muted">
          We will send this director an SMS with a 16-digit reference ID and a secure link to verify and consent.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <Field id={`mobile-${director.id}`} label="Director's mobile number">
            <input
              id={`mobile-${director.id}`}
              type="tel"
              inputMode="tel"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="012-345 6789"
              className={`${inputBaseClass} min-w-[14rem]`}
            />
          </Field>
          <Button onClick={send} disabled={!mobileOk} data-testid={`send-sms-${director.id}`}>
            <Smartphone className="h-4 w-4" aria-hidden="true" />
            Send consent SMS
          </Button>
        </div>
        <ManualConsentLink onConfirm={markManual} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-bg p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2 text-14">
        <div>
          <span className="text-12 text-muted block">Sent to</span>
          <span className="font-medium tabular-nums">{maskMobile(consent.mobile)}</span>
        </div>
        <div>
          <span className="text-12 text-muted block">Reference ID</span>
          <span className="font-medium tabular-nums" data-testid={`ref-${director.id}`}>
            {groupRef(consent.referenceId)}
          </span>
        </div>
        <div>
          <span className="text-12 text-muted block">Consent window</span>
          <span className={`flex items-center gap-1 font-medium ${expired ? 'text-danger' : 'text-ink'}`}>
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {label}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={send}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Resend SMS
        </Button>
        {!onDevice && !expired && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setOnDevice(true)}
            data-testid={`on-device-${director.id}`}
          >
            <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
            Director is with me: consent on this device
          </Button>
        )}
      </div>
      {onDevice && !expired && <SmsLinkVerification director={director} consent={consent} />}
      <ManualConsentLink onConfirm={markManual} />
    </div>
  );
}

function ManualConsentLink({ onConfirm }: { onConfirm: () => void }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="block text-12 font-medium text-primary hover:underline"
      >
        Director signed a consent form at a branch?
      </button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-bg/40 p-3 text-12 text-muted">
      <FileSignature className="h-4 w-4 text-primary" aria-hidden="true" />
      <span className="flex-1 min-w-[12rem]">
        Your RM keeps the signed form on file, so digital consent is not needed for this director.
      </span>
      <Button size="sm" variant="secondary" onClick={onConfirm}>
        Record manual consent
      </Button>
    </div>
  );
}

/** What the director sees after opening the SMS link: mobile + reference ID + last 4 MyKad, then OTP. */
function SmsLinkVerification({ director, consent }: { director: Director; consent: DirectorConsent }) {
  const setDirectorConsent = useDraftStore((s) => s.setDirectorConsent);
  const identityDone = useIdentityComplete(director.id);
  const [mobile, setMobile] = useState('');
  const [ref, setRef] = useState('');
  const [nric4, setNric4] = useState('');
  const [otpSent, setOtpSent] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ticks, setTicks] = useState({ credit: false, pdpa: false });

  const digits = (v?: string) => (v || '').replace(/\D/g, '').replace(/^60/, '0').replace(/^(?!0)/, '0');
  const requestOtp = () => {
    if (digits(mobile) !== digits(consent.mobile)) return setError('Mobile number does not match the SMS recipient.');
    if (ref.replace(/\D/g, '') !== consent.referenceId) return setError('Reference ID is incorrect.');
    if (nric4 !== last4(director.nric)) return setError('Last 4 digits of MyKad do not match.');
    setError(null);
    setOtpSent(String(100000 + Math.floor(Math.random() * 900000)));
  };

  const otpOk = !!otpSent && otp === otpSent;

  return (
    <div
      className="rounded-xl border border-primary/30 bg-surface p-4 space-y-4"
      data-testid={`sms-verify-${director.id}`}
    >
      <p className="text-14 font-semibold text-ink">Director verification</p>
      {!otpOk ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field id={`v-mobile-${director.id}`} label="Mobile number">
              <input
                id={`v-mobile-${director.id}`}
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className={inputBaseClass}
              />
            </Field>
            <Field id={`v-ref-${director.id}`} label="16-digit reference ID">
              <input
                id={`v-ref-${director.id}`}
                inputMode="numeric"
                value={ref}
                onChange={(e) => setRef(e.target.value)}
                className={`${inputBaseClass} tabular-nums`}
              />
            </Field>
            <Field id={`v-nric-${director.id}`} label="Last 4 digits of MyKad">
              <input
                id={`v-nric-${director.id}`}
                inputMode="numeric"
                maxLength={4}
                value={nric4}
                onChange={(e) => setNric4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className={`${inputBaseClass} tabular-nums`}
              />
            </Field>
          </div>
          {DEMO_MODE && !otpSent && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setMobile(consent.mobile || '');
                setRef(consent.referenceId || '');
                setNric4(last4(director.nric));
              }}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Fill from SMS (demo)
            </Button>
          )}
          {!otpSent ? (
            <Button onClick={requestOtp} disabled={!mobile || !ref || nric4.length !== 4}>
              Request OTP
            </Button>
          ) : (
            <div className="space-y-2">
              <p className="text-12 text-muted">
                Enter the 6-digit OTP sent to {maskMobile(consent.mobile)}.{' '}
                <span className="font-medium text-primary" data-testid={`demo-otp-${director.id}`}>
                  Demo OTP: {otpSent}
                </span>
              </p>
              <OtpInput
                value={otp}
                onChange={setOtp}
                idPrefix={`otp-${director.id}`}
                error={otp.length === 6 && !otpOk ? 'Incorrect OTP.' : undefined}
              />
            </div>
          )}
          {error && (
            <p role="alert" className="text-12 font-medium text-danger">
              {error}
            </p>
          )}
        </>
      ) : (
        <>
          <p className="flex items-center gap-2 text-12 text-success">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> OTP verified
          </p>
          <IdentityCapture director={director} />
          <ConsentTicks
            values={ticks}
            onChange={(v) => setTicks((t) => ({ ...t, ...v }))}
            idPrefix={`dir-${director.id}`}
          />
          <FaceMatchButton
            director={director}
            consent={consent}
            ready={identityDone && ticks.credit && ticks.pdpa}
            onPass={(score) =>
              setDirectorConsent(director.id, {
                status: 'CONSENTED',
                method: 'SMS_LINK',
                consentedAt: new Date().toISOString(),
                faceMatchScore: score,
              })
            }
          />
        </>
      )}
    </div>
  );
}
