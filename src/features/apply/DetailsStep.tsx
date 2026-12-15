import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { theme } from '../../theme';
import { api } from '../../lib/api';
import { calcInstalment } from '../../lib/finance';
import { formatDisplayDate, formatRM, formatRMDecimal, maskNRIC } from '../../lib/format';
import { isValidNRIC, normalizeNRIC } from '../../lib/validation';
import { useDraftStore } from '../../store/draftStore';
import { AppShell } from '../../app/AppShell';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Field, inputBaseClass } from '../../components/Field';
import { MoneySlider } from '../../components/MoneySlider';
import { SheetModal } from '../../components/SheetModal';
import { AiProductAdvisor } from './AiProductAdvisor';

const PURPOSES = [
  'Working capital',
  'Purchase of equipment',
  'Business expansion',
  'Refinancing',
  'Other',
];

export function DetailsStep() {
  const navigate = useNavigate();
  const draft = useDraftStore((s) => s.draft);
  const updateCompany = useDraftStore((s) => s.updateCompany);
  const addDirector = useDraftStore((s) => s.addDirector);
  const updateDirector = useDraftStore((s) => s.updateDirector);
  const removeDirector = useDraftStore((s) => s.removeDirector);
  const setContactDirectorId = useDraftStore((s) => s.setContactDirectorId);
  const setDetailsConfirmed = useDraftStore((s) => s.setDetailsConfirmed);
  const updateFinancing = useDraftStore((s) => s.updateFinancing);
  const setStep = useDraftStore((s) => s.setStep);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newDirName, setNewDirName] = useState('');
  const [newDirNric, setNewDirNric] = useState('');
  const [newDirRole, setNewDirRole] = useState('Director');
  const [newDirShare, setNewDirShare] = useState('0');
  const [newDirDirect, setNewDirDirect] = useState(true);
  const [newDirError, setNewDirError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isEtb = draft.prescreen?.customerType === 'ETB';
  const ssmUnavailable = !!draft.prescreen?.ssmUnavailable;
  const ctosNoRecord = !!draft.prescreen?.ctosNoRecord;

  const totalSharePct = draft.directors.reduce(
    (sum, d) => sum + (Number.isFinite(Number(d.sharePct)) ? Number(d.sharePct) : 0),
    0
  );
  const isShareValid = Math.abs(totalSharePct - 100) < 0.01 && draft.directors.length > 0;
  const isCompanyValid =
    draft.company.name.trim().length > 0 &&
    draft.company.registeredAddress.trim().length > 0 &&
    (draft.company.sameAsRegistered || draft.company.operatingAddress.trim().length > 0);
  const isPurposeValid =
    draft.financing.purpose !== 'Other' || (draft.financing.purposeOther || '').trim().length > 0;

  const isRequirementValid = (draft.financing.requirement || '').trim().length >= 8;

  const canContinue =
    isShareValid && isCompanyValid && isPurposeValid && isRequirementValid && !!draft.detailsConfirmed;

  const product = theme.products[draft.productId];
  const rateTerm = draft.concept === 'ISLAMIC' ? 'profit rate' : 'interest rate';
  const instalment = calcInstalment(
    draft.financing.amount,
    product.ratePct,
    draft.financing.tenureMonths
  );

  const handleAddDirector = (e: React.FormEvent) => {
    e.preventDefault();
    setNewDirError(null);
    if (!newDirName.trim()) {
      setNewDirError('Please enter the director or shareholder full name.');
      return;
    }
    if (!isValidNRIC(newDirNric)) {
      setNewDirError('Enter a valid Malaysian NRIC (YYMMDD-PB-###G).');
      return;
    }
    const shareNum = Number(newDirShare);
    if (Number.isNaN(shareNum) || shareNum < 0 || shareNum > 100) {
      setNewDirError('Shareholding must be between 0% and 100%.');
      return;
    }

    addDirector({
      id: `dir-${Date.now()}`,
      name: newDirName.trim(),
      nric: normalizeNRIC(newDirNric),
      role: newDirRole.trim() || 'Director',
      sharePct: shareNum,
      direct: newDirDirect,
      source: 'MANUAL',
    });

    setNewDirName('');
    setNewDirNric('');
    setNewDirRole('Director');
    setNewDirShare('0');
    setNewDirDirect(true);
    setAddModalOpen(false);
  };

  const handleContinue = async () => {
    if (!canContinue) return;
    setSaving(true);
    setStep('review');
    await api.saveDraft(useDraftStore.getState().draft).catch(() => {});
    setSaving(false);
    navigate('/apply/review');
  };

  const companySourceBadge = (
    <Badge tone={ssmUnavailable ? 'warning' : 'primary'}>
      {ssmUnavailable ? 'MANUAL' : 'SSM'}
    </Badge>
  );

  return (
    <AppShell
      showStepper
      currentStepIndex={1}
      showSummaryRail
      stickyMobileCta={
        <Button
          fullWidth
          size="lg"
          loading={saving}
          disabled={!canContinue}
          onClick={handleContinue}
        >
          Continue
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      }
    >
      <div className="space-y-6">
        {/* ETB Welcome Back Banner */}
        {isEtb && (
          <div className="flex items-start gap-3 rounded-card border border-success/30 bg-success-soft p-4">
            <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-14 font-semibold text-ink">
                Welcome back. We&apos;ve used your existing records.
              </p>
              <p className="text-12 text-muted mt-0.5">
                As an existing RHB SME customer, your company profile has been pre-populated.
              </p>
            </div>
          </div>
        )}

        {/* SSM / CTOS fallback banners */}
        {ssmUnavailable && (
          <div className="flex items-start gap-3 rounded-card border border-warning/30 bg-warning-soft p-4">
            <AlertCircle className="h-5 w-5 text-warning shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-14 font-semibold text-ink">
                SSM registry is temporarily unavailable
              </p>
              <p className="text-12 text-muted mt-0.5">
                Please enter your company details manually below so we can continue your application.
              </p>
            </div>
          </div>
        )}

        {ctosNoRecord && (
          <div className="flex items-start gap-3 rounded-card border border-warning/30 bg-warning-soft p-4">
            <AlertCircle className="h-5 w-5 text-warning shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-14 font-semibold text-ink">
                No CTOS director record found
              </p>
              <p className="text-12 text-muted mt-0.5">
                Please add your directors and shareholders below and ensure total shareholding equals 100%.
              </p>
            </div>
          </div>
        )}

        {/* Company Profile Card */}
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-3.5">
            <div className="flex items-center gap-2.5">
              <Building2 className="h-5 w-5 text-primary" aria-hidden="true" />
              <h1 className="text-22 font-semibold text-ink">Company details</h1>
            </div>
            {companySourceBadge}
          </div>

          {ssmUnavailable ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field id="comp-name" label="Company name" required className="sm:col-span-2">
                <input
                  id="comp-name"
                  type="text"
                  value={draft.company.name}
                  onChange={(e) => updateCompany({ name: e.target.value })}
                  placeholder="e.g. Syarikat Maju Jaya Sdn Bhd"
                  className={inputBaseClass}
                />
              </Field>
              <Field id="comp-entity" label="Entity type" required>
                <select
                  id="comp-entity"
                  value={draft.company.entityType}
                  onChange={(e) => updateCompany({ entityType: e.target.value })}
                  className={inputBaseClass}
                >
                  <option value="Private Limited (Sdn Bhd)">Private Limited (Sdn Bhd)</option>
                  <option value="Sole Proprietorship">Sole Proprietorship</option>
                  <option value="Partnership">Partnership</option>
                </select>
              </Field>
              <Field id="comp-msic" label="Nature of business (MSIC)" required>
                <input
                  id="comp-msic"
                  type="text"
                  value={draft.company.msic.description}
                  onChange={(e) =>
                    updateCompany({
                      msic: { code: draft.company.msic.code || '46909', description: e.target.value },
                    })
                  }
                  placeholder="e.g. Wholesale of food products"
                  className={inputBaseClass}
                />
              </Field>
              <Field id="comp-reg-addr" label="Registered address" required className="sm:col-span-2">
                <textarea
                  id="comp-reg-addr"
                  rows={2}
                  value={draft.company.registeredAddress}
                  onChange={(e) =>
                    updateCompany({
                      registeredAddress: e.target.value,
                      ...(draft.company.sameAsRegistered
                        ? { operatingAddress: e.target.value }
                        : {}),
                    })
                  }
                  className={inputBaseClass}
                />
              </Field>
              <Field id="comp-capital" label="Paid-up capital (RM)">
                <input
                  id="comp-capital"
                  type="number"
                  inputMode="numeric"
                  value={draft.company.paidUpCapital || ''}
                  onChange={(e) => updateCompany({ paidUpCapital: Number(e.target.value) || 0 })}
                  className={`${inputBaseClass} tabular-nums`}
                />
              </Field>
            </div>
          ) : (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-14">
              <div className="sm:col-span-2">
                <dt className="flex items-center gap-2 text-12 text-muted">
                  <span>Company name</span>
                  {companySourceBadge}
                </dt>
                <dd className="mt-0.5 font-semibold text-ink text-16">{draft.company.name}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-2 text-12 text-muted">
                  <span>Entity type</span>
                  {companySourceBadge}
                </dt>
                <dd className="mt-0.5 font-medium text-ink">{draft.company.entityType}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-2 text-12 text-muted">
                  <span>Date of incorporation</span>
                  {companySourceBadge}
                </dt>
                <dd className="mt-0.5 font-medium text-ink tabular-nums">
                  {formatDisplayDate(draft.company.incorporationDate)}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="flex items-center gap-2 text-12 text-muted">
                  <span>Nature of business (MSIC {draft.company.msic.code})</span>
                  {companySourceBadge}
                </dt>
                <dd className="mt-0.5 font-medium text-ink">{draft.company.msic.description}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="flex items-center gap-2 text-12 text-muted">
                  <span>Registered address</span>
                  {companySourceBadge}
                </dt>
                <dd className="mt-0.5 font-medium text-ink">{draft.company.registeredAddress}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-2 text-12 text-muted">
                  <span>Paid-up capital</span>
                  {companySourceBadge}
                </dt>
                <dd className="mt-0.5 font-semibold text-ink tabular-nums">
                  {formatRM(draft.company.paidUpCapital)}
                </dd>
              </div>
            </dl>
          )}

          {/* Editable company fields */}
          <div className="border-t border-line pt-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="same-as-registered"
                className="text-14 font-medium text-ink cursor-pointer flex items-center gap-2.5"
              >
                <input
                  id="same-as-registered"
                  type="checkbox"
                  checked={draft.company.sameAsRegistered}
                  onChange={(e) =>
                    updateCompany({
                      sameAsRegistered: e.target.checked,
                      operatingAddress: e.target.checked
                        ? draft.company.registeredAddress
                        : draft.company.operatingAddress,
                    })
                  }
                  className="h-4 w-4 rounded border-line text-primary focus:ring-primary"
                />
                <span>Operating address is the same as registered address</span>
              </label>
            </div>

            {!draft.company.sameAsRegistered && (
              <Field id="operating-address" label="Operating business address" required>
                <textarea
                  id="operating-address"
                  rows={2}
                  value={draft.company.operatingAddress}
                  onChange={(e) => updateCompany({ operatingAddress: e.target.value })}
                  placeholder="Enter your main operating premise address"
                  className={inputBaseClass}
                />
              </Field>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field id="employees" label="No. of employees" required>
                <select
                  id="employees"
                  value={draft.company.employees}
                  onChange={(e) => updateCompany({ employees: e.target.value })}
                  className={inputBaseClass}
                >
                  <option value="1-5">1 – 5</option>
                  <option value="6-10">6 – 10</option>
                  <option value="10-25">10 – 25</option>
                  <option value="26-75">26 – 75</option>
                  <option value="76-200">76 – 200</option>
                </select>
              </Field>

              <Field id="turnover" label="Annual turnover (RM)" required>
                <input
                  id="turnover"
                  type="number"
                  inputMode="numeric"
                  value={draft.company.annualTurnover}
                  onChange={(e) => updateCompany({ annualTurnover: e.target.value })}
                  placeholder="1200000"
                  className={`${inputBaseClass} tabular-nums`}
                />
              </Field>

              <Field id="website" label="Company website" hint="Optional">
                <input
                  id="website"
                  type="url"
                  value={draft.company.website || ''}
                  onChange={(e) => updateCompany({ website: e.target.value })}
                  placeholder="https://company.com.my"
                  className={inputBaseClass}
                />
              </Field>
            </div>
          </div>
        </section>

        {/* Directors & Shareholders */}
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3.5">
            <div className="flex items-center gap-2.5">
              <Users className="h-5 w-5 text-primary" aria-hidden="true" />
              <div>
                <h2 className="text-22 font-semibold text-ink">Directors &amp; shareholders</h2>
                <p className="text-12 text-muted">
                  Select one director as the primary contact person. Total shareholding must equal 100%.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Badge tone={isShareValid ? 'success' : 'danger'}>
                Total: {totalSharePct}%
              </Badge>
              <Button variant="outline" size="sm" onClick={() => setAddModalOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add director
              </Button>
            </div>
          </div>

          {draft.directors.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-bg p-5 text-center space-y-2">
              <p className="text-14 font-medium text-ink">No directors added yet</p>
              <p className="text-12 text-muted">
                Add at least one director / shareholder to reach 100% shareholding.
              </p>
              <Button variant="secondary" size="sm" onClick={() => setAddModalOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add missing director
              </Button>
            </div>
          ) : (
            <>
              {/* Desktop/tablet table >= 640px */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left text-14 border-collapse">
                  <thead>
                    <tr className="border-b border-line text-12 text-muted">
                      <th className="py-2 pr-3 font-medium">Director</th>
                      <th className="py-2 px-3 font-medium">NRIC</th>
                      <th className="py-2 px-3 font-medium">Role</th>
                      <th className="py-2 px-3 font-medium">Share %</th>
                      <th className="py-2 px-3 font-medium">Contact</th>
                      <th className="py-2 pl-2 text-right font-medium">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {draft.directors.map((dir) => (
                      <tr key={dir.id}>
                        <td className="py-3 pr-3">
                          <p className="font-medium text-ink">{dir.name}</p>
                          <div className="mt-1 flex items-center gap-1.5">
                            <Badge tone={dir.source === 'MANUAL' ? 'warning' : 'primary'}>
                              {dir.source || 'CTOS'}
                            </Badge>
                            <span className="text-12 text-muted">
                              {dir.direct ? 'Direct' : 'Indirect'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 tabular-nums text-muted">
                          {maskNRIC(dir.nric)}
                        </td>
                        <td className="py-3 px-3 text-ink">{dir.role}</td>
                        <td className="py-3 px-3">
                          <label htmlFor={`share-${dir.id}`} className="sr-only">
                            Shareholding percentage for {dir.name}
                          </label>
                          <input
                            id={`share-${dir.id}`}
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={100}
                            value={dir.sharePct}
                            onChange={(e) =>
                              updateDirector(dir.id, {
                                sharePct: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                              })
                            }
                            className="w-20 min-h-[40px] rounded-lg border border-line bg-surface px-2.5 text-14 font-medium tabular-nums focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                          />
                        </td>
                        <td className="py-3 px-3">
                          <input
                            type="radio"
                            name="contactDirectorDesktop"
                            checked={draft.contactDirectorId === dir.id}
                            onChange={() => setContactDirectorId(dir.id)}
                            aria-label={`Set ${dir.name} as contact person`}
                            className="h-4 w-4 text-primary focus:ring-primary"
                          />
                        </td>
                        <td className="py-3 pl-2 text-right">
                          {draft.directors.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeDirector(dir.id)}
                              aria-label={`Remove ${dir.name}`}
                              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:bg-bg hover:text-danger"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile stacked cards < 640px */}
              <div className="sm:hidden space-y-3">
                {draft.directors.map((dir) => (
                  <div
                    key={dir.id}
                    className="rounded-xl border border-line bg-bg/50 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-14 font-semibold text-ink">{dir.name}</p>
                        <p className="text-12 text-muted tabular-nums mt-0.5">
                          {maskNRIC(dir.nric)} · {dir.role}
                        </p>
                      </div>
                      <Badge tone={dir.source === 'MANUAL' ? 'warning' : 'primary'}>
                        {dir.source || 'CTOS'}
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-2">
                        <label htmlFor={`share-m-${dir.id}`} className="text-12 text-muted">
                          Share %:
                        </label>
                        <input
                          id={`share-m-${dir.id}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={100}
                          value={dir.sharePct}
                          onChange={(e) =>
                            updateDirector(dir.id, {
                              sharePct: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                            })
                          }
                          className="w-20 min-h-[44px] rounded-lg border border-line bg-surface px-2.5 text-16 font-medium tabular-nums"
                        />
                      </div>

                      <label className="inline-flex items-center gap-2 text-12 font-medium text-ink min-h-[44px]">
                        <input
                          type="radio"
                          name="contactDirectorMobile"
                          checked={draft.contactDirectorId === dir.id}
                          onChange={() => setContactDirectorId(dir.id)}
                          className="h-4 w-4 text-primary"
                        />
                        <span>Contact person</span>
                      </label>

                      {draft.directors.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeDirector(dir.id)}
                          aria-label={`Remove ${dir.name}`}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:text-danger"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {!isShareValid && (
            <p role="alert" className="text-12 font-medium text-danger">
              Total shareholding is currently {totalSharePct}%. Please adjust shareholding to total 100% before continuing.
            </p>
          )}

          <div className="border-t border-line pt-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={!!draft.detailsConfirmed}
                onChange={(e) => setDetailsConfirmed(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-line text-primary focus:ring-primary"
              />
              <span className="text-14 font-medium text-ink">
                I confirm these details are correct and reflect the current directors and shareholding of the business.
              </span>
            </label>
          </div>
        </section>

        {/* Financing Calculator */}
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-22 font-semibold text-ink">Financing need</h2>
            <p className="mt-1 text-14 text-muted">
              Tell us the amount and what it is for. We recommend the facility for you.
            </p>
          </div>

          <MoneySlider
            id="financing-amount"
            label="Financing amount"
            value={draft.financing.amount}
            min={product.minAmount}
            max={product.maxAmount}
            step={10000}
            onChange={(amount) => updateFinancing({ amount })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field id="tenure" label="Financing tenure" required>
              <select
                id="tenure"
                value={draft.financing.tenureMonths}
                onChange={(e) => updateFinancing({ tenureMonths: Number(e.target.value) })}
                className={inputBaseClass}
              >
                {(product.tenures as readonly number[]).map((m) => (
                  <option key={m} value={m}>
                    {m} months ({m / 12} {m === 12 ? 'year' : 'years'})
                  </option>
                ))}
              </select>
            </Field>

            <Field id="purpose" label="Purpose of financing" required>
              <select
                id="purpose"
                value={draft.financing.purpose}
                onChange={(e) => updateFinancing({ purpose: e.target.value })}
                className={inputBaseClass}
              >
                {PURPOSES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {draft.financing.purpose === 'Other' && (
            <Field id="purpose-other" label="Please specify purpose" required>
              <input
                id="purpose-other"
                type="text"
                value={draft.financing.purposeOther || ''}
                onChange={(e) => updateFinancing({ purposeOther: e.target.value })}
                placeholder="Describe how the financing will be used"
                className={inputBaseClass}
              />
            </Field>
          )}

          <AiProductAdvisor />

          {/* Live monthly instalment box */}
          <div className="rounded-xl border border-primary/20 bg-primary-soft/45 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-12 font-medium text-muted">
                Estimated monthly instalment ({product.ratePct}% p.a. {rateTerm})
              </p>
              <p className="text-12 text-muted mt-0.5">
                Indicative rate only and subject to credit assessment.
              </p>
            </div>
            <p className="text-22 font-bold text-primary tabular-nums" aria-live="polite">
              {formatRMDecimal(instalment)} <span className="text-14 font-normal text-muted">/ mo</span>
            </p>
          </div>
        </section>

        {/* Desktop / Tablet action row */}
        <div className="hidden sm:flex items-center justify-between pt-2">
          <Button variant="ghost" onClick={() => navigate('/apply/business')}>
            Back
          </Button>
          <Button size="lg" loading={saving} disabled={!canContinue} onClick={handleContinue}>
            Continue
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Add Missing Director Modal */}
      <SheetModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add director or shareholder"
        description="Enter the director's details as shown on their MyKad."
      >
        <form onSubmit={handleAddDirector} className="space-y-4">
          <Field id="add-dir-name" label="Full name (as per MyKad)" required>
            <input
              id="add-dir-name"
              type="text"
              value={newDirName}
              onChange={(e) => setNewDirName(e.target.value)}
              placeholder="e.g. Nurul Aini binti Hassan"
              className={inputBaseClass}
            />
          </Field>

          <Field
            id="add-dir-nric"
            label="NRIC number"
            hint="Format: YYMMDD-PB-###G (e.g. 880515-14-5678)"
            required
          >
            <input
              id="add-dir-nric"
              type="text"
              inputMode="numeric"
              maxLength={14}
              value={newDirNric}
              onChange={(e) => setNewDirNric(normalizeNRIC(e.target.value))}
              placeholder="880515-14-5678"
              className={`${inputBaseClass} tabular-nums`}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field id="add-dir-role" label="Role" required>
              <input
                id="add-dir-role"
                type="text"
                value={newDirRole}
                onChange={(e) => setNewDirRole(e.target.value)}
                className={inputBaseClass}
              />
            </Field>
            <Field id="add-dir-share" label="Shareholding (%)" required>
              <input
                id="add-dir-share"
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                value={newDirShare}
                onChange={(e) => setNewDirShare(e.target.value)}
                className={`${inputBaseClass} tabular-nums`}
              />
            </Field>
          </div>

          <label className="flex items-center gap-2.5 text-14 text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={newDirDirect}
              onChange={(e) => setNewDirDirect(e.target.checked)}
              className="h-4 w-4 rounded border-line text-primary"
            />
            <span>Direct shareholding</span>
          </label>

          {newDirError && (
            <p role="alert" className="text-12 font-medium text-danger">
              {newDirError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAddModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add director</Button>
          </div>
        </form>
      </SheetModal>
    </AppShell>
  );
}
