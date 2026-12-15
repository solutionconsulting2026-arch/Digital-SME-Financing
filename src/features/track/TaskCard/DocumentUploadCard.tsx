import { documentLink } from '../../../lib/links';
import { CheckCircle2, FileUp, UploadCloud } from 'lucide-react';
import type { ApplicationTask } from '../../../types/api';
import { formatDisplayDate } from '../../../lib/format';
import { Badge } from '../../../components/Badge';

/** Document upload link the RM sent from the CRM after every owner consented. */
export function DocumentUploadCard({
  appRef,
  task,
  locked = false,
}: {
  appRef: string;
  task: ApplicationTask;
  locked?: boolean;
}) {
  const done = task.status !== 'OPEN';
  return (
    <div className="rounded-card border border-line bg-surface p-5 space-y-4" data-testid="document-task">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <FileUp className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h3 className="text-16 font-semibold text-ink">Upload your documents</h3>
            <p className="text-14 text-muted mt-0.5">Bank statements, SSM documents and e-Invoice TIN.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {task.dueDate && !done && <span className="text-12 text-muted">Due {formatDisplayDate(task.dueDate)}</span>}
          <Badge tone={done ? 'success' : 'warning'}>{done ? 'Received' : 'Action needed'}</Badge>
        </div>
      </div>
      {done ? (
        <div className="flex items-center gap-2 rounded-xl bg-success-soft p-3 text-14 font-medium text-success">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          Documents received
        </div>
      ) : (
        !locked && (
          <a
            href={documentLink(appRef)}
            data-testid="document-link"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-14 font-medium text-white hover:bg-primary-hover"
          >
            <UploadCloud className="h-4 w-4" aria-hidden="true" />
            Upload documents
          </a>
        )
      )}
    </div>
  );
}
