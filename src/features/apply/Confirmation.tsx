import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Check, CheckCircle2, Copy, FileUp, Mail, Phone, UserCheck } from 'lucide-react';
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
              Your application is recorded and assigned to your RHB Relationship Manager.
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

          {/* Next steps: links sent from the CRM */}
          <div className="space-y-2.5">
            <h2 className="text-16 font-semibold text-ink">What happens next</h2>
            <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { icon: UserCheck, title: 'Owner consent', desc: 'Each director gets an SMS consent link' },
                { icon: FileUp, title: 'Documents', desc: 'You get a document upload link' },
                { icon: BadgeCheck, title: 'Offer', desc: 'Offer in principle in your tracker' },
              ].map(({ icon: Icon, title, desc }, idx) => (
                <li key={title} className="flex items-start gap-2.5 rounded-xl bg-bg p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-14 font-semibold text-ink">
                      {idx + 1}. {title}
                    </span>
                    <span className="block text-12 text-muted">{desc}</span>
                  </span>
                </li>
              ))}
            </ol>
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
