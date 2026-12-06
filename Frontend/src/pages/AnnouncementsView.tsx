import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { AlertCircle, Bell, ExternalLink, Megaphone, RefreshCw } from 'lucide-react';
import { announcementsApi, ApiError } from '../services/api';
import type { AnnouncementItem } from '../types/api';
import type { DashboardContextType } from './DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusPill } from '../components/ui/StatusPill';
import { Toast } from '../components/ui/Toast';

export const AnnouncementsView: React.FC = () => {
  const { searchQuery } = useOutletContext<DashboardContextType>();
  const { user } = useAuth();
  const isLecturer = user?.role === 'LECTURER';

  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [selected, setSelected] = useState<AnnouncementItem | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<'success' | 'error'>('success');
  const [publishing, setPublishing] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Academics');
  const [content, setContent] = useState('');
  const [isUrgent, setIsUrgent] = useState(false);

  const loadAnnouncements = useCallback(async (showToast = false) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await announcementsApi.getAnnouncements();
      setAnnouncements(res.announcements);
      if (showToast) setToastMsg('Announcements refreshed.');
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Unable to load announcements.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnnouncements();
  }, [loadAnnouncements]);

  const publishAnnouncement = async (event: React.FormEvent) => {
    event.preventDefault();
    setPublishing(true);
    try {
      const response = await announcementsApi.createAnnouncement({
        title: title.trim(),
        category: category.trim(),
        content: content.trim(),
        isUrgent,
      });
      setTitle('');
      setContent('');
      setIsUrgent(false);
      setToastTone('success');
      setToastMsg(response.message);
      try {
        const refreshed = await announcementsApi.getAnnouncements();
        setAnnouncements(refreshed.announcements);
      } catch (refreshError) {
        setToastTone('error');
        setToastMsg(
          `Announcement published, but the list could not be refreshed: ${
            refreshError instanceof ApiError
              ? refreshError.message
              : 'Please refresh the page.'
          }`
        );
      }
    } catch (err) {
      setToastTone('error');
      setToastMsg(err instanceof ApiError ? err.message : 'Unable to publish announcement.');
    } finally {
      setPublishing(false);
    }
  };

  const categories = useMemo(() => {
    const unique = Array.from(new Set(announcements.map((a) => a.category)));
    return [
      { value: 'ALL', label: 'All categories' },
      ...unique.map((c) => ({ value: c, label: c })),
    ];
  }, [announcements]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return announcements.filter((a) => {
      const matchesCat = categoryFilter === 'ALL' || a.category === categoryFilter;
      const matchesQuery =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.content.toLowerCase().includes(q) ||
        a.author.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [announcements, categoryFilter, searchQuery]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64 rounded-xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
      </div>
    );
  }

  if (errorMsg) {
    return (
      <EmptyState
        icon={<AlertCircle className="w-5 h-5" />}
        title="Could not load announcements"
        description={errorMsg}
        action={
          <Button variant="primary" size="sm" onClick={() => void loadAnnouncements()}>
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#252532]">
            Announcements
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
            Official notices from CSE faculty and administration
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="w-44">
            <Select
              aria-label="Filter announcements by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              options={categories}
            />
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadAnnouncements(true)}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {isLecturer && (
        <Card>
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-[#252532]">
            <Megaphone className="h-4 w-4 text-[#7C51B0]" />
            Compose announcement
          </h2>
          <form onSubmit={publishAnnouncement} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
                minLength={2}
              />
              <Input
                label="Category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                required
              />
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-neutral-700">Content</span>
              <textarea
                value={content}
                onChange={(event) => setContent(event.target.value)}
                required
                rows={4}
                className="w-full rounded-xl border border-[#E8DDF5] bg-white px-3 py-2 text-sm text-[#252532] focus:border-[#7C51B0] focus:outline-none"
              />
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-neutral-700">
              <input
                type="checkbox"
                checked={isUrgent}
                onChange={(event) => setIsUrgent(event.target.checked)}
                className="h-4 w-4 accent-[#7C51B0]"
              />
              Mark as urgent
            </label>
            <div>
              <Button type="submit" loading={publishing}>
                Publish announcement
              </Button>
            </div>
          </form>
        </Card>
      )}

      {filtered.length > 0 ? (
        <div className="space-y-4">
          {filtered.map((item) => (
            <Card key={item.id} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-[#252532]">{item.title}</h2>
                  <Badge tone="purple">{item.category}</Badge>
                  {item.isUrgent && <StatusPill tone="warning" label="Urgent" />}
                  {item.isPinned && <StatusPill tone="info" label="Pinned" />}
                </div>
                <span className="text-xs text-neutral-500">{item.date}</span>
              </div>

              <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                {item.content}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E8DDF5]">
                <span className="text-xs text-neutral-500">Posted by {item.author}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelected(item)}
                >
                  Read notice
                </Button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Bell className="w-5 h-5" />}
          title="No announcements found"
          description="There are no notices matching the current filter."
        />
      )}

      <Modal
        isOpen={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.title || 'Announcement'}
        subtitle={
          selected ? `${selected.category} · ${selected.date} · ${selected.author}` : undefined
        }
      >
        {selected && (
          <div className="space-y-4 text-sm text-[#252532]">
            <p className="leading-relaxed whitespace-pre-line">{selected.content}</p>
            {selected.attachmentUrl && (
              <a
                href={selected.attachmentUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7C51B0] hover:underline"
              >
                <span>{selected.attachmentName || 'View attachment'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}
      </Modal>

      <Toast
        message={toastMsg}
        tone={toastTone}
        onClose={() => setToastMsg(null)}
      />
    </div>
  );
};
