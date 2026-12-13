import { CRM_STAGE, syncCrmLead } from '../../lib/crm';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Info,
  Mail,
  Phone,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { api, ApiClientError } from '../../lib/api';
import { formatMYPhone } from '../../lib/format';
import { extractBRNYear, isValidBRN, isValidMYMobile } from '../../lib/validation';
import { useDraftStore } from '../../store/draftStore';
import type { PrescreenResponse } from '../../types/api';
import { AppShell } from '../../app/AppShell';
import { Button } from '../../components/Button';
import { Field, inputBaseClass } from '../../components/Field';
import { OtpInput } from '../../components/OtpInput';

const businessSchema = z
  .object({
    brn: z
      .string()
      .min(1, 'Please enter your 12-digit Business Registration No.')
      .refine((v) => isValidBRN(v), {
        message: 'Enter a valid 12-digit SSM BRN (YYYYEENNNNNN, year 1950–current, entity 01–06).',
      }),
    incorporationDate: z
      .string()
      .min(1, 'Please choose your date of incorporation.')
      .refine((v) => {
        const dt = new Date(v);
        const today = new Date();
        today.setHours(23, 59, 59, 999);
        return !Number.isNaN(dt.getTime()) && dt <= today;
      }, 'Incorporation date cannot be in the future.'),
    mobile: z
      .string()
      .min(1, 'Please enter your mobile number.')
      .refine((v) => isValidMYMobile(v), {
        message: 'Enter a valid Malaysian mobile number starting with 1 (e.g. +60 12-345 6789).',
      }),
    email: z.string().min(1, 'Please enter your email address.').email('Enter a valid email address.'),
  })
  .refine(
    (data) => {
      const brnYear = extractBRNYear(data.brn);
      if (!brnYear || !data.incorporationDate) return true;
      const incYear = Number(data.incorporationDate.slice(0, 4));
      return brnYear === incYear;
    },
    {
      message: "Date doesn't match your BRN year",
      path: ['incorporationDate'],
    }
  );

type BusinessFormValues = z.infer<typeof businessSchema>;

const PRESCREEN_STAGES = [
  'Verifying with SSM',
  'Fetching CTOS profile',
  'Checking existing relationship',
];

