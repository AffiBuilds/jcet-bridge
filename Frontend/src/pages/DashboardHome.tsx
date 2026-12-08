import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  CalendarDays,
  FileText,
  Lightbulb,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { academicsApi, announcementsApi, calendarApi, ApiError } from '../services/api';
import type { AcademicCalendarEvent, AnnouncementItem, IaScoreRecord } from '../types/api';
import {
  formatAcademicDate,
  getTodayInKolkata,
  getUpcomingCalendarEvents,
  isPublishedCalendarSemester,
} from '../utils/academicCalendar';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusPill } from '../components/ui/StatusPill';

interface DailyThought {
  quote: string;
  author: string;
  tip: string;
}

const DAILY_THOUGHTS: DailyThought[] = [
  {
    quote: 'First, solve the problem. Then, write the code.',
    author: 'John Johnson',
    tip: 'Sketch your data flow or pseudocode on paper for 5 minutes before opening the editor.',
  },
  {
    quote: 'The only way to learn a new programming language is by writing programs in it.',
    author: 'Dennis Ritchie',
    tip: 'Build one small working example from today’s lecture notes instead of only re-reading slides.',
  },
  {
    quote: 'Simplicity is prerequisite for reliability.',
    author: 'Edsger W. Dijkstra',
    tip: 'Break large assignments into small, testable functions and verify each step early.',
  },
  {
    quote: 'An investment in knowledge pays the best interest.',
    author: 'Benjamin Franklin',
    tip: 'Spend 20 focused minutes reviewing one module from Resources before tomorrow’s class.',
  },
  {
    quote: 'Talk is cheap. Show me the code.',
    author: 'Linus Torvalds',
    tip: 'Turn theory concepts into short lab experiments to lock in how they behave in practice.',
  },
  {
    quote: 'Make it work, make it right, make it fast.',
    author: 'Kent Beck',
    tip: 'Get a clean baseline solution working first, then refine edge cases and performance.',
  },
  {
    quote: 'Knowledge is of no value unless you put it into practice.',
    author: 'Anton Chekhov',
    tip: 'Try solving two past IA questions under a timer and check gaps with Ask AI.',
  },
  {
    quote: 'Consistency beats intensity when building mastery.',
    author: 'Engineering Study Habit',
    tip: 'Reviewing one topic a day prevents last-minute cramming before internal assessments.',
  },
];

function getDayOfYearIndex(total: number): number {
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 0);
  const diffDays = Math.floor((now.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24));
  return Math.abs(diffDays) % total;
}

