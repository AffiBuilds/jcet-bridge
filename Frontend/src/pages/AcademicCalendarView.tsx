import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Building2,
  CalendarDays,
  CalendarRange,
  Check,
  ClipboardCheck,
  ClipboardList,
  Download,
  ExternalLink,
  FileText,
  Flag,
  GraduationCap,
  Pin,
  RefreshCw,
  Users,
  Briefcase,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { calendarApi, ApiError } from '../services/api';
import type {
  AcademicCalendarEvent,
  AcademicCalendarResponse,
  CalendarCategory,
} from '../types/api';
import {
  daysBetweenCalendarDates,
  formatAcademicDate,
  formatAcademicDateRange,
  getCalendarEventTiming,
  getTodayInKolkata,
  isPublishedCalendarSemester,
  type CalendarSemesterFilter,
} from '../utils/academicCalendar';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

interface CategoryOption {
  category: CalendarCategory;
  label: string;
  icon: LucideIcon;
  tagClasses: string;
}

const CATEGORY_OPTIONS: CategoryOption[] = [
  {
    category: 'HOLIDAY',
    label: 'Holiday',
    icon: Flag,
    tagClasses: 'bg-[#FFF1CC] text-[#663C00] dark:bg-[#4B3B19] dark:text-[#FFDF74]',
  },
  {
    category: 'SEMESTER',
    label: 'Semester',
    icon: GraduationCap,
    tagClasses: 'bg-[#EFE6FF] text-[#402060] dark:bg-[#322348] dark:text-[#EADCFF]',
  },
  {
    category: 'INTERNAL_ASSESSMENT',
    label: 'Internal assessment',
    icon: ClipboardCheck,
    tagClasses: 'bg-[#FFEADB] text-[#773A08] dark:bg-[#4C2B17] dark:text-[#FFD2AD]',
  },
  {
    category: 'EXAM',
    label: 'Exams',
    icon: FileText,
    tagClasses: 'bg-[#FFE2E2] text-[#7F1D1D] dark:bg-[#4A2024] dark:text-[#FFC9CB]',
  },
  {
    category: 'ASSIGNMENT',
    label: 'Assignment',
    icon: ClipboardList,
    tagClasses: 'bg-[#E4F0FF] text-[#123C73] dark:bg-[#1D3654] dark:text-[#C4DEFF]',
  },
  {
    category: 'PROJECT_REVIEW',
    label: 'Project review',
    icon: BookOpen,
    tagClasses: 'bg-[#E1F3E8] text-[#1C5535] dark:bg-[#1E3C2D] dark:text-[#BDE8CC]',
  },
  {
    category: 'TRAINING',
    label: 'Training',
    icon: Briefcase,
    tagClasses: 'bg-[#DFF5F4] text-[#155451] dark:bg-[#1D4242] dark:text-[#B9EFEA]',
  },
  {
    category: 'MEETING',
    label: 'Meeting',
    icon: Users,
    tagClasses: 'bg-[#ECEEF2] text-[#394150] dark:bg-[#32333D] dark:text-[#D4D7E1]',
  },
  {
    category: 'COLLEGE_ACTIVITY',
    label: 'College activity',
    icon: Building2,
    tagClasses: 'bg-[#FBE5F3] text-[#772650] dark:bg-[#48213D] dark:text-[#FFC5E4]',
  },
];

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function getDefaultSemester(
  user: ReturnType<typeof useAuth>['user']
): CalendarSemesterFilter {
  return user?.role === 'STUDENT' && isPublishedCalendarSemester(user.semester)
    ? user.semester
    : 'all';
}

function eventDateBadge(event: AcademicCalendarEvent): string {
  const startDay = Number(event.startDate.slice(8));
  const endDay = Number(event.endDate.slice(8));
  if (startDay === endDay) return String(startDay);

  const startMonth = event.startDate.slice(5, 7);
  const endMonth = event.endDate.slice(5, 7);
  return startMonth === endMonth
    ? `${startDay}–${endDay}`
    : `${MONTH_NAMES[Number(startMonth) - 1].slice(0, 3)} ${startDay}–${MONTH_NAMES[Number(endMonth) - 1].slice(0, 3)} ${endDay}`;
}

