import React, { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { AlertCircle, Search } from 'lucide-react';
import {
  academicsApi,
  announcementsApi,
  assignmentsApi,
  libraryApi,
  papersApi,
  resourcesApi,
  subjectsApi,
  ApiError,
} from '../services/api';
import type { DashboardContextType } from './DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import type {
  AnnouncementItem,
  AssignmentItem,
  AttendanceRecord,
  IaScoreRecord,
  LibraryBook,
  PaperItem,
  ResourceItem,
  SubjectItem,
} from '../types/api';

interface SearchResult {
  id: string;
  title: string;
  detail: string;
  href: string;
  kind: string;
}

interface SearchResults {
  resources: ResourceItem[];
  papers: PaperItem[];
  subjects: SubjectItem[];
  announcements: AnnouncementItem[];
  assignments: AssignmentItem[];
  attendance: AttendanceRecord[];
  iaScores: IaScoreRecord[];
  books: LibraryBook[];
}

interface SearchFailure {
  source: string;
  message: string;
}

const EMPTY_RESULTS: SearchResults = {
  resources: [],
  papers: [],
  subjects: [],
  announcements: [],
  assignments: [],
  attendance: [],
  iaScores: [],
  books: [],
};

function includesQuery(query: string, ...values: Array<string | null | undefined>): boolean {
  const normalizedQuery = query.toLowerCase();
  return values.some((value) => value?.toLowerCase().includes(normalizedQuery));
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Unable to load these results.';
}

