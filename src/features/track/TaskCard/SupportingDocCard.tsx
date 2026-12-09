import { useState } from 'react';
import { CheckCircle2, FileUp } from 'lucide-react';
import { api, ApiClientError } from '../../../lib/api';
import { formatDisplayDate } from '../../../lib/format';
import type { ApplicationTask, TrackedApplication } from '../../../types/api';
import { Badge } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { UploadZone, type SelectedUploadFile } from '../../../components/UploadZone';

interface SupportingDocCardProps {
  appRef: string;
  task: ApplicationTask;
  onUpdated: (app: TrackedApplication) => void;
  locked?: boolean;
}

export function SupportingDocCard({
  appRef,
  task,
  onUpdated,
  locked = false,
}: SupportingDocCardProps) {
  const [files, setFiles] = useState<SelectedUploadFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const docName = task.payload?.documentName || 'FY2025 management accounts';
  const isDone = task.status === 'DONE' || task.status === 'DONE_BY_RM';

  const handleAddFiles = (incoming: File[]) => {
    setError(null);
    setFiles(
      incoming.slice(0, 3).map((file) => ({
        id: `${file.name}-${Date.now()}`,
        file,
        progress: 0,
      }))
    );
  };

  const handleSubmit = async () => {
    if (files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      for (let i = 0; i < files.length; i++) {
        const item = files[i];
        setFiles((prev) =>
          prev.map((f) => (f.id === item.id ? { ...f, progress: 50 } : f))
        );
        await api.uploadDocument(appRef, {
          file: item.file,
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
          <FileUp className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h3 className="text-16 font-semibold text-ink">Upload {docName}</h3>
            <p className="text-14 text-muted mt-0.5">
              Requested by your Relationship Manager to support credit assessment.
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
              : `${docName} uploaded.`}
          </span>
        </div>
      ) : (
        <div className="space-y-3">
          <UploadZone
            id={`upload-doc-${task.id}`}
            files={files}
            onAddFiles={handleAddFiles}
            onRemoveFile={(id) => setFiles((prev) => prev.filter((f) => f.id !== id))}
            maxFiles={3}
          />
          {error && (
            <p role="alert" className="text-12 font-medium text-danger">
              {error}
            </p>
          )}
          <div className="flex justify-end">
            <Button
              loading={uploading}
              disabled={locked || files.length === 0}
              onClick={handleSubmit}
            >
              Submit document
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
