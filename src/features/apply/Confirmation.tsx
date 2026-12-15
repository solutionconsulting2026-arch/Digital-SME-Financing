import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Check, CheckCircle2, Copy, Mail, Phone, UserCheck } from 'lucide-react';
import { useDraftStore } from '../../store/draftStore';
import { AppShell } from '../../app/AppShell';
import { Button } from '../../components/Button';
import { crmStatusLabel } from '../../lib/crm';

export function Confirmation() {
  const { ref = '' } = useParams<{ ref: string }>();
  const navigate = useNavigate();
  const lastAssignedRm = useDraftStore((s) => s.lastAssignedRm);
  const resetDraft = useDraftStore((s) => s.resetDraft);
  const crm = useDraftStore((s) => s.draft.crm);
  const [copied, setCopied] = useState(false);

  const rm = lastAssignedRm || {
    name: 'Imran Hakim',
    phone: '+60 12-678 4410',
    email: 'imran.hakim@rhbgroup.com',
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(ref);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard fallback
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="rounded-card border border-line bg-surface p-6 sm:p-8 space-y-6 animate-celebrate">
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <h1 className="text-28 font-bold text-ink">Application submitted</h1>
            <p className="text-16 text-muted max-w-md">
              Thank you. Your SME financing application has been received and assigned to a dedicated RHB Relationship Manager.
            </p>
          </div>

          {/* Reference Box */}
          <div className="rounded-xl border border-primary/25 bg-primary-soft/45 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-12 font-medium text-muted">Application reference</p>
              <p className="mt-0.5 text-22 font-bold text-primary tabular-nums">{ref}</p>
              {crm?.leadId && (
                <p className="mt-1 text-12 text-muted" data-testid="crm-lead">
                  CRM Lead #{crm.leadId} · {crmStatusLabel(crm)}
                </p>
              )}
            </div>
            <Button variant="outline" size="sm" onClick={handleCopy}>
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-success" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Copy reference
                </>
              )}
            </Button>
          </div>

          {/* Assigned RM */}
          <div className="rounded-xl border border-line bg-bg/60 p-4 space-y-2">
            <div className="flex items-center gap-2 text-12 font-medium text-muted">
              <UserCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Your Relationship Manager</span>
            </div>
            <p className="text-16 font-semibold text-ink">{rm.name}</p>
            <div className="flex flex-wrap gap-4 text-14">
              <a
                href={`tel:${rm.phone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1.5 text-primary hover:underline"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                <span>{rm.phone}</span>
              </a>
              <a
                href={`mailto:${rm.email}`}
                className="inline-flex items-center gap-1.5 text-primary hover:underline"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span>{rm.email}</span>
              </a>
            </div>
          </div>

          {/* Next steps (3 bullets) */}
          <div className="space-y-2.5">
            <h2 className="text-16 font-semibold text-ink">What happens next</h2>
            <ul className="space-y-2 text-14 text-muted list-disc pl-5">
              <li>
                Your Relationship Manager will review your company profile and send any required verification or document requests to your tracker.
              </li>
              <li>
                Directors will receive secure links to complete digital identity verification (eKYC) from their phone.
              </li>
              <li>
                Once assessment is complete, you&apos;ll receive your offer in principle directly in the tracker to review and accept.
              </li>
            </ul>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button
              size="lg"
              fullWidth
              onClick={() => navigate(`/track/${ref}`)}
            >
              Track my application
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                resetDraft();
                navigate('/apply');
              }}
            >
              Start another
            </Button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
