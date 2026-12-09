import { useState } from 'react';
import { Award, CheckCircle2, Clock } from 'lucide-react';
import { api, ApiClientError } from '../../../lib/api';
import { formatDisplayDate, formatRM, formatRMDecimal } from '../../../lib/format';
import type { AipOffer, TrackedApplication } from '../../../types/api';
import type { FinancingConcept } from '../../../theme';
import { Badge } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { Field, inputBaseClass } from '../../../components/Field';
import { SheetModal } from '../../../components/SheetModal';

interface AipOfferCardProps {
  appRef: string;
  aip: AipOffer;
  concept: FinancingConcept;
  onUpdated: (app: TrackedApplication) => void;
  locked?: boolean;
}

const DECLINE_REASONS = [
  'Rate too high',
  'Amount too low',
  'Tenure not suitable',
  'Found financing elsewhere',
  'No longer needed',
  'Other',
];

export function AipOfferCard({
  appRef,
  aip,
  concept,
  onUpdated,
  locked = false,
}: AipOfferCardProps) {
  const [acceptOpen, setAcceptOpen] = useState(false);
  const [acceptTnc, setAcceptTnc] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [declineReason, setDeclineReason] = useState(DECLINE_REASONS[0]);
  const [declineComment, setDeclineComment] = useState('');
  const [changeOpen, setChangeOpen] = useState(false);
  const [reqAmount, setReqAmount] = useState(String(aip.amount));
  const [reqTenure, setReqTenure] = useState(String(aip.tenureMonths));
  const [reqComment, setReqComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rateLabel = concept === 'ISLAMIC' ? 'Profit rate' : 'Interest rate';
  const daysLeft = Math.max(
    0,
    Math.ceil((new Date(aip.validUntil).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  );

  const handleAccept = async () => {
    if (!acceptTnc) return;
    setSubmitting(true);
    setError(null);
    try {
      const updated = await api.acceptAip(appRef);
      setAcceptOpen(false);
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to accept offer.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecline = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const updated = await api.declineAip(appRef, declineReason, declineComment);
      setDeclineOpen(false);
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to decline offer.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangeRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const updated = await api.changeAip(
        appRef,
        Number(reqAmount) || aip.amount,
        Number(reqTenure) || aip.tenureMonths,
        reqComment
      );
      setChangeOpen(false);
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to send request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="rounded-card border-2 border-primary bg-surface p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Award className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-22 font-semibold text-ink">Your offer in principle</h3>
              <p className="text-14 text-muted mt-0.5">
                Review the approved terms and choose how you&apos;d like to proceed.
              </p>
            </div>
          </div>

          <Badge
            tone={
              aip.status === 'ACCEPTED'
                ? 'success'
                : aip.status === 'DECLINED'
                  ? 'danger'
                  : aip.status === 'CHANGE_REQUESTED'
                    ? 'warning'
                    : 'primary'
            }
          >
            {aip.status === 'OFFERED'
              ? `Valid for ${daysLeft} days`
              : aip.status === 'ACCEPTED'
                ? 'Offer accepted'
                : aip.status === 'DECLINED'
                  ? 'Offer declined'
                  : 'Revision requested'}
          </Badge>
        </div>

        {/* Key Offer Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-bg p-4">
          <div>
            <p className="text-12 text-muted">Approved amount</p>
            <p className="mt-0.5 text-16 font-bold text-ink tabular-nums">
              {formatRM(aip.amount)}
            </p>
          </div>
          <div>
            <p className="text-12 text-muted">Tenure</p>
            <p className="mt-0.5 text-16 font-semibold text-ink tabular-nums">
              {aip.tenureMonths} months
            </p>
          </div>
          <div>
            <p className="text-12 text-muted">{rateLabel}</p>
            <p className="mt-0.5 text-16 font-semibold text-primary tabular-nums">
              {aip.ratePct}% p.a.
            </p>
          </div>
          <div>
            <p className="text-12 text-muted">Est. instalment</p>
            <p className="mt-0.5 text-16 font-bold text-primary tabular-nums">
              {formatRMDecimal(aip.instalment)}
            </p>
          </div>
        </div>

        {/* Conditions */}
        {aip.conditions.length > 0 && (
          <div className="space-y-2">
            <p className="text-14 font-semibold text-ink">Offer conditions</p>
            <ul className="space-y-1.5 text-14 text-muted list-disc pl-5">
              {aip.conditions.map((cond, idx) => (
                <li key={idx}>{cond}</li>
              ))}
            </ul>
          </div>
        )}

        {aip.status === 'OFFERED' ? (
          <div className="space-y-3 border-t border-line pt-4">
            <div className="flex items-center gap-1.5 text-12 text-muted">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Offer valid until {formatDisplayDate(aip.validUntil)}</span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <Button disabled={locked} onClick={() => setAcceptOpen(true)}>
                Accept offer
              </Button>
              <Button
                variant="outline"
                disabled={locked}
                onClick={() => setChangeOpen(true)}
              >
                Request a change
              </Button>
              <Button
                variant="ghost"
                disabled={locked}
                onClick={() => setDeclineOpen(true)}
                className="text-danger hover:bg-danger-soft hover:text-danger"
              >
                Decline
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-xl bg-bg p-3 text-14 font-medium text-ink">
            <CheckCircle2 className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
            <span>
              {aip.status === 'ACCEPTED'
                ? 'You accepted this offer in principle. Your RM is preparing final approval.'
                : aip.status === 'DECLINED'
                  ? `You declined this offer (${aip.declineReason || 'No reason provided'}).`
                  : 'Your revision request has been sent to your Relationship Manager.'}
            </span>
          </div>
        )}
      </div>

      {/* Accept Confirmation Modal */}
      <SheetModal
        open={acceptOpen}
        onClose={() => setAcceptOpen(false)}
        title="Confirm offer acceptance"
        description={`You are accepting ${formatRM(aip.amount)} over ${aip.tenureMonths} months at ${aip.ratePct}% p.a.`}
      >
        <div className="space-y-4">
          <label className="flex items-start gap-3 cursor-pointer rounded-xl border border-line bg-bg/50 p-3.5">
            <input
              type="checkbox"
              checked={acceptTnc}
              onChange={(e) => setAcceptTnc(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-line text-primary focus:ring-primary"
            />
            <span className="text-14 text-ink">
              I confirm that I am authorised to accept this offer in principle and agree to the indicative terms and conditions stated above.
            </span>
          </label>
          {error && (
            <p role="alert" className="text-12 font-medium text-danger">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAcceptOpen(false)}>
              Cancel
            </Button>
            <Button loading={submitting} disabled={!acceptTnc} onClick={handleAccept}>
              Confirm &amp; accept
            </Button>
          </div>
        </div>
      </SheetModal>

      {/* Decline Modal */}
      <SheetModal
        open={declineOpen}
        onClose={() => setDeclineOpen(false)}
        title="Decline offer in principle"
        description="Let us know why this offer doesn't meet your needs."
      >
        <form onSubmit={handleDecline} className="space-y-4">
          <Field id="decline-reason" label="Reason" required>
            <select
              id="decline-reason"
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
              className={inputBaseClass}
            >
              {DECLINE_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </Field>

          <Field id="decline-comment" label="Additional details (optional)">
            <textarea
              id="decline-comment"
              rows={3}
              value={declineComment}
              onChange={(e) => setDeclineComment(e.target.value)}
              placeholder="Share any feedback for your Relationship Manager"
              className={inputBaseClass}
            />
          </Field>

          {error && (
            <p role="alert" className="text-12 font-medium text-danger">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeclineOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={submitting}>
              Decline offer
            </Button>
          </div>
        </form>
      </SheetModal>

      {/* Request Change Modal */}
      <SheetModal
        open={changeOpen}
        onClose={() => setChangeOpen(false)}
        title="Request a change to your offer"
        description="Suggest your preferred amount or tenure for your RM to review."
      >
        <form onSubmit={handleChangeRequest} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field id="req-amount" label="Preferred amount (RM)" required>
              <input
                id="req-amount"
                type="number"
                inputMode="numeric"
                min={50000}
                max={1000000}
                step={10000}
                value={reqAmount}
                onChange={(e) => setReqAmount(e.target.value)}
                className={`${inputBaseClass} tabular-nums`}
              />
            </Field>
            <Field id="req-tenure" label="Preferred tenure" required>
              <select
                id="req-tenure"
                value={reqTenure}
                onChange={(e) => setReqTenure(e.target.value)}
                className={inputBaseClass}
              >
                {[12, 24, 36, 48, 60, 84].map((m) => (
                  <option key={m} value={m}>
                    {m} months
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field id="req-comment" label="Comment for your RM" required>
            <textarea
              id="req-comment"
              rows={3}
              required
              value={reqComment}
              onChange={(e) => setReqComment(e.target.value)}
              placeholder="e.g. Would prefer a 60-month tenure to match project cashflow"
              className={inputBaseClass}
            />
          </Field>
          {error && (
            <p role="alert" className="text-12 font-medium text-danger">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setChangeOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Send request
            </Button>
          </div>
        </form>
      </SheetModal>
    </>
  );
}
