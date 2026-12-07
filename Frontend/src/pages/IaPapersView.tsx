import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  AlertCircle,
  Download,
  Eye,
  FileText,
  RefreshCw,
  RotateCcw,
  Search,
  Upload,
} from 'lucide-react';
import { ApiError, papersApi, resourcesApi, subjectsApi } from '../services/api';
import type {
  ModerationStatus,
  PaperCategory,
  PaperItem,
  ResourceItem,
  ResourceType,
  SubjectItem,
} from '../types/api';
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
import { Tabs } from '../components/ui/Tabs';
import { Toast } from '../components/ui/Toast';

type UploadKind = 'notes' | 'paper';

const PAPER_CATEGORIES: { value: PaperCategory | 'All'; label: string }[] = [
  { value: 'All', label: 'All categories' },
  { value: 'IA_1', label: 'IA 1' },
  { value: 'IA_2', label: 'IA 2' },
  { value: 'SEMESTER_END', label: 'Semester end' },
];

const RESOURCE_TYPES: { value: ResourceType | 'All'; label: string }[] = [
  { value: 'All', label: 'All types' },
  { value: 'LECTURE_NOTES', label: 'Lecture notes' },
  { value: 'QUESTION_BANK', label: 'Question bank' },
  { value: 'LAB_MANUAL', label: 'Lab manual' },
  { value: 'SYLLABUS', label: 'Syllabus' },
  { value: 'MODEL_SOLUTION', label: 'Model solution' },
];

function moderationTone(status: ModerationStatus): 'success' | 'warning' | 'danger' {
  if (status === 'APPROVED') return 'success';
  return status === 'REJECTED' ? 'danger' : 'warning';
}

function defaultAcademicYear(): string {
  const year = new Date().getFullYear();
  return `${year}-${String(year + 1).slice(-2)}`;
}

function titleFromFilename(filename: string): string {
  return filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
}

