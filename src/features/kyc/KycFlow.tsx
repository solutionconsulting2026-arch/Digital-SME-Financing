import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CreditCard,
  Eye,
  RotateCcw,
  ShieldCheck,
  User,
} from 'lucide-react';
import { api, ApiClientError } from '../../lib/api';
import type { TrackedApplication } from '../../types/api';
import { AppShell } from '../../app/AppShell';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';

type KycStage =
  | 'INTRO'
  | 'FRONT'
  | 'BACK'
  | 'SELFIE'
  | 'REVIEW'
  | 'SIGNATURE'
  | 'DONE';

export function KycFlow() {
  const { ref = '', directorId = '' } = useParams<{ ref: string; directorId: string }>();
  const navigate = useNavigate();

  const [app, setApp] = useState<TrackedApplication | null>(null);
  const [loadingApp, setLoadingApp] = useState(true);
  const [stage, setStage] = useState<KycStage>('INTRO');
  const [consentChecked, setConsentChecked] = useState(false);

  const [frontImg, setFrontImg] = useState<string | null>(null);
  const [backImg, setBackImg] = useState<string | null>(null);
  const [selfieImg, setSelfieImg] = useState<string | null>(null);
  const [blinkConfirmed, setBlinkConfirmed] = useState(false);
  const [simulateMismatch, setSimulateMismatch] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const [hasSignature, setHasSignature] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [kycError, setKycError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getApplication(ref)
      .then((data) => {
        if (active) setApp(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingApp(false);
      });
    return () => {
      active = false;
    };
  }, [ref]);

  const director = app?.directors.find((d) => d.id === directorId);

  const readFileAsDataUrl = (file: File, setter: (val: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setter(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const useSampleCapture = (label: string, setter: (val: string) => void) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300"><rect width="100%" height="100%" fill="#E6F0FA"/><rect x="20" y="20" width="440" height="260" rx="14" fill="#FFFFFF" stroke="#0057A8" stroke-width="3"/><text x="40" y="70" font-family="sans-serif" font-size="22" font-weight="bold" fill="#0057A8">RHB eKYC Sample</text><text x="40" y="120" font-family="sans-serif" font-size="18" fill="#1D1F24">${label}</text><text x="40" y="160" font-family="sans-serif" font-size="14" fill="#626873">${director?.name || 'Director'} · ${director?.nric || ''}</text></svg>`;
    setter(`data:image/svg+xml;base64,${btoa(svg)}`);
  };

  // Signature canvas pointer handlers
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1D1F24';
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    setHasSignature(true);
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  };

  const handleSubmitKyc = async () => {
    if (!canvasRef.current || !hasSignature) return;
    setSubmitting(true);
    setKycError(null);
    try {
      const signature = canvasRef.current.toDataURL('image/png');
      const ocrNric = simulateMismatch ? '999999-10-9999' : director?.nric;
      const res = await api.submitKyc(ref, directorId, {
        frontImg: frontImg || '',
        backImg: backImg || '',
        selfieImg: selfieImg || '',
        signature,
        ocrNric,
      });

      if (res.status === 'MISMATCH') {
        setKycError(
          'The NRIC extracted from your MyKad does not match the NRIC recorded on this financing application.'
        );
        setStage('REVIEW');
        return;
      }

      setStage('DONE');
    } catch (err) {
      setKycError(
        err instanceof ApiClientError ? err.message : 'Unable to complete verification.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingApp) {
    return (
      <AppShell>
        <div className="mx-auto max-w-lg rounded-card border border-line bg-surface p-8 text-center">
          <p className="text-16 font-medium text-ink">Loading verification session...</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-xl space-y-5">
        <div className="flex items-center justify-between gap-2">
          <Badge tone="primary">Director eKYC · {ref}</Badge>
          {director && <span className="text-14 font-medium text-ink">{director.name}</span>}
        </div>

        {/* 1. Intro */}
        {stage === 'INTRO' && (
          <section className="rounded-card border border-line bg-surface p-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-22 font-semibold text-ink">Verify your identity</h1>
                <p className="mt-1 text-14 text-muted">
                  Complete a quick 2-minute MyKad and selfie check for {app?.companyName || 'your application'}.
                </p>
              </div>
            </div>

            <ul className="space-y-2.5 rounded-xl bg-bg p-4 text-14 text-ink">
              <li className="flex items-center gap-2.5">
                <CreditCard className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                <span>Photo of the front and back of your MyKad</span>
              </li>
              <li className="flex items-center gap-2.5">
                <User className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                <span>A quick live selfie with blink confirmation</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                <span>Review your details and sign digitally</span>
              </li>
            </ul>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-line text-primary focus:ring-primary"
              />
              <span className="text-14 text-ink">
                I consent to RHB Bank processing my MyKad image and facial biometric data for identity verification under PDPA 2010.
              </span>
            </label>

            <Button fullWidth size="lg" disabled={!consentChecked} onClick={() => setStage('FRONT')}>
              Begin verification
            </Button>
          </section>
        )}

        {/* 2. MyKad Front */}
        {stage === 'FRONT' && (
          <CaptureStepCard
            title="Capture MyKad front"
            subtitle="Place the front of your MyKad inside the frame on a flat, well-lit surface."
            captureMode="environment"
            preview={frontImg}
            onCapture={(file) => readFileAsDataUrl(file, setFrontImg)}
            onRetake={() => setFrontImg(null)}
            onDemoSample={() => useSampleCapture('MyKad Front', setFrontImg)}
            onNext={() => setStage('BACK')}
            onBack={() => setStage('INTRO')}
          />
        )}

        {/* 3. MyKad Back */}
        {stage === 'BACK' && (
          <CaptureStepCard
            title="Capture MyKad back"
            subtitle="Flip your MyKad over and capture the back clearly."
            captureMode="environment"
            preview={backImg}
            onCapture={(file) => readFileAsDataUrl(file, setBackImg)}
            onRetake={() => setBackImg(null)}
            onDemoSample={() => useSampleCapture('MyKad Back', setBackImg)}
            onNext={() => setStage('SELFIE')}
            onBack={() => setStage('FRONT')}
          />
        )}

        {/* 4. Selfie with Liveness */}
        {stage === 'SELFIE' && (
          <section className="rounded-card border border-line bg-surface p-6 space-y-5">
            <div>
              <h1 className="text-22 font-semibold text-ink">Selfie &amp; liveness check</h1>
              <p className="mt-1 text-14 text-muted">
                Look directly into the camera and blink once before capturing your selfie.
              </p>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-primary/25 bg-primary-soft/50 p-3.5 text-14 text-primary font-medium">
              <Eye className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Liveness instruction: Please blink once clearly</span>
              <label className="ml-auto flex items-center gap-1.5 text-12 text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={blinkConfirmed}
                  onChange={(e) => setBlinkConfirmed(e.target.checked)}
                  className="h-4 w-4 rounded text-primary"
                />
                <span>Blinked</span>
              </label>
            </div>

            {selfieImg ? (
              <div className="space-y-3">
                <img
                  src={selfieImg}
                  alt="Selfie preview"
                  className="max-w-full max-h-72 mx-auto rounded-xl border border-line object-contain"
                />
                <div className="flex justify-center">
                  <Button variant="outline" size="sm" onClick={() => setSelfieImg(null)}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Retake selfie
                  </Button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border-2 border-dashed border-primary/40 bg-bg p-6 text-center space-y-4">
                <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-full border-2 border-primary/50 bg-surface text-primary">
                  <User className="h-12 w-12" aria-hidden="true" />
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-primary px-5 text-14 font-medium text-white hover:bg-primary-hover">
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>Take selfie</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="user"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          readFileAsDataUrl(f, setSelfieImg);
                          setBlinkConfirmed(true);
                        }
                      }}
                    />
                  </label>
                  {import.meta.env.VITE_DEMO_MODE === 'true' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        useSampleCapture('Director Selfie', setSelfieImg);
                        setBlinkConfirmed(true);
                      }}
                    >
                      Use demo selfie
                    </Button>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-between gap-2 pt-2">
              <Button variant="ghost" onClick={() => setStage('BACK')}>
                Back
              </Button>
              <Button
                disabled={!selfieImg || !blinkConfirmed}
                onClick={() => setStage('REVIEW')}
              >
                Continue
              </Button>
            </div>
          </section>
        )}

        {/* 5. Review extracted OCR data */}
        {stage === 'REVIEW' && (
          <section className="rounded-card border border-line bg-surface p-6 space-y-5">
            <div>
              <h1 className="text-22 font-semibold text-ink">Confirm your MyKad details</h1>
              <p className="mt-1 text-14 text-muted">
                Please verify the details extracted from your MyKad match your application.
              </p>
            </div>

            {kycError && (
              <div
                role="alert"
                className="rounded-xl border border-danger/30 bg-danger-soft p-4 space-y-3"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="h-5 w-5 text-danger shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-14 font-semibold text-danger">NRIC mismatch detected</p>
                    <p className="mt-0.5 text-14 text-ink">{kycError}</p>
                  </div>
                </div>
                <a
                  href={`mailto:${app?.assignedRm.email || 'sme.care@rhbgroup.com'}?subject=eKYC%20Help%20${ref}`}
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-line bg-surface px-4 text-14 font-medium text-primary hover:bg-bg"
                >
                  Ask RM for help
                </a>
              </div>
            )}

            <dl className="rounded-xl bg-bg p-4 space-y-3 text-14">
              <div>
                <dt className="text-12 text-muted">Full name</dt>
                <dd className="font-semibold text-ink">{director?.name || 'Director'}</dd>
              </div>
              <div>
                <dt className="text-12 text-muted">NRIC number</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  {simulateMismatch ? '999999-10-9999' : director?.nric || '850312-10-5482'}
                </dd>
              </div>
              <div>
                <dt className="text-12 text-muted">Registered address (MyKad)</dt>
                <dd className="font-medium text-ink">
                  No. 45, Jalan SS 21/37, Damansara Utama, 47400 Petaling Jaya, Selangor
                </dd>
              </div>
            </dl>

            {import.meta.env.VITE_DEMO_MODE === 'true' && (
              <label className="flex items-center gap-2 text-12 text-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={simulateMismatch}
                  onChange={(e) => {
                    setSimulateMismatch(e.target.checked);
                    setKycError(null);
                  }}
                  className="h-4 w-4 rounded text-primary"
                />
                <span>Demo option: simulate NRIC mismatch</span>
              </label>
            )}

            <div className="flex justify-between gap-2">
              <Button variant="ghost" onClick={() => setStage('SELFIE')}>
                Back
              </Button>
              <Button onClick={() => setStage('SIGNATURE')}>Details match, continue</Button>
            </div>
          </section>
        )}

        {/* 6. Digital Signature */}
        {stage === 'SIGNATURE' && (
          <section className="rounded-card border border-line bg-surface p-6 space-y-5">
            <div>
              <h1 className="text-22 font-semibold text-ink">Digital consent signature</h1>
              <p className="mt-1 text-14 text-muted">
                Sign inside the box below using your finger or mouse to complete verification.
              </p>
            </div>

            <div className="space-y-2">
              <canvas
                ref={canvasRef}
                width={520}
                height={180}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                aria-label="Digital signature pad"
                className="w-full h-44 rounded-xl border border-line bg-bg touch-none cursor-crosshair"
              />
              <div className="flex justify-between items-center text-12 text-muted">
                <span>Sign above</span>
                <Button variant="ghost" size="sm" onClick={clearSignature}>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </Button>
              </div>
            </div>

            <div className="flex justify-between gap-2">
              <Button variant="ghost" onClick={() => setStage('REVIEW')}>
                Back
              </Button>
              <Button
                loading={submitting}
                disabled={!hasSignature}
                onClick={handleSubmitKyc}
              >
                Submit verification
              </Button>
            </div>
          </section>
        )}

        {/* 7. Done */}
        {stage === 'DONE' && (
          <section className="rounded-card border border-line bg-surface p-6 sm:p-8 text-center space-y-4 animate-celebrate">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <h1 className="text-22 font-bold text-ink">Identity verified</h1>
            <p className="text-14 text-muted max-w-md mx-auto">
              Thank you, {director?.name}. Your verification has been recorded and your application tracker will update automatically.
            </p>
            <div className="pt-2">
              <Button onClick={() => navigate(`/track/${ref}`)}>
                Return to tracker
              </Button>
            </div>
          </section>
        )}

        <div className="text-center">
          <Link to={`/track/${ref}`} className="text-12 text-muted hover:text-primary hover:underline">
            Back to application {ref}
          </Link>
        </div>
      </div>
    </AppShell>
  );
}

interface CaptureStepCardProps {
  title: string;
  subtitle: string;
  captureMode: 'environment' | 'user';
  preview: string | null;
  onCapture: (file: File) => void;
  onRetake: () => void;
  onDemoSample: () => void;
  onNext: () => void;
  onBack: () => void;
}

function CaptureStepCard({
  title,
  subtitle,
  captureMode,
  preview,
  onCapture,
  onRetake,
  onDemoSample,
  onNext,
  onBack,
}: CaptureStepCardProps) {
  return (
    <section className="rounded-card border border-line bg-surface p-6 space-y-5">
      <div>
        <h1 className="text-22 font-semibold text-ink">{title}</h1>
        <p className="mt-1 text-14 text-muted">{subtitle}</p>
      </div>

      {preview ? (
        <div className="space-y-3">
          <img
            src={preview}
            alt={`${title} preview`}
            className="max-w-full max-h-64 mx-auto rounded-xl border border-line object-contain"
          />
          <div className="flex justify-center">
            <Button variant="outline" size="sm" onClick={onRetake}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Retake photo
            </Button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border-2 border-dashed border-primary/40 bg-bg p-6 text-center space-y-4">
          {/* Framing overlay */}
          <div className="mx-auto max-w-xs aspect-[1.6/1] rounded-xl border-2 border-primary/60 bg-surface flex flex-col items-center justify-center p-4">
            <CreditCard className="h-10 w-10 text-primary/70" aria-hidden="true" />
            <span className="mt-2 text-12 font-medium text-muted">
              Align MyKad within this frame
            </span>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-primary px-5 text-14 font-medium text-white hover:bg-primary-hover">
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>Capture / upload photo</span>
              <input
                type="file"
                accept="image/*"
                capture={captureMode}
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onCapture(f);
                }}
              />
            </label>
            {import.meta.env.VITE_DEMO_MODE === 'true' && (
              <Button variant="outline" size="sm" onClick={onDemoSample}>
                Use demo photo
              </Button>
            )}
          </div>
        </div>
      )}

      <div className="flex justify-between gap-2 pt-2">
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button disabled={!preview} onClick={onNext}>
          Continue
        </Button>
      </div>
    </section>
  );
}