function ScheduleCount({ date, today }: { date: string; today: string }) {
  const difference = daysBetweenCalendarDates(today, date);
  const label =
    difference === 0
      ? 'Today'
      : difference > 0
        ? `In ${difference} day${difference === 1 ? '' : 's'}`
        : `${Math.abs(difference)} day${difference === -1 ? '' : 's'} ago`;

  return <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">{label}</span>;
}

export const AcademicCalendarView: React.FC = () => {
  const { user } = useAuth();
  const [calendar, setCalendar] = useState<AcademicCalendarResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [selectedSemester, setSelectedSemester] =
    useState<CalendarSemesterFilter>(() => getDefaultSemester(user));
  const [selectedCategories, setSelectedCategories] = useState<CalendarCategory[] | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [openingEventId, setOpeningEventId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [fallbackLinks, setFallbackLinks] = useState<Record<string, string>>({});
  const today = getTodayInKolkata();

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      setCalendar(await calendarApi.getAcademicCalendar());
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError ? error.message : 'Unable to load the academic calendar.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCalendar();
  }, [loadCalendar]);

  const semesterEvents = useMemo(
    () =>
      (calendar?.events ?? []).filter(
        (event) =>
          selectedSemester === 'all' || event.semesters.includes(selectedSemester)
      ),
    [calendar, selectedSemester]
  );
  const visibleEvents = useMemo(
    () =>
      semesterEvents.filter(
        (event) =>
          selectedCategories === null || selectedCategories.includes(event.category)
      ),
    [semesterEvents, selectedCategories]
  );
  const months = useMemo(
    () =>
      Array.from(
        new Set((calendar?.events ?? []).map((event) => event.startDate.slice(0, 7)))
      ),
    [calendar]
  );
  const nextEvent = visibleEvents.find((event) => event.endDate >= today);

  const toggleCategory = (category: CalendarCategory) => {
    setSelectedCategories((current) => {
      if (current === null) return [category];
      const next = current.includes(category)
        ? current.filter((value) => value !== category)
        : [...current, category];
      return next.length === 0 ? null : next;
    });
  };

  const downloadCalendar = async () => {
    setDownloading(true);
    setActionError('');
    try {
      const blob = await calendarApi.downloadIcs(
        selectedSemester === 'all' ? undefined : selectedSemester
      );
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download =
        selectedSemester === 'all'
          ? 'jcet-academic-calendar.ics'
          : `jcet-academic-calendar-sem-${selectedSemester}.ics`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      setActionError(
        error instanceof ApiError ? error.message : 'Unable to download the calendar file.'
      );
    } finally {
      setDownloading(false);
    }
  };

  const openGoogleCalendar = async (event: AcademicCalendarEvent) => {
    const newTab = window.open('about:blank', '_blank');
    if (newTab) newTab.opener = null;
    setOpeningEventId(event.id);
    setActionError('');
    try {
      const { url } = await calendarApi.getSyncLink(event.id);
      if (newTab && !newTab.closed) {
        newTab.location.href = url;
      } else {
        setFallbackLinks((current) => ({ ...current, [event.id]: url }));
      }
    } catch (error) {
      newTab?.close();
      setActionError(
        error instanceof ApiError ? error.message : 'Unable to create the calendar link.'
      );
    } finally {
      setOpeningEventId(null);
    }
  };

  if (loading) {
    return (
      <div
        className="space-y-5"
        role="status"
        aria-label="Loading academic calendar"
      >
        <Skeleton className="h-28 w-full rounded-3xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-72 w-full rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (errorMessage || !calendar) {
    return (
      <EmptyState
        icon={<AlertCircle className="h-5 w-5" />}
        title="Could not load academic calendar"
        description={errorMessage || 'The calendar data is unavailable.'}
        action={
          <Button
            variant="primary"
            size="sm"
            onClick={() => void loadCalendar()}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C51B0] focus-visible:ring-offset-2"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </Button>
        }
      />
    );
  }

  const schedules =
    selectedSemester === 'all'
      ? calendar.semesters
      : calendar.semesters.filter(({ semester }) => semester === selectedSemester);
  const hasUnpublishedStudentSemester =
    user?.role === 'STUDENT' && !isPublishedCalendarSemester(user.semester);

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-[#E8DDF5] bg-gradient-to-br from-white via-[#F8F7FB] to-[#E8DDF5] p-5 shadow-xs dark:from-[#1E1D2B] dark:via-[#1B1929] dark:to-[#2C2344] sm:p-7">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7C51B0]">
            {calendar.academicYear} · {calendar.term}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#252532]">
            Academic Calendar
          </h1>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-300">
            Official dates and events for the published semesters.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          loading={downloading}
          onClick={() => void downloadCalendar()}
          aria-label={`Download academic calendar${selectedSemester === 'all' ? '' : ` for semester ${selectedSemester}`} as an ICS file`}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C51B0] focus-visible:ring-offset-2"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Download .ics</span>
        </Button>
      </section>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card className="space-y-3 border-2 border-[#C8B4E8] bg-[#F5F0FC] dark:bg-[#211C2E]">
          <div className="flex items-center gap-2">
            <Pin className="h-4 w-4 text-[#5D3A8E]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#252532]">Next up</h2>
          </div>
          {nextEvent ? (
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-bold text-[#252532]">{nextEvent.title}</p>
                <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-300">
                  {formatAcademicDateRange(nextEvent.startDate, nextEvent.endDate)}
                  {' · '}
                  {getCalendarEventTiming(nextEvent, today)}
                </p>
              </div>
              <CategoryTag category={nextEvent.category} />
            </div>
          ) : (
            <p className="text-sm text-neutral-600 dark:text-neutral-300">
              No upcoming events for these filters.
            </p>
          )}
        </Card>

        <Card className="space-y-3">
          <h2 className="text-sm font-bold text-[#252532]">Semester schedule</h2>
          {schedules.length > 0 ? (
            <div className="space-y-4">
              {schedules.map((schedule) => (
                <div key={schedule.semester} className="space-y-2">
                  {selectedSemester === 'all' && (
                    <h3 className="text-xs font-bold uppercase tracking-wide text-neutral-600 dark:text-neutral-300">
                      Semester {schedule.semester}
                    </h3>
                  )}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <ScheduleDateCard
                      label="Commencement"
                      date={schedule.commencement}
                      today={today}
                    />
                    <ScheduleDateCard
                      label="Last working day"
                      date={schedule.lastWorkingDay}
                      today={today}
                    />
                    <ScheduleRangeCard
                      label="Theory exams"
                      start={schedule.theoryExam.start}
                      end={schedule.theoryExam.end}
                    />
                    <ScheduleRangeCard
                      label="Practical exams"
                      start={schedule.practicalExam.start}
                      end={schedule.practicalExam.end}
                    />
                    <ScheduleDateCard
                      label="Even semester begins"
                      date={schedule.evenSemesterCommencement}
                      today={today}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-neutral-600 dark:text-neutral-300">
              No published schedule is available for this semester.
            </p>
          )}
        </Card>
      </section>

      <section className="space-y-3" aria-labelledby="semester-filter-heading">
        <h2 id="semester-filter-heading" className="text-sm font-bold text-[#252532]">
          Semester
        </h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by semester">
          {(['all', 1, 3, 5] as CalendarSemesterFilter[]).map((semester) => (
            <button
              key={semester}
              type="button"
              aria-pressed={selectedSemester === semester}
              onClick={() => setSelectedSemester(semester)}
              className={`rounded-full border px-3 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C51B0] focus-visible:ring-offset-2 ${
                selectedSemester === semester
                  ? 'border-[#7C51B0] bg-[#7C51B0] text-white'
                  : 'border-[#E8DDF5] bg-white text-neutral-700 hover:bg-[#F8F7FB] dark:bg-[#262438] dark:text-neutral-200 dark:hover:bg-[#302C45]'
              }`}
            >
              {semester === 'all' ? 'All' : `Semester ${semester}`}
            </button>
          ))}
        </div>
        {hasUnpublishedStudentSemester && (
          <p className="rounded-xl border border-[#E8DDF5] bg-white/80 px-3 py-2 text-sm text-neutral-700 dark:bg-[#262438] dark:text-neutral-200">
            This published calendar covers semesters 1, 3 and 5. Your semester is not included in this edition.
          </p>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="category-filter-heading">
        <h2 id="category-filter-heading" className="text-sm font-bold text-[#252532]">
          Event categories
        </h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by event category">
          {CATEGORY_OPTIONS.map((option) => {
            const active =
              selectedCategories === null || selectedCategories.includes(option.category);
            return (
              <button
                key={option.category}
                type="button"
                aria-pressed={active}
                onClick={() => toggleCategory(option.category)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C51B0] focus-visible:ring-offset-2 ${
                  active
                    ? `${option.tagClasses} border-transparent`
                    : 'border-[#E8DDF5] bg-white text-neutral-700 hover:bg-[#F8F7FB] dark:bg-[#262438] dark:text-neutral-200 dark:hover:bg-[#302C45]'
                }`}
              >
                <option.icon className="h-3.5 w-3.5" aria-hidden="true" />
                {option.label}
              </button>
            );
          })}
        </div>
      </section>

      {actionError && (
        <p className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200" role="alert">
          {actionError}
        </p>
      )}

      {visibleEvents.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-5 w-5" />}
          title="No events match these filters"
          description="Choose another semester or event category to see published dates."
        />
      ) : (
        <div className="rounded-3xl border border-[#DED2B6] bg-[#F7F1E3] p-3 shadow-inner dark:border-[#454052] dark:bg-[#201F29] sm:p-5">
          <div className="mb-4 flex items-center gap-2">
            <CalendarRange className="h-4 w-4 text-[#7C51B0]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#252532]">Notice board</h2>
          </div>
          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
            {months.map((monthKey) => {
              const [year, month] = monthKey.split('-').map(Number);
              const monthEvents = visibleEvents.filter(
                (event) => event.startDate.slice(0, 7) === monthKey
              );
              return (
                <section
                  key={monthKey}
                  aria-labelledby={`month-${monthKey}`}
                  className="min-w-0 rounded-2xl border border-[#E8DDF5] bg-white/90 p-4 shadow-sm dark:bg-[#1E1D2B]"
                >
                  <header className="mb-3 flex items-center justify-between border-b border-[#E8DDF5] pb-2">
                    <h3 id={`month-${monthKey}`} className="font-bold text-[#252532]">
                      {MONTH_NAMES[month - 1]} {year}
                    </h3>
                    <span className="rounded-full bg-[#F8F7FB] px-2 py-1 text-[11px] font-semibold text-neutral-600 dark:bg-[#262438] dark:text-neutral-300">
                      {monthEvents.length} {monthEvents.length === 1 ? 'event' : 'events'}
                    </span>
                  </header>
                  {monthEvents.length > 0 ? (
                    <div className="space-y-2.5">
                      {monthEvents.map((event) => (
                        <CalendarNote
                          key={event.id}
                          event={event}
                          today={today}
                          opening={openingEventId === event.id}
                          disabled={openingEventId !== null}
                          fallbackUrl={fallbackLinks[event.id]}
                          onOpenGoogle={() => void openGoogleCalendar(event)}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="py-2 text-xs text-neutral-600 dark:text-neutral-300">
                      No events in this category for the month.
                    </p>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}

      <footer className="border-t border-[#E8DDF5] pt-4 text-xs text-neutral-600 dark:text-neutral-300">
        <p>{calendar.source}</p>
        <p className="mt-1">{calendar.term}</p>
      </footer>
    </div>
  );
};

function CategoryTag({ category }: { category: CalendarCategory }) {
  const option = CATEGORY_OPTIONS.find((item) => item.category === category);
  if (!option) return null;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold ${option.tagClasses}`}
    >
      <option.icon className="h-3 w-3" aria-hidden="true" />
      {option.label}
    </span>
  );
}

function CalendarNote({
  event,
  today,
  opening,
  disabled,
  fallbackUrl,
  onOpenGoogle,
}: {
  event: AcademicCalendarEvent;
  today: string;
  opening: boolean;
  disabled: boolean;
  fallbackUrl?: string;
  onOpenGoogle: () => void;
}) {
  const timing = getCalendarEventTiming(event, today);
  const past = timing === 'Done';
  const isToday = timing === 'Today' || timing === 'Happening now';
  const status = past || isToday ? timing : null;

  return (
    <article
      className={`relative rounded-xl border p-3 transition-colors ${
        past
          ? 'border-[#E8DDF5] bg-[#F1EFF4] dark:bg-[#22212D]'
          : isToday
            ? 'border-2 border-[#7C51B0] bg-[#F5F0FC] dark:bg-[#29213A]'
            : 'border-[#E8DDF5] bg-white shadow-xs dark:bg-[#262438]'
      }`}
    >
      <Pin
        className="absolute -top-2 right-3 h-4 w-4 rotate-12 text-[#7C51B0]"
        aria-hidden="true"
      />
      <div className="flex items-start gap-3">
        <time
          dateTime={event.startDate}
          className={`flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-lg px-2 text-xs font-extrabold ${
            isToday
              ? 'bg-[#7C51B0] text-white'
              : 'bg-[#F8F7FB] text-[#252532] dark:bg-[#35304C] dark:text-white'
          }`}
          aria-label={formatAcademicDateRange(event.startDate, event.endDate)}
        >
          {eventDateBadge(event)}
        </time>
        <div className="min-w-0 flex-1">
          <p
            className={`break-words pr-2 text-sm font-bold leading-snug ${
              past ? 'text-neutral-600 dark:text-neutral-300' : 'text-[#252532]'
            }`}
          >
            {event.title}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <CategoryTag category={event.category} />
            {status && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-600 dark:text-neutral-300">
                {status === 'Done' && <Check className="h-3 w-3" aria-hidden="true" />}
                {status}
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          loading={opening}
          disabled={disabled}
          onClick={onOpenGoogle}
          aria-label={`Add ${event.title} to Google Calendar`}
          className="min-h-9 flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C51B0] focus-visible:ring-offset-2"
        >
          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add to Google Calendar</span>
        </Button>
        {fallbackUrl && (
          <a
            href={fallbackUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[#E8DDF5] px-2.5 text-xs font-semibold text-[#4A2E73] hover:bg-[#F8F7FB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C51B0] dark:text-[#C8B4E8] dark:hover:bg-[#302C45]"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Open calendar link
          </a>
        )}
      </div>
    </article>
  );
}

function ScheduleDateCard({
  label,
  date,
  today,
}: {
  label: string;
  date: string;
  today: string;
}) {
  return (
    <div className="rounded-xl border border-[#E8DDF5] bg-[#F8F7FB] p-3 dark:bg-[#262438]">
      <p className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300">{label}</p>
      <p className="mt-1 text-sm font-bold text-[#252532]">{formatAcademicDate(date)}</p>
      <ScheduleCount date={date} today={today} />
    </div>
  );
}

function ScheduleRangeCard({
  label,
  start,
  end,
}: {
  label: string;
  start: string;
  end: string;
}) {
  const duration = daysBetweenCalendarDates(start, end) + 1;
  return (
    <div className="rounded-xl border border-[#E8DDF5] bg-[#F8F7FB] p-3 dark:bg-[#262438]">
      <p className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300">{label}</p>
      <p className="mt-1 text-sm font-bold text-[#252532]">
        {formatAcademicDate(start)} – {formatAcademicDate(end)}
      </p>
      <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
        {duration} calendar days
      </span>
    </div>
  );
}