export const IaPapersView: React.FC = () => {
  const { searchQuery } = useOutletContext<DashboardContextType>();
  const { user } = useAuth();
  const canUpload = user?.role === 'STUDENT' || user?.role === 'LECTURER';
  const isStudent = user?.role === 'STUDENT';

  const [uploadKind, setUploadKind] = useState<UploadKind>('notes');
  const [browseTab, setBrowseTab] = useState<UploadKind>('notes');

  const [papers, setPapers] = useState<PaperItem[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);

  const [semester, setSemester] = useState(
    String(user && 'semester' in user && user.semester ? user.semester : 'All')
  );
  const [subjectCode, setSubjectCode] = useState('All');
  const [category, setCategory] = useState<PaperCategory | 'All'>('All');
  const [resourceTypeFilter, setResourceTypeFilter] = useState<ResourceType | 'All'>('All');
  const [year, setYear] = useState('All');
  const [localSearch, setLocalSearch] = useState('');

  const [previewTarget, setPreviewTarget] = useState<PreviewFileTarget | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  // Shared upload state
  const [uploadSubject, setUploadSubject] = useState('');
  const [academicYear, setAcademicYear] = useState(defaultAcademicYear);
  const [file, setFile] = useState<File | null>(null);

  // Notes/resource-specific upload state
  const [noteType, setNoteType] = useState<ResourceType>('LECTURE_NOTES');
  const [noteTitle, setNoteTitle] = useState('');
  const [moduleNumber, setModuleNumber] = useState('');

  // Question paper-specific upload state
  const [uploadCategory, setUploadCategory] = useState<PaperCategory>('IA_1');
  const [maxMarks, setMaxMarks] = useState('');
  const [duration, setDuration] = useState('');

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const semNum = semester === 'All' ? undefined : Number(semester);
      const [papersRes, resourcesRes] = await Promise.all([
        papersApi.getPapers({
          semester: semNum,
          category,
          search: searchQuery.trim() || undefined,
        }),
        resourcesApi.getResources({
          semester: semNum,
          type: resourceTypeFilter,
          search: searchQuery.trim() || undefined,
        }),
      ]);
      setPapers(papersRes.papers);
      setResources(resourcesRes.resources);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load uploaded files.');
    } finally {
      setLoading(false);
    }
  }, [semester, category, resourceTypeFilter, searchQuery]);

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
    void loadFiles();
  }, [loadFiles]);

  const handleFileChange = (selected: File | null) => {
    setFile(selected);
    if (selected && !noteTitle.trim()) {
      setNoteTitle(titleFromFilename(selected.name));
    }
  };

  const filteredPapers = useMemo(() => {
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

  const filteredResources = useMemo(() => {
    const query = (localSearch || searchQuery).trim().toLowerCase();
    return resources.filter((resource) => {
      const matchesSubject = subjectCode === 'All' || resource.subjectCode === subjectCode;
      const matchesSearch =
        !query ||
        resource.title.toLowerCase().includes(query) ||
        resource.subjectName.toLowerCase().includes(query) ||
        resource.subjectCode.toLowerCase().includes(query) ||
        resource.type.toLowerCase().includes(query);
      return matchesSubject && matchesSearch;
    });
  }, [resources, searchQuery, localSearch, subjectCode]);

  const ownPapers = useMemo(
    () => papers.filter((paper) => paper.uploadedBy === user?.name),
    [papers, user?.name]
  );
  const ownResources = useMemo(
    () => resources.filter((resource) => resource.uploadedBy === user?.name),
    [resources, user?.name]
  );

  const hasActiveFilters =
    semester !== 'All' ||
    subjectCode !== 'All' ||
    category !== 'All' ||
    resourceTypeFilter !== 'All' ||
    year !== 'All' ||
    Boolean(localSearch.trim());

  const resetFilters = () => {
    setSemester('All');
    setSubjectCode('All');
    setCategory('All');
    setResourceTypeFilter('All');
    setYear('All');
    setLocalSearch('');
  };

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
      setToast({ message: 'Select a PDF or document file before uploading.', tone: 'error' });
      return;
    }

    setBusy(true);
    try {
      if (uploadKind === 'notes') {
        const resolvedTitle = noteTitle.trim() || titleFromFilename(file.name);
        if (resolvedTitle.length < 2) {
          setToast({ message: 'Title must be at least 2 characters.', tone: 'error' });
          setBusy(false);
          return;
        }
        const response = await resourcesApi.createResource(
          {
            title: resolvedTitle,
            subjectCode: uploadSubject,
            type: noteType,
            moduleNumber: moduleNumber ? Number(moduleNumber) : undefined,
            academicYear: academicYear.trim() || undefined,
          },
          file
        );
        setToast({ message: response.message, tone: 'success' });
        setBrowseTab('notes');
        setNoteTitle('');
        setModuleNumber('');
      } else {
        if (!academicYear.trim()) {
          setToast({ message: 'Academic year is required.', tone: 'error' });
          setBusy(false);
          return;
        }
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
        setBrowseTab('paper');
        setMaxMarks('');
        setDuration('');
      }

      setFile(null);
      await loadFiles();
    } catch (err) {
      setToast({
        message: err instanceof ApiError ? err.message : 'File upload failed.',
        tone: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const triggerDownload = async (id: string, url: string, filename: string) => {
    setDownloadingId(id);
    try {
      await downloadFileWithName(url, filename);
    } finally {
      setDownloadingId(null);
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
          <h1 className="text-2xl font-extrabold tracking-tight text-[#252532]">Upload File</h1>
          <p className="mt-1 text-xs sm:text-sm text-neutral-500">
            Upload any PDF of notes or question papers, and browse shared course files.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void loadFiles()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {canUpload && (
        <Card className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-[#252532]">
                <Upload className="h-4 w-4 text-[#7C51B0]" />
                Upload notes or question paper
              </h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                {isStudent
                  ? 'Student uploads go to lecturer moderation before appearing for everyone.'
                  : 'Lecturer uploads publish immediately to the repository.'}
              </p>
            </div>
            <Tabs<UploadKind>
              ariaLabel="Select upload file type"
              value={uploadKind}
              onChange={setUploadKind}
              items={[
                { id: 'notes', label: 'Notes / Study Material' },
                { id: 'paper', label: 'Question Paper' },
              ]}
            />
          </div>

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

            {uploadKind === 'notes' ? (
              <>
                <Select
                  label="Material type"
                  value={noteType}
                  onChange={(event) => setNoteType(event.target.value as ResourceType)}
                  options={RESOURCE_TYPES.filter((option) => option.value !== 'All')}
                />
                <Input
                  label="Title"
                  value={noteTitle}
                  onChange={(event) => setNoteTitle(event.target.value)}
                  placeholder="e.g. Module 1 DBMS Normalization Notes"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Module number (optional)"
                    type="number"
                    min={1}
                    max={5}
                    value={moduleNumber}
                    onChange={(event) => setModuleNumber(event.target.value)}
                    placeholder="1 to 5"
                  />
                  <Input
                    label="Academic year (optional)"
                    value={academicYear}
                    onChange={(event) => setAcademicYear(event.target.value)}
                    placeholder="2026-27"
                  />
                </div>
              </>
            ) : (
              <>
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                </div>
              </>
            )}

            <div className="md:col-span-2">
              <UploadFileField file={file} onChange={handleFileChange} disabled={busy} />
            </div>
            <div className="md:col-span-2">
              <Button type="submit" loading={busy} disabled={!subjects.length || !file}>
                <Upload className="h-3.5 w-3.5" />
                {uploadKind === 'notes' ? 'Upload notes' : 'Upload question paper'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {canUpload && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-[#252532]">My uploads</h2>
          {ownResources.length > 0 || ownPapers.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {ownResources.map((resource) => (
                <NoteCard
                  key={`own-res-${resource.id}`}
                  resource={resource}
                  onPreview={setPreviewTarget}
                  downloading={downloadingId === resource.id}
                  onDownload={(r) =>
                    void triggerDownload(r.id, r.downloadUrl, `${r.subjectCode}_${r.title}`)
                  }
                />
              ))}
              {ownPapers.map((paper) => (
                <PaperCard
                  key={`own-paper-${paper.id}`}
                  paper={paper}
                  onPreview={setPreviewTarget}
                  downloading={downloadingId === paper.id}
                  onDownload={(p) =>
                    p.fileUrl &&
                    void triggerDownload(
                      p.id,
                      p.fileUrl,
                      `${p.subjectCode}_${p.category}_${p.academicYear}`
                    )
                  }
                />
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-[#E8DDF5] bg-white p-4 text-xs text-neutral-500">
              No uploaded notes or question papers are visible yet.
            </p>
          )}
        </section>
      )}

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#252532]">Uploaded files repository</h2>
          <Tabs<UploadKind>
            ariaLabel="Browse uploaded files"
            value={browseTab}
            onChange={setBrowseTab}
            items={[
              { id: 'notes', label: `Notes & Materials (${filteredResources.length})` },
              { id: 'paper', label: `Question Papers (${filteredPapers.length})` },
            ]}
          />
        </div>

        <Card className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Select
              aria-label="Filter files by semester"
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
              aria-label="Filter files by subject"
              value={subjectCode}
              onChange={(event) => setSubjectCode(event.target.value)}
              options={subjectOptions}
            />
            {browseTab === 'notes' ? (
              <Select
                aria-label="Filter notes by type"
                value={resourceTypeFilter}
                onChange={(event) => setResourceTypeFilter(event.target.value as ResourceType | 'All')}
                options={RESOURCE_TYPES}
              />
            ) : (
              <Select
                aria-label="Filter papers by category"
                value={category}
                onChange={(event) => setCategory(event.target.value as PaperCategory | 'All')}
                options={PAPER_CATEGORIES}
              />
            )}
            {browseTab === 'paper' ? (
              <Select
                aria-label="Filter papers by year"
                value={year}
                onChange={(event) => setYear(event.target.value)}
                options={[
                  { value: 'All', label: 'All years' },
                  ...years.map((item) => ({ value: item, label: item })),
                ]}
              />
            ) : (
              <div className="flex items-center text-xs text-neutral-500 px-1">
                PDF, DOCX, PPTX, ZIP supported
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <Input
                aria-label="Search uploaded files"
                value={localSearch}
                onChange={(event) => setLocalSearch(event.target.value)}
                placeholder="Search by title, subject code (e.g. BCS501), subject name, or year..."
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
            title="Could not load files"
            description={error}
            action={
              <Button size="sm" onClick={() => void loadFiles()}>
                Try again
              </Button>
            }
          />
        ) : browseTab === 'notes' ? (
          filteredResources.length ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredResources.map((resource) => (
                <NoteCard
                  key={resource.id}
                  resource={resource}
                  onPreview={setPreviewTarget}
                  downloading={downloadingId === resource.id}
                  onDownload={(r) =>
                    void triggerDownload(r.id, r.downloadUrl, `${r.subjectCode}_${r.title}`)
                  }
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="No notes or materials found"
              description="Upload a PDF above or adjust your filters."
              action={
                hasActiveFilters ? (
                  <Button size="sm" onClick={resetFilters}>
                    Show all semesters &amp; files
                  </Button>
                ) : undefined
              }
            />
          )
        ) : filteredPapers.length ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredPapers.map((paper) => (
              <PaperCard
                key={paper.id}
                paper={paper}
                onPreview={setPreviewTarget}
                downloading={downloadingId === paper.id}
                onDownload={(p) =>
                  p.fileUrl &&
                  void triggerDownload(
                    p.id,
                    p.fileUrl,
                    `${p.subjectCode}_${p.category}_${p.academicYear}`
                  )
                }
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title="No question papers found"
            description="Upload a question paper PDF above or adjust your filters."
            action={
              hasActiveFilters ? (
                <Button size="sm" onClick={resetFilters}>
                  Show all semesters &amp; papers
                </Button>
              ) : undefined
            }
          />
        )}
      </div>

      <FilePreviewModal file={previewTarget} onClose={() => setPreviewTarget(null)} />
      <Toast
        message={toast?.message || null}
        tone={toast?.tone}
        onClose={() => setToast(null)}
      />
    </div>
  );
};

interface FileCardActionsProps {
  onPreview: () => void;
  onDownload: () => void;
  downloading?: boolean;
}

const FileCardActions: React.FC<FileCardActionsProps> = ({
  onPreview,
  onDownload,
  downloading,
}) => (
  <div className="flex flex-wrap items-center gap-2">
    <Button size="sm" onClick={onPreview}>
      <Eye className="h-3.5 w-3.5" />
      Preview PDF
    </Button>
    <Button variant="secondary" size="sm" loading={downloading} onClick={onDownload}>
      <Download className="h-3.5 w-3.5" />
      Download
    </Button>
  </div>
);

const NoteCard: React.FC<{
  resource: ResourceItem;
  onPreview: (target: PreviewFileTarget) => void;
  onDownload: (resource: ResourceItem) => void;
  downloading?: boolean;
}> = ({ resource, onPreview, onDownload, downloading }) => {
  const typeLabel =
    RESOURCE_TYPES.find((item) => item.value === resource.type)?.label || resource.type;
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill tone="info" label={typeLabel} />
          <StatusPill
            tone={moderationTone(resource.status)}
            label={resource.status.charAt(0) + resource.status.slice(1).toLowerCase()}
          />
        </div>
        <span className="text-[11px] text-neutral-500">
          {resource.format} · {resource.fileSize}
        </span>
      </div>
      <div>
        <h3 className="font-bold text-[#252532]">{resource.title}</h3>
        <p className="text-xs text-neutral-500">
          {resource.subjectCode} · {resource.subjectName} · Semester {resource.semester}
          {resource.moduleNumber ? ` · Module ${resource.moduleNumber}` : ''}
        </p>
      </div>
      <p className="text-xs text-neutral-600">
        Uploaded by {resource.uploadedBy} · {resource.uploadDate}
      </p>
      {resource.downloadUrl && (
        <FileCardActions
          downloading={downloading}
          onPreview={() =>
            onPreview({
              title: resource.title,
              subtitle: `${resource.subjectCode} · Semester ${resource.semester} · ${typeLabel}`,
              url: resource.downloadUrl,
              filename: `${resource.subjectCode}_${resource.title}`,
            })
          }
          onDownload={() => onDownload(resource)}
        />
      )}
    </Card>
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
      <FileCardActions
        downloading={downloading}
        onPreview={() =>
          onPreview({
            title: `${paper.subjectName} (${paper.category.replaceAll('_', ' ')})`,
            subtitle: `${paper.subjectCode} · Semester ${paper.semester} · ${paper.academicYear}`,
            url: paper.fileUrl!,
            filename: `${paper.subjectCode}_${paper.category}_${paper.academicYear}`,
          })
        }
        onDownload={() => onDownload(paper)}
      />
    )}
  </Card>
);
