import { useRef, useState } from 'react';
import { FileText, Trash2, UploadCloud } from 'lucide-react';

export interface SelectedUploadFile {
  id: string;
  file: File;
  progress: number;
  error?: string;
}

interface UploadZoneProps {
  id: string;
  accept?: string;
  maxFiles?: number;
  maxSizeBytes?: number;
  multiple?: boolean;
  files: SelectedUploadFile[];
  onAddFiles: (files: File[]) => void;
  onRemoveFile: (id: string) => void;
  helperText?: string;
}

export function UploadZone({
  id,
  accept = 'application/pdf,.pdf',
  maxFiles = 12,
  maxSizeBytes = 10 * 1024 * 1024,
  multiple = true,
  files,
  onAddFiles,
  onRemoveFile,
  helperText = 'PDF only, max 10 MB per file',
}: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setValidationError(null);

    const incoming = Array.from(fileList);
    if (files.length + incoming.length > maxFiles) {
      setValidationError(`You can upload at most ${maxFiles} files.`);
      return;
    }

    const valid: File[] = [];
    for (const file of incoming) {
      const isPdf =
        file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (accept.includes('pdf') && !isPdf) {
        setValidationError(`"${file.name}" is not a PDF file. Please select PDF files only.`);
        return;
      }
      if (file.size > maxSizeBytes) {
        setValidationError(`"${file.name}" exceeds the 10 MB limit.`);
        return;
      }
      valid.push(file);
    }

    if (valid.length > 0) {
      onAddFiles(valid);
    }
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`rounded-card border border-dashed p-5 text-center transition-colors ${
          dragging ? 'border-primary bg-primary-soft/60' : 'border-line bg-bg/60'
        }`}
      >
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={accept}
          multiple={multiple}
          className="sr-only"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <UploadCloud className="mx-auto h-7 w-7 text-primary" aria-hidden="true" />
        <p className="mt-2 text-14 font-medium text-ink">
          Drag and drop your file{multiple ? 's' : ''} here, or{' '}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="text-primary underline underline-offset-2 hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
          >
            browse from device
          </button>
        </p>
        <p className="mt-1 text-12 text-muted">{helperText}</p>
      </div>

      {validationError && (
        <p role="alert" className="text-12 font-medium text-danger">
          {validationError}
        </p>
      )}

      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-14 font-medium text-ink">{item.file.name}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-bg">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-200"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                    <span className="text-12 tabular-nums text-muted">{item.progress}%</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRemoveFile(item.id)}
                aria-label={`Remove ${item.file.name}`}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:bg-bg hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
