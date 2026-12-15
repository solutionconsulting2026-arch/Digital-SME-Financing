import { useState } from 'react';
import { FileUp, Send, SlidersHorizontal } from 'lucide-react';
import { api, ApiClientError } from '../../lib/api';
import { useTrackerStore } from '../../store/trackerStore';
import type { CrmStage } from '../../types/api';
import { Button } from '../../components/Button';
import { Field, inputBaseClass } from '../../components/Field';
import { SheetModal } from '../../components/SheetModal';

export function DemoPanel() {
  const isDemoMode = import.meta.env.VITE_DEMO_MODE === 'true';
  const application = useTrackerStore((s) => s.application);

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const [selectedStage, setSelectedStage] = useState<CrmStage>('APPLICATION_RECEIVED');
  const [offerAmount, setOfferAmount] = useState('450000');
  const [offerTenure, setOfferTenure] = useState('60');
  const [offerRate, setOfferRate] = useState('5.5');
  const [supportingDocName, setSupportingDocName] = useState('FY2025 management accounts');
  const [prescreenFailMode, setPrescreenFailMode] = useState(false);

  if (!isDemoMode) return null;

  const runAction = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(true);
    setStatusNote(null);
    try {
      await fn();
      setStatusNote(`${label} — queued in CRM mock (tracker poll picks up within 5s).`);
    } catch (err) {
      setStatusNote(err instanceof ApiClientError ? err.message : `${label} failed.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open Demo CRM Control Panel"
        className="fixed bottom-20 sm:bottom-5 left-4 z-40 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-primary/30 bg-surface px-4 text-14 font-semibold text-primary shadow-sm hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
        <span>Demo</span>
      </button>

      <SheetModal
        open={open}
        onClose={() => setOpen(false)}
        title="Demo CRM control panel"
        description="Simulate Relationship Manager and Credit Decision Engine actions in MSW."
        maxWidthClass="sm:max-w-xl"
      >
        <div className="space-y-5">
          {statusNote && (
            <div className="rounded-xl border border-primary/25 bg-primary-soft px-3.5 py-2.5 text-12 font-medium text-primary">
              {statusNote}
            </div>
          )}

          {!application ? (
            <div className="space-y-4">
              <p className="text-14 text-muted">
                Submit an application or open the tracker (e.g.{' '}
                <code className="text-ink font-semibold">APP-2026-01781</code>) to simulate RM tasks and offers.
              </p>

              <div className="rounded-xl border border-line p-4 space-y-2">
                <p className="text-14 font-semibold text-ink">Step 1 Bureau Simulation</p>
                <label className="flex items-center gap-2.5 text-14 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prescreenFailMode}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setPrescreenFailMode(next);
                      api.demoTogglePrescreenError(next);
                    }}
                    className="h-4 w-4 rounded border-line text-primary"
                  />
                  <span>Simulate SSM/CTOS API outage on pre-screen</span>
                </label>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="rounded-xl bg-bg p-3 text-12 text-muted flex items-center justify-between">
                <span>
                  Target: <strong className="text-ink">{application.ref}</strong> ({application.companyName})
                </span>
                <span className="font-medium text-primary">{application.stage}</span>
              </div>

              {/* 0. Links sent from the CRM after submission */}
              {(() => {
                const owners = application.directors.filter((d) => d.consentRequired);
                const consented = owners.filter(
                  (d) => d.consent?.status === 'CONSENTED' || d.consent?.status === 'MANUAL'
                ).length;
                const allConsented = owners.length > 0 && consented === owners.length;
                const docLinkSent = application.tasks.some((t) => t.type === 'DOCUMENT_UPLOAD');
                return (
                  <div className="space-y-3 border-b border-line pb-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-14 font-semibold text-ink">CRM links</p>
                      <span className="text-12 text-muted">
                        {consented} of {owners.length} owners consented
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <Button
                        size="sm"
                        disabled={busy || allConsented}
                        data-testid="crm-send-consent"
                        onClick={() =>
                          runAction('Consent links sent by SMS', () =>
                            api.demoAddTask(application.ref, 'DIRECTOR_CONSENT')
                          )
                        }
                      >
                        <Send className="h-4 w-4" aria-hidden="true" />
                        1. Send consent links
                      </Button>
                      <Button
                        size="sm"
                        variant={allConsented ? 'primary' : 'outline'}
                        disabled={busy || !allConsented || docLinkSent}
                        data-testid="crm-send-documents"
                        onClick={() =>
                          runAction('Document link sent', () => api.demoAddTask(application.ref, 'DOCUMENT_UPLOAD'))
                        }
                      >
                        <FileUp className="h-4 w-4" aria-hidden="true" />
                        2. Send document link
                      </Button>
                    </div>
                    {!allConsented && (
                      <p className="text-12 text-muted">The document link unlocks once every business owner has consented.</p>
                    )}
                  </div>
                );
              })()}

              {/* 1. Advance Stage */}
              <div className="space-y-2 border-b border-line pb-4">
                <p className="text-14 font-semibold text-ink">1. Advance CRM stage</p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    aria-label="CRM stage"
                    value={selectedStage}
                    onChange={(e) => setSelectedStage(e.target.value as CrmStage)}
                    className={inputBaseClass}
                  >
                    <option value="LEAD_RECEIVED">LEAD_RECEIVED</option>
                    <option value="PENDING_CONSENT">PENDING_CONSENT</option>
                    <option value="PENDING_DOCUMENTS">PENDING_DOCUMENTS</option>
                    <option value="APPLICATION_RECEIVED">APPLICATION_RECEIVED</option>
                    <option value="PENDING_AIP_ACCEPTANCE">PENDING_AIP_ACCEPTANCE</option>
                    <option value="PENDING_SITE_VISIT">PENDING_SITE_VISIT</option>
                    <option value="RMTL_CONCURRENCE">RMTL_CONCURRENCE</option>
                    <option value="PENDING_CREDIT_ASSESSMENT">PENDING_CREDIT_ASSESSMENT</option>
                    <option value="APPROVED">APPROVED</option>
                    <option value="DECLINED">DECLINED</option>
                  </select>
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      runAction(`Stage set to ${selectedStage}`, () =>
                        api.demoSetStage(application.ref, selectedStage)
                      )
                    }
                  >
                    Set stage
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      runAction('Application approved', () =>
                        api.demoSetStage(application.ref, 'APPROVED')
                      )
                    }
                  >
                    Approve now
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      runAction('Application declined', () =>
                        api.demoSetStage(
                          application.ref,
                          'DECLINED',
                          'Debt service coverage below minimum threshold'
                        )
                      )
                    }
                  >
                    Decline now
                  </Button>
                </div>
              </div>

              {/* 2. Send RM Tasks */}
              <div className="space-y-3 border-b border-line pb-4">
                <p className="text-14 font-semibold text-ink">2. Send RM task to customer</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      runAction('Added Director eKYC task', () =>
                        api.demoAddTask(application.ref, 'DIRECTOR_EKYC')
                      )
                    }
                  >
                    + eKYC link
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      runAction('Added Bank Statements task', () =>
                        api.demoAddTask(application.ref, 'UPLOAD_BANK_STATEMENTS', {
                          requiredMonths: 6,
                        })
                      )
                    }
                  >
                    + Bank statements
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      runAction('Added Site Visit slot', () =>
                        api.demoAddTask(application.ref, 'SITE_VISIT_SCHEDULE', {
                          proposedDate: '2026-12-14',
                          proposedTime: '11:00 am',
                        })
                      )
                    }
                  >
                    + Site visit slot
                  </Button>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    aria-label="Supporting document name"
                    value={supportingDocName}
                    onChange={(e) => setSupportingDocName(e.target.value)}
                    className={inputBaseClass}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      runAction(`Requested ${supportingDocName}`, () =>
                        api.demoAddTask(application.ref, 'UPLOAD_SUPPORTING_DOC', {
                          documentName: supportingDocName,
                        })
                      )
                    }
                  >
                    + Supporting doc
                  </Button>
                </div>
              </div>

              {/* 3. Issue Offer in Principle */}
              <div className="space-y-3 border-b border-line pb-4">
                <p className="text-14 font-semibold text-ink">3. Issue offer in principle (AIP)</p>
                <div className="grid grid-cols-3 gap-2">
                  <Field id="demo-aip-amt" label="Amount (RM)">
                    <input
                      id="demo-aip-amt"
                      type="number"
                      value={offerAmount}
                      onChange={(e) => setOfferAmount(e.target.value)}
                      className={inputBaseClass}
                    />
                  </Field>
                  <Field id="demo-aip-ten" label="Tenure (mo)">
                    <input
                      id="demo-aip-ten"
                      type="number"
                      value={offerTenure}
                      onChange={(e) => setOfferTenure(e.target.value)}
                      className={inputBaseClass}
                    />
                  </Field>
                  <Field id="demo-aip-rate" label="Rate (% p.a.)">
                    <input
                      id="demo-aip-rate"
                      type="number"
                      step="0.1"
                      value={offerRate}
                      onChange={(e) => setOfferRate(e.target.value)}
                      className={inputBaseClass}
                    />
                  </Field>
                </div>
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    runAction('Issued Offer in Principle', () =>
                      api.demoAddTask(application.ref, 'AIP_OFFER', {
                        amount: Number(offerAmount),
                        tenureMonths: Number(offerTenure),
                        ratePct: Number(offerRate),
                      })
                    )
                  }
                >
                  Send offer in principle
                </Button>
              </div>

              {/* 4. RM Complete Task & Take-over */}
              <div className="space-y-3">
                <p className="text-14 font-semibold text-ink">4. RM controls</p>
                <div className="flex flex-wrap gap-2">
                  {application.tasks
                    .filter((tk) => tk.status === 'OPEN')
                    .map((tk) => (
                      <Button
                        key={tk.id}
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          runAction(`Marked ${tk.type} done by RM`, () =>
                            api.demoCompleteTaskByRm(application.ref, tk.id)
                          )
                        }
                      >
                        Done by RM: {tk.type}
                      </Button>
                    ))}
                  <Button
                    variant={application.takenOverBy ? 'secondary' : 'outline'}
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        application.takenOverBy ? 'Released RM take-over' : 'Set RM take-over lock',
                        () =>
                          api.demoSetTakeover(
                            application.ref,
                            application.takenOverBy ? undefined : application.assignedRm.name
                          )
                      )
                    }
                  >
                    {application.takenOverBy ? 'Release RM take-over' : 'Set RM take-over lock'}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </SheetModal>
    </>
  );
}
