import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { AlertCircle, BookOpen, Download, Eye, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { resourcesApi, subjectsApi, ApiError } from '../services/api';
import type { ResourceItem, ResourceType, SubjectItem } from '../types/api';
import type { DashboardContextType } from './DashboardLayout';
import {
  FilePreviewModal,
  downloadFileWithName,
  type PreviewFileTarget,
} from '../components/FilePreviewModal';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusPill } from '../components/ui/StatusPill';
import { useAuth } from '../context/AuthContext';

const RESOURCE_TYPES: { value: ResourceType | 'All'; label: string }[] = [
  { value: 'All', label: 'All types' },
  { value: 'LECTURE_NOTES', label: 'Lecture notes' },
  { value: 'QUESTION_BANK', label: 'Question bank' },
  { value: 'LAB_MANUAL', label: 'Lab manual' },
  { value: 'SYLLABUS', label: 'Syllabus' },
  { value: 'MODEL_SOLUTION', label: 'Model solution' },
];

export const ResourcesView: React.FC = () => {
  const { searchQuery } = useOutletContext<DashboardContextType>();
  const { user } = useAuth();
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [semester, setSemester] = useState(
    String(user && 'semester' in user && user.semester ? user.semester : 'All')
  );
  const [subjectCode, setSubjectCode] = useState('All');
  const [type, setType] = useState<ResourceType | 'All'>('All');
  const [moduleFilter, setModuleFilter] = useState('All');
  const [localSearch, setLocalSearch] = useState('');
  const [previewTarget, setPreviewTarget] = useState<PreviewFileTarget | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadResources = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await resourcesApi.getResources({
        semester: semester === 'All' ? undefined : Number(semester),
        type,
      });
      setResources(result.resources);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load resources.');
    } finally {
      setLoading(false);
    }
  }, [semester, type]);

  useEffect(() => {
    void subjectsApi
      .getSubjects()
      .then(({ subjects: loadedSubjects }) => setSubjects(loadedSubjects))
      .catch((err: unknown) =>
        setError(err instanceof ApiError ? err.message : 'Unable to load subjects.')
      );
  }, []);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  const filtered = useMemo(
    () =>
      resources.filter((resource) => {
        const query = (localSearch || searchQuery).trim().toLowerCase();
        const matchesModule =
          moduleFilter === 'All' || String(resource.moduleNumber ?? '') === moduleFilter;
        const matchesQuery =
          !query ||
          resource.title.toLowerCase().includes(query) ||
          resource.subjectCode.toLowerCase().includes(query) ||
          resource.subjectName.toLowerCase().includes(query) ||
          (resource.previewSnippet || '').toLowerCase().includes(query);
        return (
          (subjectCode === 'All' || resource.subjectCode === subjectCode) &&
          matchesModule &&
          matchesQuery
        );
      }),
    [resources, searchQuery, localSearch, subjectCode, moduleFilter]
  );

  const hasActiveFilters =
    semester !== 'All' ||
    subjectCode !== 'All' ||
    type !== 'All' ||
    moduleFilter !== 'All' ||
    Boolean(localSearch.trim());

  const resetFilters = () => {
    setSemester('All');
    setSubjectCode('All');
    setType('All');
    setModuleFilter('All');
    setLocalSearch('');
  };

  const subjectOptions = [
    { value: 'All', label: 'All subjects' },
    ...subjects
      .filter((subject) => semester === 'All' || subject.semester === Number(semester))
      .map((subject) => ({ value: subject.code, label: `${subject.code} · ${subject.name}` })),
  ];

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#252532]">Academic Resources</h1>
          <p className="mt-1 text-xs sm:text-sm text-neutral-500">
            Browse and open verified study materials.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void loadResources()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      <Card className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Select
            aria-label="Filter by semester"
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
            aria-label="Filter by subject"
            value={subjectCode}
            onChange={(event) => setSubjectCode(event.target.value)}
            options={subjectOptions}
          />
          <Select
            aria-label="Filter by resource type"
            value={type}
            onChange={(event) => setType(event.target.value as ResourceType | 'All')}
            options={RESOURCE_TYPES}
          />
          <Select
            aria-label="Filter by module"
            value={moduleFilter}
            onChange={(event) => setModuleFilter(event.target.value)}
            options={[
              { value: 'All', label: 'All modules' },
              ...[1, 2, 3, 4, 5].map((m) => ({ value: String(m), label: `Module ${m}` })),
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <Input
              aria-label="Search resources"
              value={localSearch}
              onChange={(event) => setLocalSearch(event.target.value)}
              placeholder="Search by title, subject code (e.g. BCS503), or topic..."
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
          title="Could not load resources"
          description={error}
          action={<Button size="sm" onClick={() => void loadResources()}>Try again</Button>}
        />
      ) : filtered.length ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filtered.map((resource) => {
            const fileUrl = resource.downloadUrl;
            const typeLabel = RESOURCE_TYPES.find((item) => item.value === resource.type)?.label || resource.type;
            return (
              <Card key={resource.id} className="flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill tone="info" label={typeLabel} />
                    {resource.status === 'PENDING' && (
                      <StatusPill tone="warning" label="Pending" />
                    )}
                    <span className="text-[11px] text-neutral-500">
                      {resource.format} · {resource.fileSize}
                    </span>
                  </div>
                  <h2 className="font-bold text-[#252532]">{resource.title}</h2>
                  <p className="text-xs text-neutral-600">
                    {resource.subjectName} ({resource.subjectCode}) · Semester {resource.semester}
                  </p>
                  {resource.previewSnippet && (
                    <p className="text-xs leading-relaxed text-neutral-500">{resource.previewSnippet}</p>
                  )}
                  <p className="text-[11px] text-neutral-500">
                    Uploaded by {resource.uploadedBy} · {resource.uploadDate}
                  </p>
                </div>
                {fileUrl ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() =>
                        setPreviewTarget({
                          title: resource.title,
                          subtitle: `${resource.subjectCode} · ${resource.subjectName} · Semester ${resource.semester}`,
                          url: fileUrl,
                          filename: `${resource.subjectCode}_${resource.title}`,
                        })
                      }
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Preview PDF
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={downloadingId === resource.id}
                      onClick={async () => {
                        setDownloadingId(resource.id);
                        try {
                          await downloadFileWithName(
                            fileUrl,
                            `${resource.subjectCode}_${resource.title}`
                          );
                        } finally {
                          setDownloadingId(null);
                        }
                      }}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </Button>
                  </div>
                ) : (
                  <p className="text-xs text-neutral-500">The file is not available.</p>
                )}
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No resources found"
          description="Try changing the semester, subject, type, or search text."
          action={
            hasActiveFilters ? (
              <Button size="sm" onClick={resetFilters}>
                Show all semesters & resources
              </Button>
            ) : undefined
          }
        />
      )}
      <FilePreviewModal file={previewTarget} onClose={() => setPreviewTarget(null)} />
    </div>
  );
};
