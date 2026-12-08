export type CalendarCategory =
  | 'HOLIDAY'
  | 'SEMESTER'
  | 'INTERNAL_ASSESSMENT'
  | 'EXAM'
  | 'ASSIGNMENT'
  | 'PROJECT_REVIEW'
  | 'TRAINING'
  | 'MEETING'
  | 'COLLEGE_ACTIVITY';

export type CalendarEvent = {
  id: string;
  title: string;
  category: CalendarCategory;
  startDate: string;
  endDate: string;
  semesters: number[];
};

export type SemesterSchedule = {
  semester: number;
  commencement: string;
  lastWorkingDay: string;
  theoryExam: { start: string; end: string };
  practicalExam: { start: string; end: string };
  evenSemesterCommencement: string;
};

export type AcademicCalendar = {
  academicYear: string;
  term: string;
  source: string;
  events: CalendarEvent[];
  semesters: SemesterSchedule[];
};

export const academicYear = '2026-27';
export const term = 'Odd semesters (1, 3, 5)';
export const source =
  'Academic Calendar issued by the Academic Co-ordinator and Principal, JCET Hubballi';

const COMMON_SEMESTERS = [1, 3, 5];

function slug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function createEvent(
  title: string,
  category: CalendarCategory,
  startDate: string,
  endDate: string,
  semesters: number[]
): CalendarEvent {
  return {
    id: `${startDate}-${slug(title)}`,
    title,
    category,
    startDate,
    endDate,
    semesters: [...semesters],
  };
}

export const BASE_ACADEMIC_EVENTS: CalendarEvent[] = [
  createEvent('Independence Day', 'HOLIDAY', '2026-08-15', '2026-08-15', COMMON_SEMESTERS),
  createEvent(
    'Students Induction Program for 1st year students',
    'COLLEGE_ACTIVITY',
    '2026-08-17',
    '2026-08-17',
    [1]
  ),
  createEvent('Ed-E Milad', 'HOLIDAY', '2026-08-26', '2026-08-26', COMMON_SEMESTERS),
  createEvent(
    'Commencement of 1st Semester classes',
    'SEMESTER',
    '2026-08-31',
    '2026-08-31',
    [1]
  ),
  createEvent('Teachers Day', 'COLLEGE_ACTIVITY', '2026-09-05', '2026-09-05', COMMON_SEMESTERS),
  createEvent(
    'Commencement of 5th Semester classes',
    'SEMESTER',
    '2026-09-07',
    '2026-09-07',
    [5]
  ),
  createEvent(
    'Commencement of 3rd Semester classes',
    'SEMESTER',
    '2026-09-07',
    '2026-09-07',
    [3]
  ),
  createEvent('Ganesh Chaturthi', 'HOLIDAY', '2026-09-14', '2026-09-14', COMMON_SEMESTERS),
  createEvent(
    'Swach Bharat Abhiyan',
    'COLLEGE_ACTIVITY',
    '2026-10-01',
    '2026-10-01',
    COMMON_SEMESTERS
  ),
  createEvent(
    'Mahatma Gandhi Jayanti',
    'HOLIDAY',
    '2026-10-02',
    '2026-10-02',
    COMMON_SEMESTERS
  ),
  createEvent(
    'Project Phase Review 1',
    'PROJECT_REVIEW',
    '2026-10-07',
    '2026-10-09',
    COMMON_SEMESTERS
  ),
  createEvent(
    'Mahalaya Amavasya',
    'HOLIDAY',
    '2026-10-10',
    '2026-10-10',
    COMMON_SEMESTERS
  ),
  createEvent('Maha Navami', 'HOLIDAY', '2026-10-20', '2026-10-20', COMMON_SEMESTERS),
  createEvent('Vijaya Dashami', 'HOLIDAY', '2026-10-21', '2026-10-21', COMMON_SEMESTERS),
  createEvent(
    'Submission of Assignment 1',
    'ASSIGNMENT',
    '2026-10-22',
    '2026-10-22',
    COMMON_SEMESTERS
  ),
  createEvent('FDP / SDP', 'COLLEGE_ACTIVITY', '2026-10-24', '2026-10-24', COMMON_SEMESTERS),
  createEvent(
    'Maharishi Valmiki Jayanti',
    'HOLIDAY',
    '2026-10-25',
    '2026-10-25',
    COMMON_SEMESTERS
  ),
  createEvent(
    'First IA',
    'INTERNAL_ASSESSMENT',
    '2026-10-26',
    '2026-10-28',
    COMMON_SEMESTERS
  ),
  createEvent('Desi Kreede', 'COLLEGE_ACTIVITY', '2026-10-30', '2026-10-31', COMMON_SEMESTERS),
  createEvent(
    'Karnataka Rajyotsava',
    'HOLIDAY',
    '2026-11-01',
    '2026-11-01',
    COMMON_SEMESTERS
  ),
  createEvent(
    'Skill Training for 3rd semester',
    'TRAINING',
    '2026-11-02',
    '2026-11-06',
    [3]
  ),
  createEvent(
    'Naraka Chaturdasi',
    'HOLIDAY',
    '2026-11-08',
    '2026-11-08',
    COMMON_SEMESTERS
  ),
  createEvent(
    'Bali Padyami / Deepawali',
    'HOLIDAY',
    '2026-11-10',
    '2026-11-10',
    COMMON_SEMESTERS
  ),
  createEvent(
    'Parents Teachers Meeting',
    'MEETING',
    '2026-11-14',
    '2026-11-14',
    COMMON_SEMESTERS
  ),
  createEvent(
    'Placement / Skill Training for 5th semester',
    'TRAINING',
    '2026-11-16',
    '2026-11-20',
    [5]
  ),
  createEvent(
    'Kanakadas Jayanthi',
    'HOLIDAY',
    '2026-11-27',
    '2026-11-27',
    COMMON_SEMESTERS
  ),
  createEvent('FDP / SDP', 'COLLEGE_ACTIVITY', '2026-11-28', '2026-11-28', COMMON_SEMESTERS),
  createEvent(
    'Skill Lab Training for 1st semester',
    'TRAINING',
    '2026-12-07',
    '2026-12-12',
    [1]
  ),
  createEvent(
    'Project Phase Review 2',
    'PROJECT_REVIEW',
    '2026-12-09',
    '2026-12-11',
    COMMON_SEMESTERS
  ),
  createEvent(
    'Submission of Assignment 2',
    'ASSIGNMENT',
    '2026-12-17',
    '2026-12-17',
    COMMON_SEMESTERS
  ),
  createEvent(
    'AICTE Activity Completion',
    'COLLEGE_ACTIVITY',
    '2026-12-18',
    '2026-12-18',
    COMMON_SEMESTERS
  ),
  createEvent(
    'Second IA',
    'INTERNAL_ASSESSMENT',
    '2026-12-22',
    '2026-12-24',
    COMMON_SEMESTERS
  ),
  createEvent('Christmas', 'HOLIDAY', '2026-12-25', '2026-12-25', COMMON_SEMESTERS),
  createEvent(
    'Lab IA',
    'INTERNAL_ASSESSMENT',
    '2026-12-28',
    '2026-12-30',
    COMMON_SEMESTERS
  ),
  createEvent(
    'Parents Teachers Meeting',
    'MEETING',
    '2026-12-28',
    '2026-12-28',
    COMMON_SEMESTERS
  ),
];

