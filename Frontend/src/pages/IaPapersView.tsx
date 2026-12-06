import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { AlertCircle, Download, Eye, FileText, RefreshCw, RotateCcw, Search, Upload } from 'lucide-react';
import { ApiError, papersApi, subjectsApi } from '../services/api';
import type { PaperCategory, PaperItem, SubjectItem } from '../types/api';
import type { DashboardContextType } from './DashboardLayout';
import { useAuth } from '../context/AuthContext';
import {
  FilePreviewModal,
  downloadFileWithName,
  type PreviewFileTarget,
} from '../components/FilePreviewModal';
import { UploadFileField } from '../components/uploads/UploadFileField';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusPill } from '../components/ui/StatusPill';
import { Toast } from '../components/ui/Toast';

const PAPER_CATEGORIES: { value: PaperCategory | 'All'; label: string }[] = [
  { value: 'All', label: 'All categories' },
  { value: 'IA_1', label: 'IA 1' },
  { value: 'IA_2', label: 'IA 2' },
  { value: 'SEMESTER_END', label: 'Semester end' },
];

function moderationTone(status: PaperItem['status']): 'success' | 'warning' | 'danger' {
  if (status === 'APPROVED') return 'success';
  return status === 'REJECTED' ? 'danger' : 'warning';
}

