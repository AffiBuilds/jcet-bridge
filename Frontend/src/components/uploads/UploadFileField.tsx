import React, { useRef, useState } from 'react';
import { FileUp, X } from 'lucide-react';

const ALLOWED_EXTENSIONS = new Set(['pdf', 'docx', 'pptx', 'zip']);
const configuredMaxMb = Number(import.meta.env.VITE_MAX_UPLOAD_MB);
export const MAX_UPLOAD_MB =
  Number.isFinite(configuredMaxMb) && configuredMaxMb > 0 ? configuredMaxMb : 20;

interface UploadFileFieldProps {
  file: File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
}

function getValidationError(file: File): string | null {
  const extension = file.name.split('.').pop()?.toLowerCase() || '';
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    return 'Choose a PDF, DOCX, PPTX, or ZIP file.';
  }
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
    return `File must be no larger than ${MAX_UPLOAD_MB} MB.`;
  }
  return null;
}

function formatFileSize(size: number): string {
  return size < 1024 * 1024
    ? `${(size / 1024).toFixed(0)} KB`
    : `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

export const UploadFileField: React.FC<UploadFileFieldProps> = ({
  file,
  onChange,
  disabled = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');

  const setSelectedFile = (selected: File | null) => {
    if (!selected) return;
    const validationError = getValidationError(selected);
    setError(validationError || '');
    onChange(validationError ? null : selected);
  };

  return (
    <div className="space-y-1.5">
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx,.pptx,.zip"
        disabled={disabled}
        className="sr-only"
        onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          setSelectedFile(event.dataTransfer.files[0] || null);
        }}
        className={`w-full rounded-xl border-2 border-dashed p-5 text-left transition-colors disabled:opacity-60 ${
          dragging ? 'border-[#7C51B0] bg-[#F8F7FB]' : 'border-[#C8B4E8] bg-white'
        }`}
      >
        <span className="flex items-center gap-3">
          <FileUp className="h-5 w-5 shrink-0 text-[#7C51B0]" />
          <span>
            <span className="block text-xs font-semibold text-[#252532]">
              {file ? file.name : 'Drop a file here or browse'}
            </span>
            <span className="mt-1 block text-[11px] text-neutral-500">
              PDF, DOCX, PPTX, or ZIP · Maximum {MAX_UPLOAD_MB} MB
              {file ? ` · ${formatFileSize(file.size)}` : ''}
            </span>
          </span>
        </span>
      </button>
      {file && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            onChange(null);
            setError('');
            if (inputRef.current) inputRef.current.value = '';
          }}
          className="inline-flex items-center gap-1 text-[11px] text-neutral-500 hover:text-rose-700 disabled:opacity-50"
        >
          <X className="h-3 w-3" />
          Remove file
        </button>
      )}
      {error && <p role="alert" className="text-[11px] text-rose-600">{error}</p>}
    </div>
  );
};
