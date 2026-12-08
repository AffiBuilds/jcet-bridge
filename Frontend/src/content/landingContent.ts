export interface NavLinkItem {
  label: string;
  href: string;
}

export interface HeroCompletedChip {
  id: string;
  text: string;
}

export interface MarqueeSubject {
  code: string;
  name: string;
}

export interface MeetPoint {
  number: string;
  title: string;
  description: string;
}

export interface BentoCardMeta {
  id: string;
  chip: string;
  title: string;
  description: string;
}

export interface HowItWorksStep {
  number: string;
  title: string;
  description: string;
}

export interface IntegrationItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  status: 'Live' | 'Coming soon';
  highlights: string[];
}

export interface RoleTabItem {
  id: 'students' | 'lecturers' | 'librarians' | 'admin';
  label: string;
  tagline: string;
  benefits: string[];
  activities: string[];
}

export interface SecurityPoint {
  title: string;
  description: string;
}

export const NAV_LINKS: NavLinkItem[] = [
  { label: 'Features', href: '#features' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Roles', href: '#roles' },
  { label: 'Library', href: '#library' },
  { label: 'AI Companion', href: '#ai-companion' },
  { label: 'Security', href: '#security' },
];

export const HERO_CONTENT = {
  pill: 'New · Library booking with QR pickup →',
  headlineLine1: 'One Portal.',
  headlineLine2: 'Endless Possibilities.',
  subtext:
    'Find notes, IA and semester papers, assignments, library books, and the official 2026–27 calendar with semester filters, Google Calendar links, and .ics downloads—plus an AI study companion for JCET Hubballi CSE (VTU 2022 scheme).',
  primaryCta: 'Sign up',
  secondaryCta: 'Log in',
  mockup: {
    sampleLabel: 'Sample data',
    completedChips: [
      { id: 'chip-1', text: 'IA-1 paper opened: BCS401' },
      { id: 'chip-2', text: 'Assignment submitted: DBMS' },
      { id: 'chip-3', text: 'Book reserved: Computer Networks' },
      { id: 'chip-4', text: 'Internal marks calculated' },
    ] as HeroCompletedChip[],
    queuedItem: "Return 'Operating Systems' by Friday",
    activeCard: {
      source: 'Library',
      title: 'Reserve: Data Structures and Applications',
      statuses: ['Booked', 'Ready', 'Collected'] as const,
      steps: [
        'Copy reserved',
        'QR code generated',
        'Librarian scanned at pickup',
      ],
      resultLine: 'WhatsApp sent: return date added to your reminders',
    },
  },
};

export const MARQUEE_CONTENT = {
  label: 'Built around the VTU CSE 2022 scheme',
  subjects: [
    { code: 'BCS301', name: 'Mathematics for Computer Science' },
    { code: 'BCS303', name: 'Operating Systems' },
    { code: 'BCS304', name: 'Data Structures and Applications' },
    { code: 'BCS401', name: 'Analysis & Design of Algorithms' },
    { code: 'BCS403', name: 'Database Management Systems' },
    { code: 'BCS502', name: 'Computer Networks' },
    { code: 'BCS602', name: 'Machine Learning' },
    { code: 'BCS701', name: 'Internet of Things' },
  ] as MarqueeSubject[],
};

export const MEET_CONTENT = {
  eyebrow: 'Meet JCET-Bridge',
  heading: 'A calmer academic workspace for CSE',
  points: [
    {
      number: '01',
      title: 'One login for every role',
      description:
        'Students, lecturers, librarians, and administrators sign in to role-appropriate tools with institutional ID validation.',
    },
    {
      number: '02',
      title: 'Verified study material',
      description:
        'Notes and question papers uploaded by students go through moderation before appearing in the shared CSE repository.',
    },
    {
      number: '03',
      title: 'Reminders where you already are (WhatsApp)',
      description:
        'Pickup windows, due dates, and urgent notices reach your phone directly instead of getting buried in group chats.',
    },
  ] as MeetPoint[],
};

export const BENTO_CONTENT = {
  eyebrow: 'Everything in one place',
  heading: 'Six core tools, built for VTU 2022 CSE',
  sampleLabel: 'Sample data',
  cards: [
    {
      id: 'notes',
      chip: 'Repository',
      title: 'Notes & Resources',
      description: 'Module-wise PDFs, lab manuals, and VTU 2022 syllabus blueprints organized by semester.',
    },
    {
      id: 'papers',
      chip: 'Archive',
      title: 'IA and Semester Papers',
      description: 'IA-1, IA-2, and semester-end question papers with solution key indicators.',
    },
    {
      id: 'assignments',
      chip: 'Coursework',
      title: 'Assignments',
      description: 'Track due dates, priority tags, max scores, and coursework submission status.',
    },
    {
      id: 'marks',
      chip: 'Calculator',
      title: 'Internal Marks Calculator',
      description: 'Enter two IA scores out of 25 to check your average and pass/fail threshold.',
    },
    {
      id: 'library',
      chip: 'Library',
      title: 'Library',
      description: 'Reserve available copies online and pick them up at the desk with a QR pass.',
    },
    {
      id: 'announcements',
      chip: 'Notices',
      title: 'Announcements',
      description: 'Pinned circulars, exam schedules, and urgent department alerts in one feed.',
    },
  ] as BentoCardMeta[],
};

export const HOW_IT_WORKS_CONTENT = {
  eyebrow: 'How it works',
  heading: 'From sign-up to semester clarity in three steps',
  steps: [
    {
      number: '01',
      title: 'Sign up with your USN',
      description:
        'Students register with their JCET CSE USN (example format 2JH24CS001) and are approved automatically.',
    },
    {
      number: '02',
      title: 'Find notes, upload assignments or book a book',
      description:
        'Browse moderated study material, submit coursework before deadlines, or reserve a physical library copy.',
    },
    {
      number: '03',
      title: 'Get notified on WhatsApp',
      description:
        'Receive timely pickup confirmations, return reminders, and urgent announcements without checking five apps.',
    },
  ] as HowItWorksStep[],
};

export const WORKS_WITH_CONTENT = {
  eyebrow: 'Works with',
  heading: 'Connected to the tools you already check',
  items: [
    {
      id: 'whatsapp',
      title: 'WhatsApp Reminders',
      subtitle: 'Library Booking & Due-Date Alerts',
      description:
        'Automated booking confirmations, pickup notices, return reminders, and overdue alerts.',
      status: 'Coming soon',
      highlights: ['Booking confirmation', 'Pickup window notice', 'Overdue loan alert'],
    },
    {
      id: 'calendar',
      title: 'Official Academic Calendar',
      subtitle: '2026–27 · Semesters 1, 3 & 5',
      description:
        'Browse official semester dates and campus events, filter by semester, add an event to Google Calendar, or download all-day .ics events.',
      status: 'Live',
      highlights: ['Semester-filtered dates', 'Google Calendar links', 'RFC 5545 .ics download'],
    },
  ] as IntegrationItem[],
};

export const ROLES_CONTENT = {
  eyebrow: 'For every role',
  heading: 'Tailored workflows across the department',
  tabs: [
    {
      id: 'students',
      label: 'Students',
      tagline: 'Stay ahead of IAs, assignments, and library dues.',
      benefits: [
        'Instant access with validated 2JHYYCSNNN USN',
        'Calculate IA averages and target scores before IA-2',
        'Reserve library books and show QR pass at pickup',
      ],
      activities: [
        'Opened BCS401 IA-1 question paper',
        'Calculated IA average out of 25',
        'Reserved Data Structures copy for pickup',
      ],
    },
    {
      id: 'lecturers',
      label: 'Lecturers',
      tagline: 'Share verified material, publish assignments, and post notices.',
      benefits: [
        'Account verified by administrator before activation',
        'Publish assignments with due dates and max scores',
        'Broadcast urgent circulars to the student feed',
      ],
      activities: [
        'Posted DBMS assignment with PDF brief',
        'Reviewed student-uploaded module notes',
        'Pinned IA-2 schedule announcement',
      ],
    },
    {
      id: 'librarians',
      label: 'Librarians',
      tagline: 'Manage copies, scan QR pickups, and track returns cleanly.',
      benefits: [
        'Track individual physical copies by accession number',
        'Scan student QR tokens to mark copies collected',
        'Prevent double-booking on active reservations',
      ],
      activities: [
        'Scanned pickup QR token at desk',
        'Marked Computer Networks copy returned',
        'Checked overdue return queue',
      ],
    },
    {
      id: 'admin',
      label: 'Admin',
      tagline: 'Govern staff approvals and audit sensitive actions separately.',
      benefits: [
        'Isolated admin login endpoint and short-lived token',
        'Approve or reject pending lecturer and librarian signups',
        'Every approval and rejection recorded in AdminAuditLog',
      ],
      activities: [
        'Reviewed pending lecturer registration',
        'Approved verified librarian staff ID',
        'Inspected audit log entries',
      ],
    },
  ] as RoleTabItem[],
};

export const ANNOUNCEMENTS_SECTION_CONTENT = {
  eyebrow: 'Announcements',
  heading: 'From lecturer desk to student feed in seconds',
  sampleLabel: 'Sample data',
  composer: {
    author: 'Lecturer · CSE Department',
    title: 'IA-2 Timetable & Syllabus Scope',
    category: 'Examinations',
    body: 'IA-2 for 4th Semester CSE begins next Monday. Portions cover Modules 3 and 4 for BCS401 and BCS403.',
    badges: ['Pinned', 'Urgent'],
  },
};

export const AI_COMPANION_CONTENT = {
  eyebrow: 'AI Companion',
  heading: 'Ask syllabus questions grounded in CSE notes',
  sampleLabel: 'Sample data',
  userQuestion: "Explain Dijkstra's algorithm relaxation step for BCS401.",
  assistantAnswer:
    'In Dijkstra’s shortest-path algorithm, relaxation checks whether going through the current vertex u offers a shorter path to neighbor v: if dist[u] + w(u, v) < dist[v], update dist[v] and set parent[v] = u.',
  sourceLine: 'BCS401 · Module 3 · p.12',
};

export const SECURITY_CONTENT = {
  eyebrow: 'Security',
  heading: 'Built with clear boundaries and verifiable rules',
  points: [
    {
      title: 'Role-based access control',
      description: 'Routes enforce STUDENT, LECTURER, LIBRARIAN, and ADMIN permissions at the API and router level.',
    },
    {
      title: 'Separate admin login',
      description: 'Administrators sign in through an isolated endpoint with a dedicated secret and 2-hour token expiry.',
    },
    {
      title: 'Staff approval workflow',
      description: 'Lecturer and librarian accounts start unapproved and require explicit administrator approval before login.',
    },
    {
      title: 'USN format validation',
      description: 'Student registration validates the ^2JH\\d{2}CS\\d{3}$ pattern in both Zod schemas and database CHECK constraints.',
    },
    {
      title: 'Moderated student uploads',
      description: 'Uploaded notes and papers enter a PENDING state and require review before appearing as approved material.',
    },
    {
      title: 'Database row-level security',
      description: 'Row-level security is enabled across PostgreSQL tables alongside backend-enforced authorization.',
    },
  ] as SecurityPoint[],
};

export const FINAL_CTA_CONTENT = {
  heading: 'Ready for a calmer semester?',
  subtext:
    'Sign in with your JCET ID or create your student account to access CSE notes, IA calculators, and library reservations.',
  primaryCta: 'Sign up',
  secondaryCta: 'Log in',
};

export const FOOTER_CONTENT = {
  wordmark: 'JCET-Bridge',
  description:
    'Unified academic workspace for Computer Science & Engineering at Jain College of Engineering & Technology, Hubballi.',
  affiliation: 'Developed for Jain College of Engineering & Technology, Hubballi · Affiliated to VTU, Belagavi',
  backToTop: 'Back to top',
};
