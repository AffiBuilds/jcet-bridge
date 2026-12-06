import React, { useEffect, useState } from 'react';
import { Download, ExternalLink, FileText, Loader2 } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './ui/Button';

export interface PreviewFileTarget {
  title: string;
  subtitle?: string;
  url: string;
  filename: string;
  mimeType?: string;
}

interface FilePreviewModalProps {
  file: PreviewFileTarget | null;
  onClose: () => void;
}

function sanitizeFilename(name: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) return 'document.pdf';
  return cleaned.toLowerCase().endsWith('.pdf') ? cleaned : `${cleaned}.pdf`;
}

export async function downloadFileWithName(url: string, filename: string): Promise<void> {
  const targetName = sanitizeFilename(filename);
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const rawBlob = await response.blob();
    const pdfBlob =
      rawBlob.type && rawBlob.type !== 'application/octet-stream'
        ? rawBlob
        : new Blob([rawBlob], { type: 'application/pdf' });
    const objectUrl = URL.createObjectURL(pdfBlob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = targetName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({ file, onClose }) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!file) {
      setBlobUrl(null);
      setError(false);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;

    setLoading(true);
    setError(false);
    setBlobUrl(null);

    fetch(file.url)
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const rawBlob = await response.blob();
        const typedBlob = new Blob([rawBlob], {
          type: file.mimeType || (rawBlob.type && rawBlob.type !== 'application/octet-stream' ? rawBlob.type : 'application/pdf'),
        });
        if (cancelled) return;
        createdUrl = URL.createObjectURL(typedBlob);
        setBlobUrl(createdUrl);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [file]);

  const handleDownload = async () => {
    if (!file) return;
    setDownloading(true);
    try {
      if (blobUrl) {
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = sanitizeFilename(file.filename);
        document.body.appendChild(link);
        link.click();
        link.remove();
      } else {
        await downloadFileWithName(file.url, file.filename);
      }
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(file)}
      onClose={onClose}
      title={file?.title || 'Document Preview'}
      subtitle={file?.subtitle}
      maxWidth="max-w-5xl"
    >
      {file && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-neutral-500">
              <FileText className="h-4 w-4 text-[#7C51B0]" />
              <span>{sanitizeFilename(file.filename)}</span>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={() => void handleDownload()} loading={downloading}>
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </Button>
              <a
                href={file.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8DDF5] bg-white px-3 py-2 text-xs font-semibold text-[#252532] hover:bg-[#F8F7FB]"
              >
                Open in new tab
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div className="h-[65vh] w-full overflow-hidden rounded-2xl border border-[#E8DDF5] bg-[#F8F7FB]">
            {loading ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-neutral-500">
                <Loader2 className="h-6 w-6 animate-spin text-[#7C51B0]" />
                <span>Loading PDF preview...</span>
              </div>
            ) : error || !blobUrl ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                <FileText className="h-8 w-8 text-neutral-400" />
                <p className="text-sm font-semibold text-[#252532]">
                  Inline preview is unavailable for this file.
                </p>
                <p className="text-xs text-neutral-500">
                  Use Download PDF or Open in new tab above to view the document.
                </p>
              </div>
            ) : (
              <iframe
                src={blobUrl}
                title={file.title}
                className="h-full w-full border-0"
              />
            )}
          </div>
        </div>
      )}
    </Modal>
  );
};
