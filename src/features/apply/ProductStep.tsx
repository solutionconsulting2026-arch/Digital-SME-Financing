import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Check, Clock, ShieldCheck } from 'lucide-react';
import { theme, type ProductId } from '../../theme';
import { formatRM } from '../../lib/format';
import { useDraftStore } from '../../store/draftStore';
import { AppShell } from '../../app/AppShell';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { SheetModal } from '../../components/SheetModal';
import { ResumeModal } from './ResumeModal';

const PRODUCT_ORDER: ProductId[] = ['TL_ONLINE', 'WC_LINE', 'TL_BNM'];

export function ProductStep() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const draft = useDraftStore((s) => s.draft);
  const setProductAndConcept = useDraftStore((s) => s.setProductAndConcept);
  const setStep = useDraftStore((s) => s.setStep);

  const [compareOpen, setCompareOpen] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);

  const selectedProduct = draft.productId;
  const rateTerm = t('landing.interestRate');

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
              { num: '1', title: 'Verify your business', desc: 'BRN, SSM & CTOS auto pre-fill' },
              { num: '2', title: 'Confirm details & amount', desc: 'Review directors and pick tenure' },
              { num: '3', title: 'Upload documents', desc: 'Bank statements & SSM profile' },
              { num: '4', title: 'MyKad, consent & submit', desc: 'Upload MyKad and get RM ref' },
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

        {/* Product Selection */}
        <section aria-labelledby="product-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="product-heading" className="text-22 font-semibold text-ink">
              Choose a financing facility
            </h2>
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="min-h-[44px] inline-flex items-center text-14 font-medium text-primary underline underline-offset-4 hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
            >
              {t('landing.compareProducts')}
            </button>
          </div>

          <div
            role="radiogroup"
            aria-label="SME financing products"
            className="grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            {PRODUCT_ORDER.map((id) => {
              const prod = theme.products[id];
              const isSelected = selectedProduct === id;
              const name = prod.defaultName;

              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setProductAndConcept(id, 'CONVENTIONAL')}
                  className={`group text-left rounded-card border p-5 transition-colors flex flex-col justify-between gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                    isSelected
                      ? 'border-primary bg-primary-soft/35 ring-1 ring-primary'
                      : 'border-line bg-surface hover:border-primary/50'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={isSelected ? 'primary' : 'neutral'}>{prod.badge}</Badge>
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                          isSelected
                            ? 'border-primary bg-primary text-white'
                            : 'border-line bg-surface'
                        }`}
                        aria-hidden="true"
                      >
                        {isSelected && <Check className="h-3.5 w-3.5" />}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-16 font-semibold text-ink">{name}</h3>
                      <p className="mt-1.5 text-14 text-muted">{prod.summary}</p>
                    </div>
                  </div>

                  <div className="border-t border-line pt-3 space-y-1 text-14">
                    <div className="flex items-center justify-between">
                      <span className="text-muted">Financing</span>
                      <span className="font-semibold text-ink tabular-nums">
                        {formatRM(prod.minAmount)} – RM 1M
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted">{rateTerm}</span>
                      <span className="font-semibold text-primary tabular-nums">
                        From {prod.ratePct}% p.a.
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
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

      {/* Product Comparison Modal / Bottom Sheet */}
      <SheetModal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        title="Compare SME financing products"
        description="Pick the facility that best fits your business needs."
        maxWidthClass="sm:max-w-2xl"
      >
        <div className="space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-14 border-collapse">
              <thead>
                <tr className="border-b border-line text-12 text-muted">
                  <th className="py-2.5 pr-3 font-medium">Feature</th>
                  <th className="py-2.5 px-3 font-semibold text-ink">SME Online Financing</th>
                  <th className="py-2.5 px-3 font-semibold text-ink">Working Capital Line</th>
                  <th className="py-2.5 pl-3 font-semibold text-ink">BNM Fund</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                <tr>
                  <td className="py-3 pr-3 text-muted">Best for</td>
                  <td className="py-3 px-3">Working capital &amp; expansion</td>
                  <td className="py-3 px-3">Revolving cashflow buffer</td>
                  <td className="py-3 pl-3">Automation &amp; digitalisation</td>
                </tr>
                <tr>
                  <td className="py-3 pr-3 text-muted">Facility amount</td>
                  <td className="py-3 px-3 tabular-nums">RM 50,000 – RM 1,000,000</td>
                  <td className="py-3 px-3 tabular-nums">RM 50,000 – RM 1,000,000</td>
                  <td className="py-3 pl-3 tabular-nums">RM 50,000 – RM 1,000,000</td>
                </tr>
                <tr>
                  <td className="py-3 pr-3 text-muted">Indicative {rateTerm.toLowerCase()}</td>
                  <td className="py-3 px-3 font-medium text-primary tabular-nums">From 5.5% p.a.</td>
                  <td className="py-3 px-3 font-medium text-primary tabular-nums">From 5.75% p.a.</td>
                  <td className="py-3 pl-3 font-medium text-primary tabular-nums">From 4.0% p.a.</td>
                </tr>
                <tr>
                  <td className="py-3 pr-3 text-muted">Tenure</td>
                  <td className="py-3 px-3">12 – 84 months</td>
                  <td className="py-3 px-3">Revolving (annual review)</td>
                  <td className="py-3 pl-3">12 – 84 months</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="flex justify-end pt-2">
            <Button onClick={() => setCompareOpen(false)}>Got it</Button>
          </div>
        </div>
      </SheetModal>

      <ResumeModal open={resumeOpen} onClose={() => setResumeOpen(false)} />
    </AppShell>
  );
}