export const SearchResultsView: React.FC = () => {
  const { searchQuery, setSearchQuery } = useOutletContext<DashboardContextType>();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const query = (searchParams.get('q') || '').trim();
  const [results, setResults] = useState<SearchResults>(EMPTY_RESULTS);
  const [failures, setFailures] = useState<SearchFailure[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setSearchQuery(query);
  }, [query, setSearchQuery]);

  useEffect(() => {
    if (!query) {
      setResults(EMPTY_RESULTS);
      setFailures([]);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);

    const fetchSource = async <T,>(
      source: string,
      fetch: () => Promise<T>,
      onSuccess: (value: T) => void
    ): Promise<void> => {
      try {
        const value = await fetch();
        if (active) onSuccess(value);
      } catch (error) {
        if (active) {
          setFailures((current) => [...current, { source, message: errorMessage(error) }]);
        }
      }
    };

    setResults(EMPTY_RESULTS);
    setFailures([]);

    const requests = [
      fetchSource('Resources', () => resourcesApi.getResources({ search: query }), (response) =>
        setResults((current) => ({ ...current, resources: response.resources }))
      ),
      fetchSource('Past papers', () => papersApi.getPapers({ search: query }), (response) =>
        setResults((current) => ({ ...current, papers: response.papers }))
      ),
      fetchSource('Subjects', () => subjectsApi.getSubjects(), (response) =>
        setResults((current) => ({
          ...current,
          subjects: response.subjects.filter((subject) =>
            includesQuery(query, subject.code, subject.name)
          ),
        }))
      ),
      fetchSource('Announcements', () => announcementsApi.getAnnouncements(), (response) =>
        setResults((current) => ({
          ...current,
          announcements: response.announcements.filter((announcement) =>
            includesQuery(
              query,
              announcement.title,
              announcement.category,
              announcement.author,
              announcement.content
            )
          ),
        }))
      ),
    ];

    if (user?.role === 'STUDENT' || user?.role === 'LECTURER') {
      requests.push(
        fetchSource('Assignments', () => assignmentsApi.getAssignments(), (response) =>
          setResults((current) => ({
            ...current,
            assignments: response.assignments.filter((assignment) =>
              includesQuery(
                query,
                assignment.title,
                assignment.subjectCode,
                assignment.subjectName,
                assignment.professor,
                assignment.description
              )
            ),
          }))
        )
      );
    }

    if (user?.role === 'STUDENT') {
      requests.push(
        fetchSource('Attendance', () => academicsApi.getAttendance(), (response) =>
          setResults((current) => ({
            ...current,
            attendance: response.records.filter((record) =>
              includesQuery(query, record.subjectCode)
            ),
          }))
        ),
        fetchSource('IA scores', () => academicsApi.getIaScores(), (response) =>
          setResults((current) => ({
            ...current,
            iaScores: response.iaScores.filter((score) =>
              includesQuery(query, score.subjectCode)
            ),
          }))
        ),
        fetchSource('Library books', () => libraryApi.getBooks({ search: query, limit: 50 }), (response) =>
          setResults((current) => ({ ...current, books: response.books }))
        )
      );
    }

    void Promise.all(requests).finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [query, user?.role]);

  const sections = useMemo(() => {
    const matches = (values: Array<string | null | undefined>) =>
      includesQuery(query, ...values);

    const items: SearchResult[] = [
      ...results.subjects.map((subject) => ({
        id: `subject-${subject.code}`,
        kind: 'Subject',
        title: `${subject.code} · ${subject.name}`,
        detail: `Semester ${subject.semester}`,
        href: '/dashboard/resources',
      })),
      ...results.resources.map((resource) => ({
        id: `resource-${resource.id}`,
        kind: 'Study resource',
        title: resource.title,
        detail: `${resource.subjectCode} · ${resource.subjectName} · Semester ${resource.semester}`,
        href: '/dashboard/resources',
      })),
      ...results.papers.map((paper) => ({
        id: `paper-${paper.id}`,
        kind: 'Past paper',
        title: `${paper.category.replace(/_/g, ' ')} · ${paper.academicYear}`,
        detail: `${paper.subjectCode} · ${paper.subjectName} · Semester ${paper.semester}`,
        href: '/dashboard/papers',
      })),
      ...results.assignments.map((assignment) => ({
        id: `assignment-${assignment.id}`,
        kind: 'Assignment',
        title: assignment.title,
        detail: `${assignment.subjectCode} · ${assignment.subjectName}`,
        href: '/dashboard/assignments',
      })),
      ...results.attendance.map((record) => ({
        id: `attendance-${record.id}`,
        kind: 'Attendance',
        title: `${record.subjectCode} · ${record.percentage}% attendance`,
        detail: `${record.attended} of ${record.total} classes attended`,
        href: '/dashboard/track-record',
      })),
      ...results.iaScores.map((score) => ({
        id: `ia-${score.id}`,
        kind: 'IA scores',
        title: score.subjectCode,
        detail: `IA-1: ${score.ia1 ?? '—'} · IA-2: ${score.ia2 ?? '—'}`,
        href: '/dashboard/track-record',
      })),
      ...results.announcements.map((announcement) => ({
        id: `announcement-${announcement.id}`,
        kind: 'Announcement',
        title: announcement.title,
        detail: `${announcement.category} · ${announcement.author}`,
        href: '/dashboard/announcements',
      })),
      ...results.books.map((book) => ({
        id: `book-${book.id}`,
        kind: 'Library book',
        title: book.title,
        detail: `${book.author} · ${book.category}`,
        href: '/dashboard/library',
      })),
    ];

    return items.filter((item) => matches([item.title, item.detail, item.kind]));
  }, [query, results]);

  const hasResults = sections.length > 0;

  if (!query) {
    return (
      <EmptyState
        icon={<Search className="h-5 w-5" />}
        title="Search the dashboard"
        description="Enter a subject code or keyword in the search bar and press Enter."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#252532]">Search results</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Results for <span className="font-semibold text-[#4A2E73]">{query}</span>
          {searchQuery !== query && ' · Search again from the header'}
        </p>
      </div>

      {failures.length > 0 && (
        <div className="space-y-2" role="alert">
          {failures.map((failure) => (
            <div
              key={failure.source}
              className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{failure.source}: {failure.message}</span>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
      ) : hasResults ? (
        <>
          <p className="text-xs font-semibold text-neutral-500">
            {sections.length} result{sections.length === 1 ? '' : 's'}
          </p>
          <div className="space-y-3">
            {sections.map((result) => (
              <Link
                key={result.id}
                to={result.href}
                className="block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C51B0]"
              >
                <Card className="transition-colors hover:border-[#C8B4E8]">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#7C51B0]">
                    {result.kind}
                  </p>
                  <h2 className="mt-1 text-sm font-bold text-[#252532]">{result.title}</h2>
                  <p className="mt-1 text-xs text-neutral-500">{result.detail}</p>
                </Card>
              </Link>
            ))}
          </div>
        </>
      ) : failures.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="No results found"
          description={`No dashboard content matched "${query}". Try another subject code or keyword.`}
        />
      ) : null}
    </div>
  );
};
