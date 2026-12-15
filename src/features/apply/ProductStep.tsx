import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Clock, FileUp, Fingerprint, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { useDraftStore } from '../../store/draftStore';
import { AppShell } from '../../app/AppShell';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { ResumeModal } from './ResumeModal';

export function ProductStep() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const setStep = useDraftStore((s) => s.setStep);

  const [resumeOpen, setResumeOpen] = useState(false);


  const handleStart = () => {
    setStep('business');
    navigate('/apply/business');
  };

  return (
    <AppShell
      stickyMobileCta={
        <Button fullWidth size="lg" onClick={handleStart}>
          {t('landing.startCta')}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      }
    >
      <div className="mx-auto max-w-4xl space-y-8">
        {/* Hero */}
        <section className="rounded-card border border-line bg-surface p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="primary">RHB SME Digital</Badge>
            <span className="inline-flex items-center gap-1.5 text-12 font-medium text-muted">
              <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Takes about 5 minutes
            </span>
          </div>

          <h1 className="mt-4 text-28 sm:text-[32px] font-bold text-ink leading-tight">
            {t('landing.heroTitle')}
          </h1>
          <p className="mt-2 max-w-2xl text-16 text-muted">
            {t('landing.heroSubtitle')}
          </p>

          {/* 4 numbered steps */}
          <ol className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { num: '1', title: 'Verify your business', desc: 'BRN and OTP, SSM and CTOS check' },
              { num: '2', title: 'Company & owners', desc: 'Confirm pre-filled directors and shares' },
              { num: '3', title: 'Your need', desc: 'AI ranks the facilities, you pick one' },
              { num: '4', title: 'Submit to your RM', desc: 'Reference number in minutes' },
            ].map((item) => (
              <li
                key={item.num}
                className="flex items-start gap-3 rounded-xl border border-line bg-bg/70 p-3.5"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-14 font-semibold text-white">
                  {item.num}
                </span>
                <div>
                  <p className="text-14 font-semibold text-ink">{item.title}</p>
                  <p className="mt-0.5 text-12 text-muted">{item.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* AI advisor instead of a product picker */}
        <section aria-labelledby="ai-heading" className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="md:col-span-3 rounded-card border border-primary/25 bg-gradient-to-br from-primary-soft/60 to-surface p-5 sm:p-6">
            <span className="inline-flex items-center gap-1.5 text-12 font-semibold uppercase tracking-wide text-primary">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              AI product advisor
            </span>
            <h2 id="ai-heading" className="mt-2 text-22 font-semibold text-ink">
              Not sure which product? AI ranks them for you
            </h2>
            <p className="mt-1.5 text-14 text-muted">
              Tell us what the money is for, in your own words. Our AI reads it with your SSM and CTOS
              profile and ranks the facilities that fit, best match first: term loan, revolving working capital
              line or BNM-funded financing for automation and green investment. You choose one.
            </p>
            <div className="mt-4 rounded-xl border border-line bg-surface p-3.5 text-14">
              <p className="text-12 text-muted">You write</p>
              <p className="mt-0.5 text-ink">“Install a CNC machine and solar panels at our factory”</p>
              <p className="mt-2.5 text-12 text-muted">Best match</p>
              <p className="mt-0.5 font-semibold text-ink">
                Term Loan – BNM Fund <span className="font-normal text-primary">· from 4.0% p.a.</span>
              </p>
            </div>
          </div>
          <div className="md:col-span-2 rounded-card border border-line bg-surface p-5 sm:p-6">
            <h2 className="text-16 font-semibold text-ink">After you submit</h2>
            <ol className="mt-3 space-y-3 text-14">
              {[
                { icon: Send, title: 'Your RM receives it in CRM', desc: 'With your CTOS result and AI recommendation' },
                { icon: Fingerprint, title: 'Owner consent link', desc: 'OTP, MyKad and selfie with AI liveness check' },
                { icon: FileUp, title: 'Document upload link', desc: 'AI checks each document as you upload' },
              ].map(({ icon: Icon, title, desc }) => (
                <li key={title} className="flex gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-medium text-ink">{title}</p>
                    <p className="text-12 text-muted">{desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Actions */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-line pt-6">
          <div className="flex flex-wrap items-center gap-4 text-14">
            <button
              type="button"
              onClick={() => setResumeOpen(true)}
              className="min-h-[44px] inline-flex items-center font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
            >
              {t('landing.resumeCta')}
            </button>
            <span className="text-line" aria-hidden="true">
              |
            </span>
            <Link
              to="/track"
              className="min-h-[44px] inline-flex items-center font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
            >
              {t('landing.trackCta')}
            </Link>
          </div>

          <div className="hidden sm:block">
            <Button size="lg" onClick={handleStart}>
              {t('landing.startCta')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </section>

        <div className="flex items-center gap-2 text-12 text-muted">
          <ShieldCheck className="h-4 w-4 text-success shrink-0" aria-hidden="true" />
          <span>
            Eligibility: Malaysian-registered SME (Sdn Bhd, sole proprietor or partnership) with at least 6 months in operation.
          </span>
        </div>
      </div>

      <ResumeModal open={resumeOpen} onClose={() => setResumeOpen(false)} />
    </AppShell>
  );
}