export const DashboardHome: React.FC = () => {
  const { user } = useAuth();
  const isStudent = user?.role === 'STUDENT';

  const [thoughtIndex, setThoughtIndex] = useState(() => getDayOfYearIndex(DAILY_THOUGHTS.length));
  const [iaScores, setIaScores] = useState<IaScoreRecord[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<AcademicCalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const announcementsPromise = announcementsApi.getAnnouncements();
      if (isStudent) {
        const [iaRes, annRes, calendarRes] = await Promise.all([
          academicsApi.getIaScores(),
          announcementsPromise,
          calendarApi.getAcademicCalendar(),
        ]);
        setIaScores(iaRes.iaScores);
        setAnnouncements(annRes.announcements);
        setCalendarEvents(calendarRes.events);
      } else {
        const [annRes, calendarRes] = await Promise.all([
          announcementsPromise,
          calendarApi.getAcademicCalendar(),
        ]);
        setIaScores([]);
        setAnnouncements(annRes.announcements);
        setCalendarEvents(calendarRes.events);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Unable to load dashboard data.'
      );
    } finally {
      setLoading(false);
    }
  }, [isStudent]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-20 w-full rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Skeleton className="h-40 w-full rounded-2xl" />
          <Skeleton className="h-40 w-full rounded-2xl" />
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-56 w-full rounded-2xl" />
      </div>
    );
  }

  if (errorMsg) {
    return (
      <EmptyState
        icon={<AlertCircle className="w-5 h-5" />}
        title="Could not load dashboard"
        description={errorMsg}
        action={
          <Button variant="primary" size="sm" onClick={() => void loadDashboard()}>
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </Button>
        }
      />
    );
  }

  const currentThought = DAILY_THOUGHTS[thoughtIndex % DAILY_THOUGHTS.length];
  const latestAnnouncements = announcements.slice(0, 5);
  const quickActions = [
    { label: 'Resources', to: '/dashboard/resources', roles: ['STUDENT', 'LECTURER', 'LIBRARIAN'] },
    { label: 'Upload file', to: '/dashboard/papers', roles: ['STUDENT', 'LECTURER', 'LIBRARIAN'] },
    { label: 'Assignments', to: '/dashboard/assignments', roles: ['STUDENT', 'LECTURER'] },
    { label: 'Upload resource', to: '/dashboard/resources/upload', roles: ['LECTURER'] },
    { label: 'Moderation', to: '/dashboard/moderation', roles: ['LECTURER'] },
    { label: 'Track record', to: '/dashboard/track-record', roles: ['STUDENT'] },
    { label: 'Announcements', to: '/dashboard/announcements', roles: ['STUDENT', 'LECTURER', 'LIBRARIAN'] },
    { label: 'Settings', to: '/dashboard/settings', roles: ['STUDENT', 'LECTURER', 'LIBRARIAN'] },
  ].filter((action) => user && action.roles.includes(user.role));
  const calendarSemester =
    user?.role === 'STUDENT' && isPublishedCalendarSemester(user.semester)
      ? user.semester
      : 'all';
  const upcomingDates = getUpcomingCalendarEvents(
    calendarEvents,
    calendarSemester,
    getTodayInKolkata(),
    5
  );

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-3xl border border-[#E8DDF5] bg-gradient-to-br from-white via-[#F8F7FB] to-[#E8DDF5] dark:from-[#1E1D2B] dark:via-[#1B1929] dark:to-[#2C2344] p-5 shadow-xs sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="flex min-w-0 items-center gap-4">
            <img
              src="/jcet-official-logo.png"
              alt="JCET logo"
              className="h-14 w-14 shrink-0 object-contain sm:h-16 sm:w-16"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#7C51B0]">
                Jain College of Engineering &amp; Technology, Hubballi
              </p>
              <h1 className="mt-1 text-xl font-extrabold tracking-tight text-[#252532] sm:text-2xl">
                Welcome back, {user?.name}
              </h1>
              <p className="mt-1 text-xs text-neutral-600">
                ID <span className="font-mono font-semibold">{user?.idNumber}</span>
                {user && 'semester' in user && user.semester ? ` · Semester ${user.semester}` : ''}
                {user && 'section' in user && user.section ? ` · Section ${user.section}` : ''}
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void loadDashboard()}>
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </Button>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {quickActions.map((action) => (
            <Link
              key={action.to}
              to={action.to}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8B4E8] bg-white/80 px-3 py-2 text-xs font-semibold text-[#4A2E73] transition-colors hover:bg-white"
            >
              {action.label === 'Assignments' ? (
                <FileText className="h-3.5 w-3.5" />
              ) : action.label === 'Upload resource' || action.label === 'Upload file' ? (
                <Upload className="h-3.5 w-3.5" />
              ) : null}
              {action.label}
            </Link>
          ))}
        </div>
      </section>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-[#7C51B0]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#252532]">Upcoming dates</h2>
          </div>
          <Link
            to="/dashboard/calendar"
            className="text-xs font-semibold text-[#7C51B0] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C51B0]"
          >
            View academic calendar
          </Link>
        </div>
        {upcomingDates.length > 0 ? (
          <ul className="divide-y divide-[#E8DDF5]">
            {upcomingDates.map((event) => (
              <li
                key={event.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <span className="min-w-0 flex-1 text-sm font-semibold text-[#252532]">
                  {event.title}
                </span>
                <time
                  dateTime={event.startDate}
                  className="text-xs font-medium text-neutral-600 dark:text-neutral-300"
                >
                  {formatAcademicDate(event.startDate)}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-neutral-600 dark:text-neutral-300">
            No upcoming dates for this selection.
          </p>
        )}
      </Card>

      {isStudent && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-5 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Lightbulb className="w-4 h-4 text-[#7C51B0]" />
                  <h2 className="text-sm font-bold text-[#252532]">Thought of the Day</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setThoughtIndex((idx) => (idx + 1) % DAILY_THOUGHTS.length)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E8DDF5] bg-[#F8F7FB] px-2.5 py-1 text-[11px] font-semibold text-[#4A2E73] transition-colors hover:bg-[#E8DDF5]"
                >
                  <RefreshCw className="h-3 w-3" />
                  Next
                </button>
              </div>

              <blockquote className="rounded-2xl border border-[#E8DDF5] bg-[#F8F7FB] p-4 space-y-2">
                <p className="text-sm font-semibold leading-relaxed text-[#252532]">
                  “{currentThought.quote}”
                </p>
                <footer className="text-xs font-medium text-[#7C51B0]">
                  — {currentThought.author}
                </footer>
              </blockquote>

              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  Daily Study Focus
                </p>
                <p className="text-xs leading-relaxed text-neutral-600">{currentThought.tip}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E8DDF5]">
              <Link
                to="/dashboard/ai"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7C51B0] hover:underline"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Ask AI Tutor
              </Link>
              <Link
                to="/dashboard/track-record"
                className="text-xs font-semibold text-[#7C51B0] hover:underline"
              >
                View full track record →
              </Link>
            </div>
          </Card>

          <Card className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#7C51B0]" />
                <h2 className="text-sm font-bold text-[#252532]">IA Scores</h2>
              </div>
              <Link
                to="/dashboard/track-record"
                className="text-xs font-semibold text-[#7C51B0] hover:underline"
              >
                Details
              </Link>
            </div>

            {iaScores.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E8DDF5] text-neutral-500">
                      <th className="py-2 pr-4 font-semibold">Subject</th>
                      <th className="py-2 pr-4 font-semibold">IA-1</th>
                      <th className="py-2 font-semibold">IA-2</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8DDF5]">
                    {iaScores.map((row) => (
                      <tr key={row.id}>
                        <td className="py-2.5 pr-4 font-mono font-semibold text-[#252532]">
                          {row.subjectCode}
                        </td>
                        <td className="py-2.5 pr-4 font-mono">
                          {row.ia1 !== null ? row.ia1 : '—'}
                        </td>
                        <td className="py-2.5 font-mono">
                          {row.ia2 !== null ? row.ia2 : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-neutral-500 py-2">
                No IA scores recorded yet.
              </p>
            )}
          </Card>
        </div>
      )}

      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#7C51B0]" />
            <h2 className="text-sm font-bold text-[#252532]">Latest Announcements</h2>
          </div>
          <Link
            to="/dashboard/announcements"
            className="text-xs font-semibold text-[#7C51B0] hover:underline"
          >
            View all
          </Link>
        </div>

        {latestAnnouncements.length > 0 ? (
          <div className="divide-y divide-[#E8DDF5]">
            {latestAnnouncements.map((item) => (
              <div key={item.id} className="py-3 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#252532]">{item.title}</span>
                    <Badge tone="purple">{item.category}</Badge>
                    {item.isUrgent && <StatusPill tone="warning" label="Urgent" />}
                    {item.isPinned && <StatusPill tone="info" label="Pinned" />}
                  </div>
                  <span className="text-[11px] text-neutral-500">{item.date}</span>
                </div>
                <p className="text-xs text-neutral-600 line-clamp-2">{item.content}</p>
                <p className="text-[11px] text-neutral-500">By {item.author}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-neutral-500 py-2">
            No announcements published yet.
          </p>
        )}
      </Card>
    </div>
  );
};