export const IaPapersView: React.FC = () => {
  const { searchQuery } = useOutletContext<DashboardContextType>();
  const { user } = useAuth();
  const isStudent = user?.role === 'STUDENT';
  const [papers, setPapers] = useState<PaperItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [semester, setSemester] = useState(
    String(user && 'semester' in user && user.semester ? user.semester : 'All')
  );
  const [subjectCode, setSubjectCode] = useState('All');
  const [category, setCategory] = useState<PaperCategory | 'All'>('All');
  const [year, setYear] = useState('All');
  const [localSearch, setLocalSearch] = useState('');
  const [previewTarget, setPreviewTarget] = useState<PreviewFileTarget | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const [uploadSubject, setUploadSubject] = useState('');
  const [uploadCategory, setUploadCategory] = useState<PaperCategory>('IA_1');
  const [academicYear, setAcademicYear] = useState(
    `${new Date().getFullYear()}-${String(new Date().getFullYear() + 1).slice(-2)}`
  );
  const [maxMarks, setMaxMarks] = useState('');
  const [duration, setDuration] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const loadPapers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await papersApi.getPapers({
        semester: semester === 'All' ? undefined : Number(semester),
        category,
        search: searchQuery.trim() || undefined,
      });
      setPapers(result.papers);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load papers.');
    } finally {
      setLoading(false);
    }
  }, [semester, category, searchQuery]);

  useEffect(() => {
    void subjectsApi
      .getSubjects()
      .then(({ subjects: loaded }) => {
        setSubjects(loaded);
        if (loaded.length) setUploadSubject(loaded[0].code);
      })
      .catch((err: unknown) =>
        setError(err instanceof ApiError ? err.message : 'Unable to load subjects.')
      );
  }, []);

  useEffect(() => {
    void loadPapers();
  }, [loadPapers]);

  const filtered = useMemo(() => {
    const query = (localSearch || searchQuery).trim().toLowerCase();
    return papers.filter((paper) => {
      const matchesSubject = subjectCode === 'All' || paper.subjectCode === subjectCode;
      const matchesYear = year === 'All' || paper.academicYear === year;
      const matchesSearch =
        !query ||
        paper.subjectName.toLowerCase().includes(query) ||
        paper.subjectCode.toLowerCase().includes(query) ||
        paper.academicYear.toLowerCase().includes(query) ||
        paper.category.toLowerCase().includes(query);
      return matchesSubject && matchesYear && matchesSearch;
    });
  }, [papers, searchQuery, localSearch, subjectCode, year]);

  const hasActiveFilters =
    semester !== 'All' ||
    subjectCode !== 'All' ||
    category !== 'All' ||
    year !== 'All' ||
    Boolean(localSearch.trim());

  const resetFilters = () => {
    setSemester('All');
    setSubjectCode('All');
    setCategory('All');
    setYear('All');
    setLocalSearch('');
  };

  const ownPapers = filtered.filter((paper) => paper.uploadedBy === user?.name);
  const subjectOptions = [
    { value: 'All', label: 'All subjects' },
    ...subjects
      .filter((subject) => semester === 'All' || subject.semester === Number(semester))
      .map((subject) => ({ value: subject.code, label: `${subject.code} · ${subject.name}` })),
  ];
  const years = Array.from(new Set(papers.map((paper) => paper.academicYear)));

  const handleUpload = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file) {
      setToast({ message: 'Select a file before uploading.', tone: 'error' });
      return;
    }
    if (!academicYear.trim()) {
      setToast({ message: 'Academic year is required.', tone: 'error' });
      return;
    }
    setBusy(true);
    try {
      const response = await papersApi.createPaper(
        {
          subjectCode: uploadSubject,
          category: uploadCategory,
          academicYear: academicYear.trim(),
          maxMarks: maxMarks ? Number(maxMarks) : undefined,
          duration: duration.trim() || '60 minutes',
        },
        file
      );
      setToast({ message: response.message, tone: 'success' });
      setFile(null);
      setMaxMarks('');
      setDuration('');
      await loadPapers();
    } catch (err) {
      setToast({
        message: err instanceof ApiError ? err.message : 'Paper upload failed.',
        tone: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-64 rounded-xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#252532]">Question Papers</h1>
          <p className="mt-1 text-xs sm:text-sm text-neutral-500">
            Browse assessment papers by subject, category, semester, and year.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void loadPapers()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {isStudent && (
        <Card>
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-[#252532]">
            <Upload className="h-4 w-4 text-[#7C51B0]" />
            Upload a paper
          </h2>
          <form onSubmit={handleUpload} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Subject"
              value={uploadSubject}
              onChange={(event) => setUploadSubject(event.target.value)}
              options={subjects.map((subject) => ({
                value: subject.code,
                label: `${subject.code} · ${subject.name}`,
              }))}
              required
            />
            <Select
              label="Category"
              value={uploadCategory}
              onChange={(event) => setUploadCategory(event.target.value as PaperCategory)}
              options={PAPER_CATEGORIES.filter((option) => option.value !== 'All')}
            />
            <Input
              label="Academic year"
              value={academicYear}
              onChange={(event) => setAcademicYear(event.target.value)}
              placeholder="2026-27"
              required
            />
            <Input
              label="Maximum marks (optional)"
              type="number"
              min={1}
              max={200}
              value={maxMarks}
              onChange={(event) => setMaxMarks(event.target.value)}
              placeholder="Defaults to 30"
            />
            <Input
              label="Duration (optional)"
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
              placeholder="Defaults to 60 minutes"
            />
            <div className="md:col-span-2">
              <UploadFileField file={file} onChange={setFile} disabled={busy} />
            </div>
            <div className="md:col-span-2">
              <Button type="submit" loading={busy} disabled={!subjects.length}>
                Upload paper
              </Button>
            </div>
          </form>
        </Card>
      )}

      {isStudent && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-[#252532]">My uploads</h2>
          <p className="text-[11px] text-neutral-500">
            Rejected papers and rejection reasons are not included in the current papers API response.
          </p>
          {ownPapers.length ? (
            <div className="space-y-3">
              {ownPapers.map((paper) => (
                <PaperCard
                  key={paper.id}
                  paper={paper}
                  onPreview={setPreviewTarget}
                  downloading={downloadingId === paper.id}
                  onDownload={async (p) => {
                    if (!p.fileUrl) return;
                    setDownloadingId(p.id);
                    try {
                      await downloadFileWithName(
                        p.fileUrl,
                        `${p.subjectCode}_${p.category}_${p.academicYear}`
                      );
                    } finally {
                      setDownloadingId(null);
                    }
                  }}
                />
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-[#E8DDF5] bg-white p-4 text-xs text-neutral-500">
              No paper uploads are visible yet.
            </p>
          )}
        </section>
      )}

      <Card className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Select
            aria-label="Filter papers by semester"
            value={semester}
            onChange={(event) => {
              setSemester(event.target.value);
              setSubjectCode('All');
            }}
            options={[
              { value: 'All', label: 'All semesters' },
              ...Array.from({ length: 8 }, (_, index) => ({
                value: String(index + 1),
                label: `Semester ${index + 1}`,
              })),
            ]}
          />
          <Select
            aria-label="Filter papers by subject"
            value={subjectCode}
            onChange={(event) => setSubjectCode(event.target.value)}
            options={subjectOptions}
          />
          <Select
            aria-label="Filter papers by category"
            value={category}
            onChange={(event) => setCategory(event.target.value as PaperCategory | 'All')}
            options={PAPER_CATEGORIES}
          />
          <Select
            aria-label="Filter papers by year"
            value={year}
            onChange={(event) => setYear(event.target.value)}
            options={[
              { value: 'All', label: 'All years' },
              ...years.map((item) => ({ value: item, label: item })),
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <Input
              aria-label="Search papers"
              value={localSearch}
              onChange={(event) => setLocalSearch(event.target.value)}
              placeholder="Search by subject code (e.g. BCS501), subject name, or year..."
              className="pl-9"
            />
          </div>
          {hasActiveFilters && (
            <Button variant="secondary" size="sm" onClick={resetFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              Show all
            </Button>
          )}
        </div>
      </Card>

      {error ? (
        <EmptyState
          icon={<AlertCircle className="h-5 w-5" />}
          title="Could not load papers"
          description={error}
          action={<Button size="sm" onClick={() => void loadPapers()}>Try again</Button>}
        />
      ) : filtered.length ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((paper) => (
            <PaperCard
              key={paper.id}
              paper={paper}
              onPreview={setPreviewTarget}
              downloading={downloadingId === paper.id}
              onDownload={async (p) => {
                if (!p.fileUrl) return;
                setDownloadingId(p.id);
                try {
                  await downloadFileWithName(
                    p.fileUrl,
                    `${p.subjectCode}_${p.category}_${p.academicYear}`
                  );
                } finally {
                  setDownloadingId(null);
                }
              }}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No papers found"
          description="Try adjusting the available filters."
          action={
            hasActiveFilters ? (
              <Button size="sm" onClick={resetFilters}>
                Show all semesters & papers
              </Button>
            ) : undefined
          }
        />
      )}
      <FilePreviewModal file={previewTarget} onClose={() => setPreviewTarget(null)} />
      <Toast
        message={toast?.message || null}
        tone={toast?.tone}
        onClose={() => setToast(null)}
      />
    </div>
  );
};

type PaperDisplayItem = PaperItem & { rejectionReason?: string | null };

const PaperCard: React.FC<{
  paper: PaperDisplayItem;
  onPreview: (target: PreviewFileTarget) => void;
  onDownload: (paper: PaperDisplayItem) => void;
  downloading?: boolean;
}> = ({ paper, onPreview, onDownload, downloading }) => (
  <Card className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill tone="info" label={paper.category.replaceAll('_', ' ')} />
        <StatusPill
          tone={moderationTone(paper.status)}
          label={paper.status.charAt(0) + paper.status.slice(1).toLowerCase()}
        />
      </div>
      <span className="text-[11px] text-neutral-500">{paper.fileSize}</span>
    </div>
    <div>
      <h3 className="font-bold text-[#252532]">{paper.subjectName}</h3>
      <p className="text-xs text-neutral-500">
        {paper.subjectCode} · Semester {paper.semester} · {paper.academicYear}
      </p>
    </div>
    <p className="text-xs text-neutral-600">
      {paper.maxMarks} marks · {paper.duration} · Uploaded by {paper.uploadedBy}
    </p>
    {paper.status === 'REJECTED' && paper.rejectionReason && (
      <p className="text-xs text-rose-700">Reason: {paper.rejectionReason}</p>
    )}
    {paper.fileUrl && (
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          onClick={() =>
            onPreview({
              title: `${paper.subjectName} (${paper.category.replaceAll('_', ' ')})`,
              subtitle: `${paper.subjectCode} · Semester ${paper.semester} · ${paper.academicYear}`,
              url: paper.fileUrl!,
              filename: `${paper.subjectCode}_${paper.category}_${paper.academicYear}`,
            })
          }
        >
          <Eye className="h-3.5 w-3.5" />
          Preview PDF
        </Button>
        <Button
          variant="secondary"
          size="sm"
          loading={downloading}
          onClick={() => onDownload(paper)}
        >
          <Download className="h-3.5 w-3.5" />
          Download
        </Button>
      </div>
    )}
  </Card>
);
