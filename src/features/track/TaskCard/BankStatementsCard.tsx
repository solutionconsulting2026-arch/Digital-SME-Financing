import { useState } from 'react';
import { CheckCircle2, FileSpreadsheet, Sparkles } from 'lucide-react';
import { api, ApiClientError } from '../../../lib/api';
import { formatDisplayDate } from '../../../lib/format';
import { MALAYSIAN_BANKS } from '../../../mocks/fixtures';
import type { ApplicationTask, TrackedApplication } from '../../../types/api';
import { Badge } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { Field, inputBaseClass } from '../../../components/Field';
import { UploadZone, type SelectedUploadFile } from '../../../components/UploadZone';

interface BankStatementsCardProps {
  appRef: string;
  task: ApplicationTask;
  onUpdated: (app: TrackedApplication) => void;
  locked?: boolean;
}

function monthsBetween(from: string, to: string): number {
  if (!from || !to) return 0;
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  if (!fy || !fm || !ty || !tm) return 0;
  return (ty - fy) * 12 + (tm - fm) + 1;
}

export function BankStatementsCard({
  appRef,
  task,
  onUpdated,
  locked = false,
}: BankStatementsCardProps) {
  const [files, setFiles] = useState<SelectedUploadFile[]>([]);
  const [bank, setBank] = useState('RHB Bank');
  const [fromMonth, setFromMonth] = useState('2026-06');
  const [toMonth, setToMonth] = useState('2026-11');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDone = task.status === 'DONE' || task.status === 'DONE_BY_RM';
  const coveredMonths = monthsBetween(fromMonth, toMonth);

  const handleAddFiles = (incoming: File[]) => {
    setError(null);
    const mapped: SelectedUploadFile[] = incoming.map((file) => ({
      id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      file,
      progress: 0,
    }));
    setFiles((prev) => [...prev, ...mapped]);
  };

  const handleUseSample = () => {
    setError(null);
    const sampleBlob = new Blob(['%PDF-1.4\n%Sample RHB SME Bank Statement\n'], {
      type: 'application/pdf',
    });
    const sampleFile = new File([sampleBlob], 'RHB_Current_Account_Jun_Nov_2026.pdf', {
      type: 'application/pdf',
    });
    setFiles([
      {
        id: `sample-${Date.now()}`,
        file: sampleFile,
        progress: 0,
      },
    ]);
    setBank('RHB Bank');
    setFromMonth('2026-06');
    setToMonth('2026-11');
  };

  const handleSubmit = async () => {
    setError(null);
    if (files.length === 0) {
      setError('Please attach at least one PDF bank statement.');
      return;
    }
    if (coveredMonths < 6) {
      setError('Please provide at least 6 months of statements (adjust the month range).');
      return;
    }

    setUploading(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const item = files[i];
        setFiles((prev) =>
          prev.map((f) => (f.id === item.id ? { ...f, progress: 45 } : f))
        );
        await api.uploadDocument(appRef, {
          file: item.file,
          bank,
          fromMonth,
          toMonth,
          taskId: task.id,
          markComplete: i === files.length - 1,
        });
        setFiles((prev) =>
          prev.map((f) => (f.id === item.id ? { ...f, progress: 100 } : f))
        );
      }

      const fresh = await api.getApplication(appRef);
      onUpdated(fresh);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Upload failed. Please try again.'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="rounded-card border border-line bg-surface p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <FileSpreadsheet className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h3 className="text-16 font-semibold text-ink">Upload business bank statements</h3>
            <p className="text-14 text-muted mt-0.5">
              {task.payload?.note ||
                'Provide the latest 6 consecutive months of PDF statements for every business operating account.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {task.dueDate && !isDone && (
            <span className="text-12 text-muted">Due {formatDisplayDate(task.dueDate)}</span>
          )}
          <Badge tone={isDone ? 'success' : 'warning'}>
            {task.status === 'DONE_BY_RM'
              ? 'Completed by your RM'
              : isDone
                ? 'Uploaded'
                : 'Action needed'}
          </Badge>
        </div>
      </div>

      {isDone ? (
        <div className="flex items-center gap-2 rounded-xl bg-success-soft p-3 text-14 text-success font-medium">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {task.status === 'DONE_BY_RM'
              ? 'Completed by your RM'
              : 'Your bank statements have been received.'}
          </span>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field id={`bank-${task.id}`} label="Bank name">
              <select
                id={`bank-${task.id}`}
                value={bank}
                disabled={locked || uploading}
                onChange={(e) => setBank(e.target.value)}
                className={inputBaseClass}
              >
                {MALAYSIAN_BANKS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </Field>

            <Field id={`from-${task.id}`} label="From month">
              <input
                id={`from-${task.id}`}
                type="month"
                value={fromMonth}
                disabled={locked || uploading}
                onChange={(e) => setFromMonth(e.target.value)}
                className={inputBaseClass}
              />
            </Field>

            <Field
              id={`to-${task.id}`}
              label="To month"
              hint={coveredMonths > 0 ? `${coveredMonths} month(s) selected` : undefined}
            >
              <input
                id={`to-${task.id}`}
                type="month"
                value={toMonth}
                disabled={locked || uploading}
                onChange={(e) => setToMonth(e.target.value)}
                className={inputBaseClass}
              />
            </Field>
          </div>

          <UploadZone
            id={`upload-bs-${task.id}`}
            files={files}
            onAddFiles={handleAddFiles}
            onRemoveFile={(id) => setFiles((prev) => prev.filter((f) => f.id !== id))}
          />

          {error && (
            <p role="alert" className="text-12 font-medium text-danger">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            {import.meta.env.VITE_DEMO_MODE === 'true' && (
              <Button
                variant="outline"
                size="sm"
                disabled={locked || uploading}
                onClick={handleUseSample}
              >
                <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                Use sample statements
              </Button>
            )}
            <Button
              loading={uploading}
              disabled={locked || files.length === 0}
              onClick={handleSubmit}
              className="ml-auto"
            >
              Submit statements
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
