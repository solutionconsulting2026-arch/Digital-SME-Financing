import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, Building2, Globe, Mail, Phone, ShieldCheck, Sparkles } from 'lucide-react';
import { theme } from '../theme';
import { calcInstalment } from '../lib/finance';
import { formatDisplayDateTime, formatRM, formatRMDecimal } from '../lib/format';
import { api } from '../lib/api';
import { useDraftStore } from '../store/draftStore';
import { useTrackerStore } from '../store/trackerStore';
import { Stepper, type StepItem } from '../components/Stepper';
import { SheetModal } from '../components/SheetModal';
import { IdleTimeoutModal } from '../components/IdleTimeoutModal';
import { ToastContainer } from '../components/Toast';

interface AppShellProps {
  children: React.ReactNode;
  showStepper?: boolean;
  currentStepIndex?: number;
  showSummaryRail?: boolean;
  stickyMobileCta?: React.ReactNode;
  rmContact?: { name: string; phone: string; email: string };
}

export function AppShell({
  children,
  showStepper = false,
  currentStepIndex = 0,
  showSummaryRail = false,
  stickyMobileCta,
  rmContact,
}: AppShellProps) {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const draft = useDraftStore((s) => s.draft);
  const notifications = useTrackerStore((s) => s.notifications);
  const markAllRead = useTrackerStore((s) => s.markAllRead);
  const addToast = useTrackerStore((s) => s.addToast);

  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const isTrackerRoute = location.pathname.startsWith('/track');
  const isApplyStep = location.pathname.startsWith('/apply/');

  const steps: StepItem[] = [
    { id: 'business', label: t('steps.business') },
    { id: 'details', label: t('steps.details') },
    { id: 'need', label: t('steps.need') },
    { id: 'review', label: t('steps.review') },
  ];

  const selectedProduct = theme.products[draft.productId];
  // A facility is shown only after the AI advisor has read the customer's need.
  const hasRecommendation =
    !!draft.financing.aiConfidence && (draft.financing.requirement || '').trim().length >= 8;
  const productTitle = selectedProduct.defaultName;
  const instalment = calcInstalment(
    draft.financing.amount,
    selectedProduct.ratePct,
    draft.financing.tenureMonths
  );
  const rateLabel = t('landing.interestRate');

  const handleLanguageChange = (lng: string) => {
    i18n.changeLanguage(lng);
  };

  const handleIdleTimeout = async () => {
    try {
      await api.saveDraft(draft);
    } catch {
      // draft already persisted in localStorage
    }
    addToast({
      title: 'Session saved',
      message: 'Your draft was saved safely. Resume anytime with your BRN and mobile.',
      tone: 'info',
    });
    navigate('/apply');
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-bg text-ink">
      {/* Subtle RHB corporate accent bar */}
      <div className="h-1 w-full bg-primary flex" aria-hidden="true">
        <div className="h-full w-full bg-primary" />
        <div className="h-full w-16 shrink-0 bg-accent" />
      </div>

      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            to="/apply"
            className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <img
              src={theme.brand.logoSrc}
              alt={theme.brand.logoAlt}
              className="h-7 sm:h-8 w-auto object-contain"
            />
            <span className="hidden xs:inline-block h-5 w-[1px] bg-line" aria-hidden="true" />
            <span className="text-14 sm:text-16 font-semibold text-ink tracking-tight">
              {t('common.portalName')}
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            {!isTrackerRoute && (
              <Link
                to="/track"
                className="hidden sm:inline-flex min-h-[44px] items-center rounded-xl px-3 text-14 font-medium text-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {t('landing.trackCta')}
              </Link>
            )}

            {isTrackerRoute && (
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(true);
                  markAllRead();
                }}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-line bg-surface text-ink hover:bg-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Bell className="h-5 w-5" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
            )}

            <div className="flex items-center gap-1 rounded-xl border border-line bg-surface px-2 min-h-[44px]">
              <Globe className="h-4 w-4 text-muted hidden sm:block" aria-hidden="true" />
              <label htmlFor="lang-select" className="sr-only">
                Language
              </label>
              <select
                id="lang-select"
                value={i18n.language}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="bg-transparent text-14 font-medium text-ink focus:outline-none cursor-pointer py-1 pr-1"
              >
                <option value="en">EN</option>
                <option value="ms">BM</option>
                <option value="zh">中文</option>
              </select>
            </div>
          </div>
        </div>

        {showStepper && (
          <div className="border-t border-line bg-surface/95">
            <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
              <Stepper steps={steps} currentIndex={currentStepIndex} />
            </div>
          </div>
        )}
      </header>

      <main
        className={`flex-1 mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 ${
          stickyMobileCta ? 'pb-28 sm:pb-8' : ''
        }`}
      >
        {showSummaryRail ? (
          <div className="mx-auto max-w-[640px] lg:max-w-none lg:grid lg:grid-cols-12 lg:gap-8 items-start">
            <div className="lg:col-span-7 animate-step-in">{children}</div>

            <aside className="mt-8 lg:mt-0 lg:col-span-5 lg:sticky lg:top-28 space-y-4">
              {/* Summary Rail */}
              <div className="rounded-card border border-line bg-surface p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
                  <h2 className="text-14 font-semibold text-ink">Financing summary</h2>
                </div>

                {hasRecommendation ? (
                  <>
                    <div>
                      <p className="text-12 text-muted">AI-recommended facility</p>
                      <p className="mt-0.5 text-14 font-semibold text-ink">{productTitle}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 rounded-xl bg-bg p-3.5">
                      <div>
                        <p className="text-12 text-muted">Amount</p>
                        <p className="mt-0.5 text-16 font-bold text-ink tabular-nums">
                          {formatRM(draft.financing.amount)}
                        </p>
                      </div>
                      <div>
                        <p className="text-12 text-muted">Tenure</p>
                        <p className="mt-0.5 text-16 font-semibold text-ink tabular-nums">
                          {draft.financing.tenureMonths} months
                        </p>
                      </div>
                      <div className="col-span-2 border-t border-line pt-2.5 flex items-baseline justify-between gap-2">
                        <span className="text-12 text-muted">
                          Est. monthly instalment ({selectedProduct.ratePct}% {rateLabel.toLowerCase()})
                        </span>
                        <span className="text-16 font-bold text-primary tabular-nums">
                          {formatRMDecimal(instalment)}
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div data-testid="summary-no-recommendation" className="flex gap-3 rounded-xl border border-dashed border-primary/30 bg-primary-soft/30 p-3.5">
                    <Sparkles className="h-4 w-4 shrink-0 text-primary mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="text-14 font-semibold text-ink">Facility: recommended at step 3</p>
                      <p className="mt-0.5 text-12 text-muted">
                        Our AI recommends a facility once you tell us what you need, the amount and tenure.
                      </p>
                    </div>
                  </div>
                )}

                {draft.company.name && (
                  <div className="border-t border-line pt-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-12 font-medium text-muted">
                      <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Applicant business</span>
                    </div>
                    <p className="text-14 font-semibold text-ink">{draft.company.name}</p>
                    {draft.business.brn && (
                      <p className="text-12 text-muted tabular-nums">
                        BRN: {draft.business.brn}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-2 border-t border-line pt-3 text-12 text-muted">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                  <span>256-bit encrypted · PDPA 2010 protected</span>
                </div>
              </div>

              {/* Need help box */}
              <div className="rounded-card border border-line bg-surface p-5 space-y-2.5">
                <h2 className="text-14 font-semibold text-ink">{t('common.needHelp')}</h2>
                {rmContact ? (
                  <div className="space-y-2 text-14">
                    <p className="text-muted">
                      Your dedicated Relationship Manager:{' '}
                      <span className="font-semibold text-ink">{rmContact.name}</span>
                    </p>
                    <div className="flex flex-col gap-1.5">
                      <a
                        href={`tel:${rmContact.phone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-2 text-primary hover:underline"
                      >
                        <Phone className="h-4 w-4" aria-hidden="true" />
                        <span>{rmContact.phone}</span>
                      </a>
                      <a
                        href={`mailto:${rmContact.email}`}
                        className="inline-flex items-center gap-2 text-primary hover:underline"
                      >
                        <Mail className="h-4 w-4" aria-hidden="true" />
                        <span>{rmContact.email}</span>
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 text-14 text-muted">
                    <p>Our RHB SME Financing specialists are ready to assist you.</p>
                    <div className="flex flex-col gap-1.5">
                      <a
                        href={`tel:${theme.brand.supportPhone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-2 font-medium text-primary hover:underline"
                      >
                        <Phone className="h-4 w-4" aria-hidden="true" />
                        <span>{theme.brand.supportPhone}</span>
                      </a>
                      <a
                        href={`mailto:${theme.brand.supportEmail}`}
                        className="inline-flex items-center gap-2 font-medium text-primary hover:underline"
                      >
                        <Mail className="h-4 w-4" aria-hidden="true" />
                        <span>{theme.brand.supportEmail}</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </aside>
          </div>
        ) : (
          <div className="animate-step-in">{children}</div>
        )}
      </main>

      {stickyMobileCta && (
        <div className="sm:hidden fixed bottom-0 left-0 right-0 z-20 border-t border-line bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
          {stickyMobileCta}
        </div>
      )}

      <footer className="border-t border-line bg-surface py-5 mt-auto">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-2 px-4 sm:px-6 text-12 text-muted">
          <p>
            © {new Date().getFullYear()} RHB Bank Berhad (196501000373). All rights reserved.
          </p>
          <p>RHB SME Financing Digital</p>
        </div>
      </footer>

      <SheetModal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Notifications"
        description="Updates detected from your Relationship Manager."
      >
        {notifications.length === 0 ? (
          <p className="py-6 text-center text-14 text-muted">No notifications yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {notifications.map((n) => (
              <li key={n.id} className="py-3">
                <p className="text-14 font-medium text-ink">{n.text}</p>
                <p className="mt-0.5 text-12 text-muted">{formatDisplayDateTime(n.at)}</p>
              </li>
            ))}
          </ul>
        )}
      </SheetModal>

      <IdleTimeoutModal enabled={isApplyStep} onTimeout={handleIdleTimeout} />
      <ToastContainer />
    </div>
  );
}