export const SEMESTER_SCHEDULES: SemesterSchedule[] = [
  {
    semester: 1,
    commencement: '2026-08-31',
    lastWorkingDay: '2027-01-01',
    theoryExam: { start: '2027-01-04', end: '2027-01-30' },
    practicalExam: { start: '2027-02-01', end: '2027-02-15' },
    evenSemesterCommencement: '2027-02-16',
  },
  {
    semester: 3,
    commencement: '2026-09-07',
    lastWorkingDay: '2026-12-30',
    theoryExam: { start: '2027-01-04', end: '2027-02-05' },
    practicalExam: { start: '2027-02-08', end: '2027-02-20' },
    evenSemesterCommencement: '2027-02-22',
  },
  {
    semester: 5,
    commencement: '2026-09-07',
    lastWorkingDay: '2026-12-30',
    theoryExam: { start: '2027-01-04', end: '2027-02-05' },
    practicalExam: { start: '2027-02-08', end: '2027-02-20' },
    evenSemesterCommencement: '2027-02-22',
  },
];

function deriveSemesterEvents(): CalendarEvent[] {
  const groupedEvents = new Map<string, CalendarEvent>();

  const addEvent = (
    title: string,
    category: CalendarCategory,
    startDate: string,
    endDate: string,
    semester: number
  ) => {
    const key = `${title}|${category}|${startDate}|${endDate}`;
    const existing = groupedEvents.get(key);
    if (existing) {
      existing.semesters.push(semester);
      return;
    }

    groupedEvents.set(key, createEvent(title, category, startDate, endDate, [semester]));
  };

  for (const schedule of SEMESTER_SCHEDULES) {
    addEvent(
      'Last working day',
      'SEMESTER',
      schedule.lastWorkingDay,
      schedule.lastWorkingDay,
      schedule.semester
    );
    addEvent(
      'Theory exams',
      'EXAM',
      schedule.theoryExam.start,
      schedule.theoryExam.end,
      schedule.semester
    );
    addEvent(
      'Practical exams',
      'EXAM',
      schedule.practicalExam.start,
      schedule.practicalExam.end,
      schedule.semester
    );
    addEvent(
      'Even semester classes begin',
      'SEMESTER',
      schedule.evenSemesterCommencement,
      schedule.evenSemesterCommencement,
      schedule.semester
    );
  }

  return Array.from(groupedEvents.values()).map((event) => ({
    ...event,
    semesters: event.semesters.sort((left, right) => left - right),
  }));
}

function disambiguateEventIds(events: CalendarEvent[]): CalendarEvent[] {
  const idsByBaseId = new Map<string, CalendarEvent[]>();
  for (const event of events) {
    const baseId = `${event.startDate}-${slug(event.title)}`;
    const group = idsByBaseId.get(baseId) ?? [];
    group.push(event);
    idsByBaseId.set(baseId, group);
  }

  return events.map((event) => {
    const baseId = `${event.startDate}-${slug(event.title)}`;
    const matchingEvents = idsByBaseId.get(baseId) ?? [];
    if (matchingEvents.length === 1) return event;

    return {
      ...event,
      id: `${baseId}-sem-${event.semesters.join('-')}`,
    };
  });
}

export function getAcademicCalendar(): AcademicCalendar {
  // Semester 1 and semesters 3/5 share the theory exam start and title but have different end dates.
  const events = disambiguateEventIds([
    ...BASE_ACADEMIC_EVENTS,
    ...deriveSemesterEvents(),
  ]).sort((left, right) => {
    if (left.startDate !== right.startDate) {
      return left.startDate < right.startDate ? -1 : 1;
    }
    if (left.title === right.title) return 0;
    return left.title < right.title ? -1 : 1;
  });

  return {
    academicYear,
    term,
    source,
    events,
    semesters: SEMESTER_SCHEDULES.map((schedule) => ({
      ...schedule,
      theoryExam: { ...schedule.theoryExam },
      practicalExam: { ...schedule.practicalExam },
    })),
  };
}