export function BusinessStep() {
  const navigate = useNavigate();
  const draft = useDraftStore((s) => s.draft);
  const updateBusiness = useDraftStore((s) => s.updateBusiness);
  const setAuthToken = useDraftStore((s) => s.setAuthToken);
  const applyPrescreen = useDraftStore((s) => s.applyPrescreen);
  const setStep = useDraftStore((s) => s.setStep);
  const demoBannerDismissed = useDraftStore((s) => s.demoBannerDismissed);
  const dismissDemoBanner = useDraftStore((s) => s.dismissDemoBanner);

  const [otpSent, setOtpSent] = useState(false);
  const [otpRequestId, setOtpRequestId] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpLocked, setOtpLocked] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);

  const [prescreening, setPrescreening] = useState(false);
  const [prescreenStageIdx, setPrescreenStageIdx] = useState(0);
  const [prescreenFailures, setPrescreenFailures] = useState(0);
  const [prescreenError, setPrescreenError] = useState<string | null>(null);
  const [ongoingStop, setOngoingStop] = useState<PrescreenResponse | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    setFocus,
    formState: { errors },
  } = useForm<BusinessFormValues>({
    resolver: zodResolver(businessSchema),
    defaultValues: {
      brn: draft.business.brn,
      incorporationDate: draft.business.incorporationDate,
      mobile: draft.business.mobile || '+60 ',
      email: draft.business.email,
    },
  });

  const watchedBrn = watch('brn');
  const watchedIncDate = watch('incorporationDate');
  const watchedMobile = watch('mobile');

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = window.setInterval(() => {
      setResendTimer((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [resendTimer]);

  useEffect(() => {
    if (!prescreening) return;
    const t = window.setInterval(() => {
      setPrescreenStageIdx((idx) => (idx + 1) % PRESCREEN_STAGES.length);
    }, 650);
    return () => window.clearInterval(t);
  }, [prescreening]);

  const onFormError = (formErrors: typeof errors) => {
    const firstKey = Object.keys(formErrors)[0] as keyof BusinessFormValues | undefined;
    if (firstKey) {
      setFocus(firstKey);
      setLiveAnnouncement(formErrors[firstKey]?.message || 'Please check the highlighted fields.');
    }
  };

  const handleSendOtp = async (values: BusinessFormValues) => {
    setOtpError(null);
    setPrescreenError(null);
    setOngoingStop(null);
    updateBusiness({
      brn: values.brn,
      incorporationDate: values.incorporationDate,
      mobile: values.mobile,
      email: values.email,
      otpVerified: false,
    });

    setSendingOtp(true);
    try {
      const res = await api.sendOtp(values.mobile);
      setOtpRequestId(res.requestId);
      setOtpSent(true);
      setOtpCode('');
      setOtpLocked(false);
      setResendTimer(60);
      setLiveAnnouncement('A 6-digit verification code has been sent to your mobile.');
    } catch (err) {
      setOtpError(err instanceof ApiClientError ? err.message : 'Unable to send OTP.');
    } finally {
      setSendingOtp(false);
    }
  };

  const runPrescreen = async (brn: string, incorporationDate: string) => {
    setPrescreening(true);
    setPrescreenStageIdx(0);
    setPrescreenError(null);

    try {
      const prescreen = await api.prescreen(brn, incorporationDate);
      if (prescreen.ongoingApplication) {
        setOngoingStop(prescreen);
        setPrescreening(false);
        return;
      }

      applyPrescreen(prescreen);
      setStep('details');

      const updatedDraft = useDraftStore.getState().draft;
      await Promise.all([
        api.saveDraft(updatedDraft).catch(() => {}),
        syncCrmLead(CRM_STAGE.NEW_LEAD),
      ]);

      setPrescreening(false);
      navigate('/apply/details');
    } catch (err) {
      setPrescreening(false);
      setPrescreenFailures((n) => n + 1);
      setPrescreenError(
        err instanceof ApiClientError
          ? err.message
          : 'We could not reach SSM/CTOS right now. Please try again.'
      );
    }
  };

  const handleVerifyAndContinue = async () => {
    if (otpCode.length !== 6) {
      setOtpError('Please enter all 6 digits of your verification code.');
      return;
    }

    setOtpError(null);
    setSendingOtp(true);
    try {
      const verified = await api.verifyOtp(otpRequestId, otpCode);
      setAuthToken(verified.token);
      updateBusiness({ otpVerified: true });
      setSendingOtp(false);
      await runPrescreen(watchedBrn, watchedIncDate);
    } catch (err) {
      setSendingOtp(false);
      if (err instanceof ApiClientError) {
        if (err.code === 'OTP_LOCKED') {
          setOtpLocked(true);
        }
        setOtpError(err.message);
      } else {
        setOtpError('Verification failed. Please try again.');
      }
    }
  };

  const handleSaveAndLater = async () => {
    await api.saveDraft(useDraftStore.getState().draft).catch(() => {});
    navigate('/apply');
  };

  // Pre-screen progress screen (no bare spinner)
  if (prescreening) {
    return (
      <AppShell showStepper currentStepIndex={0} showSummaryRail>
        <div
          className="rounded-card border border-line bg-surface p-6 sm:p-8 space-y-6"
          aria-live="polite"
        >
          <div className="space-y-2">
            <span className="inline-flex rounded-full bg-primary-soft px-3 py-1 text-12 font-medium text-primary">
              Instant verification
            </span>
            <h1 className="text-22 font-semibold text-ink">
              Retrieving your company profile
            </h1>
            <p className="text-14 text-muted">
              This saves you typing. We are securely pre-filling your SSM and CTOS details.
            </p>
          </div>

          <ul className="space-y-3">
            {PRESCREEN_STAGES.map((label, idx) => {
              const isDone = idx < prescreenStageIdx;
              const isCurrent = idx === prescreenStageIdx;
              return (
                <li
                  key={label}
                  className={`flex items-center gap-3 rounded-xl border p-3.5 transition-colors ${
                    isCurrent
                      ? 'border-primary bg-primary-soft/40 text-ink'
                      : isDone
                        ? 'border-success/30 bg-success-soft/50 text-ink'
                        : 'border-line bg-bg text-muted'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="h-5 w-5 text-success shrink-0" aria-hidden="true" />
                  ) : (
                    <RefreshCw
                      className={`h-5 w-5 shrink-0 ${
                        isCurrent ? 'text-primary animate-spin' : 'text-muted'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span className="text-14 font-medium">{label}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </AppShell>
    );
  }

  // Ongoing application stop screen
  if (ongoingStop) {
    return (
      <AppShell showStepper currentStepIndex={0} showSummaryRail>
        <div className="rounded-card border border-line bg-surface p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning-soft text-warning">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-22 font-semibold text-ink">
                You already have an application in progress
              </h1>
              <p className="mt-1 text-14 text-muted">
                To avoid duplicate submissions, please continue with your active application or speak with your Relationship Manager.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-bg p-4 space-y-2.5 text-14">
            <div className="flex justify-between gap-2">
              <span className="text-muted">Reference number</span>
              <span className="font-semibold text-ink tabular-nums">{ongoingStop.ongoingRef}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted">Current status</span>
              <span className="font-semibold text-primary">
                {ongoingStop.ongoingStatus || 'In progress'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted">Relationship Manager</span>
              <span className="font-semibold text-ink">{ongoingStop.ongoingRm}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button onClick={() => navigate(`/track/${ongoingStop.ongoingRef}`)}>
              Track it
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <a
              href={`tel:${(ongoingStop.ongoingRmPhone || '+60392068118').replace(/\s+/g, '')}`}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 text-16 font-medium text-ink hover:bg-bg"
            >
              <Phone className="h-4 w-4 text-primary" aria-hidden="true" />
              Contact my RM
            </a>
          </div>
          {ongoingStop.ongoingRmEmail && (
            <p className="text-12 text-muted flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              Or email {ongoingStop.ongoingRm} at{' '}
              <a
                href={`mailto:${ongoingStop.ongoingRmEmail}`}
                className="text-primary hover:underline"
              >
                {ongoingStop.ongoingRmEmail}
              </a>
            </p>
          )}
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      showStepper
      currentStepIndex={0}
      showSummaryRail
      stickyMobileCta={
        otpSent ? (
          <Button
            fullWidth
            size="lg"
            loading={sendingOtp}
            disabled={otpLocked || otpCode.length !== 6}
            onClick={handleVerifyAndContinue}
          >
            Verify &amp; continue
          </Button>
        ) : (
          <Button
            fullWidth
            size="lg"
            loading={sendingOtp}
            onClick={handleSubmit(handleSendOtp, onFormError)}
          >
            Send OTP
          </Button>
        )
      }
    >
      <div className="space-y-5">
        <div className="sr-only" aria-live="polite">
          {liveAnnouncement}
        </div>

        <div className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-6">
          <div>
            <h1 className="text-22 font-semibold text-ink">Business verification</h1>
            <p className="mt-1 text-14 text-muted">
              Enter your SSM registration number so we can pre-fill your company and director details.
            </p>
          </div>

          <form
            id="business-verify-form"
            onSubmit={handleSubmit(handleSendOtp, onFormError)}
            noValidate
            className="space-y-5"
          >
            <Field
              id="brn"
              label="Business Registration No. (BRN)"
              hint="New 12-digit SSM format: YYYYEENNNNNN (e.g. 201901031904)"
              error={errors.brn?.message}
              required
            >
              <input
                id="brn"
                type="text"
                inputMode="numeric"
                maxLength={12}
                aria-invalid={!!errors.brn}
                aria-describedby={errors.brn ? 'brn-error' : 'brn-hint'}
                placeholder="201901031904"
                className={`${inputBaseClass} tabular-nums ${
                  errors.brn ? 'border-danger focus:border-danger' : ''
                }`}
                {...register('brn', {
                  onChange: (e) => {
                    const cleaned = e.target.value.replace(/\D/g, '').slice(0, 12);
                    setValue('brn', cleaned, { shouldValidate: !!errors.brn });
                  },
                })}
              />
            </Field>

            <Field
              id="incorporationDate"
              label="Date of incorporation"
              hint="Must match the year in your 12-digit BRN"
              error={errors.incorporationDate?.message}
              required
            >
              <input
                id="incorporationDate"
                type="date"
                max={new Date().toISOString().slice(0, 10)}
                aria-invalid={!!errors.incorporationDate}
                aria-describedby={
                  errors.incorporationDate ? 'incorporationDate-error' : 'incorporationDate-hint'
                }
                className={`${inputBaseClass} ${
                  errors.incorporationDate ? 'border-danger focus:border-danger' : ''
                }`}
                {...register('incorporationDate')}
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                id="mobile"
                label="Applicant mobile number"
                hint="Malaysian mobile starting with 1 (e.g. +60 12-345 6789)"
                error={errors.mobile?.message}
                required
              >
                <input
                  id="mobile"
                  type="tel"
                  inputMode="tel"
                  aria-invalid={!!errors.mobile}
                  aria-describedby={errors.mobile ? 'mobile-error' : 'mobile-hint'}
                  placeholder="+60 12-345 6789"
                  className={`${inputBaseClass} tabular-nums ${
                    errors.mobile ? 'border-danger focus:border-danger' : ''
                  }`}
                  {...register('mobile', {
                    onChange: (e) => {
                      const formatted = formatMYPhone(e.target.value);
                      setValue('mobile', formatted, { shouldValidate: !!errors.mobile });
                    },
                  })}
                />
              </Field>

              <Field
                id="email"
                label="Applicant email"
                hint="We'll send your application reference here"
                error={errors.email?.message}
                required
              >
                <input
                  id="email"
                  type="email"
                  inputMode="email"
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? 'email-error' : 'email-hint'}
                  placeholder="director@company.com.my"
                  className={`${inputBaseClass} ${
                    errors.email ? 'border-danger focus:border-danger' : ''
                  }`}
                  {...register('email')}
                />
              </Field>
            </div>

            {!otpSent && (
              <div className="hidden sm:flex items-center justify-between pt-2">
                <Button variant="ghost" onClick={() => navigate('/apply')}>
                  Back
                </Button>
                <Button type="submit" loading={sendingOtp}>
                  Send OTP
                </Button>
              </div>
            )}
          </form>

          {/* OTP Verification Section */}
          {otpSent && (
            <div className="border-t border-line pt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-16 font-semibold text-ink">Enter 6-digit OTP</h2>
                  <p className="text-14 text-muted">
                    Sent to <span className="font-medium text-ink tabular-nums">{watchedMobile}</span>
                  </p>
                </div>

                {import.meta.env.VITE_DEMO_MODE === 'true' && !demoBannerDismissed && (
                  <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary-soft px-3 py-1 text-12 font-medium text-primary">
                    <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Demo mode: OTP is 123456</span>
                    <button
                      type="button"
                      onClick={dismissDemoBanner}
                      aria-label="Dismiss demo OTP hint"
                      className="rounded-full p-0.5 hover:bg-primary/10"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              <OtpInput
                value={otpCode}
                onChange={setOtpCode}
                disabled={otpLocked || sendingOtp}
                error={otpError || undefined}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 text-14">
                <button
                  type="button"
                  disabled={resendTimer > 0 || otpLocked || sendingOtp}
                  onClick={() => handleSubmit(handleSendOtp, onFormError)()}
                  className="min-h-[44px] text-primary font-medium disabled:text-muted disabled:no-underline hover:underline"
                >
                  {resendTimer > 0
                    ? `Resend code in ${resendTimer}s`
                    : 'Resend code'}
                </button>

                <div className="hidden sm:flex items-center gap-2">
                  <Button variant="ghost" onClick={() => navigate('/apply')}>
                    Back
                  </Button>
                  <Button
                    loading={sendingOtp}
                    disabled={otpLocked || otpCode.length !== 6}
                    onClick={handleVerifyAndContinue}
                  >
                    Verify &amp; continue
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Prescreen error / retry card */}
        {prescreenError && (
          <div
            role="alert"
            className="rounded-card border border-danger/30 bg-danger-soft p-5 space-y-3"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-danger shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-16 font-semibold text-danger">
                  Could not verify business details
                </h2>
                <p className="mt-1 text-14 text-ink">{prescreenError}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="primary"
                onClick={() => runPrescreen(watchedBrn, watchedIncDate)}
              >
                Try again
              </Button>
              {prescreenFailures >= 3 && (
                <Button variant="outline" onClick={handleSaveAndLater}>
                  Save and continue later
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
