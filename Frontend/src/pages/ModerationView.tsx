import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react';
import { ApiError, moderationApi } from '../services/api';
import type {
  ModerationPendingPaper,
  ModerationPendingResource,
  ModerationPendingResponse,
} from '../types/api';
import { Modal } from '../components/Modal';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { Toast } from '../components/ui/Toast';

type PendingItem =
  | {
  id: string;
  kind: 'resource';
  item: ModerationPendingResource;
}
  | {
      id: string;
      kind: 'paper';
      item: ModerationPendingPaper;
    };

function toPendingItems(response: ModerationPendingResponse): PendingItem[] {
  return [
    ...response.resources.map((item) => ({ id: item.id, kind: 'resource' as const, item })),
    ...response.papers.map((item) => ({ id: item.id, kind: 'paper' as const, item })),
  ];
}

export const ModerationView: React.FC = () => {
  const [items, setItems] = useState<PendingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [rejecting, setRejecting] = useState<PendingItem | null>(null);
  const [reason, setReason] = useState('');
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(toPendingItems(await moderationApi.getPending()));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load the moderation queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const approve = async (pending: PendingItem) => {
    setBusyId(pending.id);
    try {
      const response = await moderationApi.approve(pending.kind, pending.id);
      setToast({ message: response.message, tone: 'success' });
      setItems((current) => current.filter((entry) => entry.id !== pending.id));
    } catch (err) {
      setToast({
        message: err instanceof ApiError ? err.message : 'Could not approve this item.',
        tone: 'error',
      });
    } finally {
      setBusyId(null);
    }
  };

  const reject = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!rejecting || reason.trim().length < 3) return;
    setBusyId(rejecting.id);
    try {
      const response = await moderationApi.reject(rejecting.kind, rejecting.id, reason.trim());
      setToast({ message: response.message, tone: 'success' });
      setItems((current) => current.filter((entry) => entry.id !== rejecting.id));
      setRejecting(null);
      setReason('');
    } catch (err) {
      setToast({
        message: err instanceof ApiError ? err.message : 'Could not reject this item.',
        tone: 'error',
      });
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-64 rounded-xl" />
        <Skeleton className="h-36 w-full rounded-2xl" />
        <Skeleton className="h-36 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#252532]">Moderation queue</h1>
          <p className="mt-1 text-xs sm:text-sm text-neutral-500">
            Review pending resource and paper submissions.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void loadQueue()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {error ? (
        <EmptyState
          icon={<AlertCircle className="h-5 w-5" />}
          title="Could not load moderation queue"
          description={error}
          action={<Button size="sm" onClick={() => void loadQueue()}>Try again</Button>}
        />
      ) : items.length ? (
        <div className="space-y-4">
          {items.map((pending) => {
            const { id, kind, item } = pending;
            const title =
              kind === 'resource'
                ? item.title
                : `${item.subjectName} · ${item.category.replace(/_/g, ' ')}`;
            const createdAt = kind === 'resource' ? item.uploadDate : item.createdAt;
            return (
              <Card key={`${kind}-${id}`} className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="mb-1 flex items-center gap-2">
                      <span className="rounded-full bg-[#E8DDF5] px-2.5 py-1 text-[11px] font-semibold text-[#4A2E73]">
                        {kind === 'paper' ? 'Paper' : 'Resource'}
                      </span>
                      <span className="text-[11px] text-neutral-500">
                        {new Date(createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <h2 className="font-bold text-[#252532]">{title}</h2>
                    <p className="mt-1 text-xs text-neutral-600">
                      {item.subjectName} ({item.subjectCode}) · Semester {item.semester}
                      {item.academicYear ? ` · ${item.academicYear}` : ''}
                    </p>
                    <p className="mt-1 text-xs text-neutral-500">
                      Uploaded by {item.uploadedBy.name} · {item.uploadedBy.idNumber}
                    </p>
                  </div>
                  {item.fileUrl && (
                    <a
                      href={item.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#7C51B0] hover:underline"
                    >
                      Open file <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <div className="flex flex-wrap justify-end gap-2 border-t border-[#E8DDF5] pt-3">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busyId === id}
                    onClick={() => {
                      setRejecting(pending);
                      setReason('');
                    }}
                  >
                    Reject
                  </Button>
                  <Button
                    size="sm"
                    loading={busyId === id}
                    onClick={() => void approve(pending)}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Approve
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<ShieldCheck className="h-5 w-5" />}
          title="Queue is clear"
          description="There are no resources or papers waiting for review."
        />
      )}

      <Modal
        isOpen={rejecting !== null}
        onClose={() => {
          setRejecting(null);
          setReason('');
        }}
        title="Reject submission"
        subtitle="Provide a reason that will be shown to the uploader."
      >
        <form onSubmit={reject} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-neutral-700">Rejection reason</span>
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              minLength={3}
              required
              rows={4}
              className="w-full rounded-xl border border-[#E8DDF5] bg-white px-3 py-2 text-sm text-[#252532] focus:border-[#7C51B0] focus:outline-none"
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setRejecting(null);
                setReason('');
              }}
              disabled={busyId !== null}
            >
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={busyId === rejecting?.id} disabled={reason.trim().length < 3}>
              Reject submission
            </Button>
          </div>
        </form>
      </Modal>
      <Toast
        message={toast?.message || null}
        tone={toast?.tone}
        onClose={() => setToast(null)}
      />
    </div>
  );
};
