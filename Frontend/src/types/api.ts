export type Role = 'STUDENT' | 'LECTURER' | 'LIBRARIAN' | 'ADMIN';

export type RegisterableRole = 'STUDENT' | 'LECTURER' | 'LIBRARIAN';

export type Priority = 'HIGH' | 'MEDIUM' | 'LOW';

export type SubmissionStatus = 'PENDING' | 'SUBMITTED' | 'GRADED';
export type ModerationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ResourceType =
  | 'LECTURE_NOTES'
  | 'QUESTION_BANK'
  | 'LAB_MANUAL'
  | 'SYLLABUS'
  | 'MODEL_SOLUTION';
export type PaperCategory = 'IA_1' | 'IA_2' | 'SEMESTER_END';
export type SubjectCategory =
  | 'CORE'
  | 'LAB'
  | 'IPCC'
  | 'PROFESSIONAL_ELECTIVE'
  | 'OPEN_ELECTIVE'
  | 'ABILITY_SKILL'
  | 'MANDATORY_NONCREDIT'
  | 'PROJECT'
  | 'HUMANITIES_SCIENCE';

export interface ApiUser {
  id: string;
  idNumber: string;
  name: string;
  email: string;
  role: Role;
  semester?: number | null;
  section?: string | null;
  admissionYear?: number | null;
  phone?: string | null;
  avatarUrl?: string | null;
  isApproved: boolean;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
}

export interface AdminUser {
  id: string;
  idNumber: string;
  name: string;
  email: string;
  role: 'ADMIN';
}

export interface RegisterRequest {
  idNumber: string;
  email: string;
  password: string;
  name: string;
  role?: RegisterableRole;
  semester?: number;
  section?: string;
  phone?: string;
  staffCode?: string;
  whatsappAlertsEnabled?: boolean;
}

export interface RegisterResponse {
  message: string;
  token?: string;
  user:
    | ApiUser
    | Pick<ApiUser, 'id' | 'idNumber' | 'name' | 'email' | 'role' | 'isApproved'>;
}

export interface LoginRequest {
  idNumber: string;
  password: string;
}

export interface LoginResponse {
  message: string;
  token: string;
  user: ApiUser;
}

export interface MeResponse {
  user: ApiUser;
}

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

export interface AcademicCalendarEvent {
  id: string;
  title: string;
  category: CalendarCategory;
  startDate: string;
  endDate: string;
  semesters: number[];
}

export interface AcademicSemesterSchedule {
  semester: number;
  commencement: string;
  lastWorkingDay: string;
  theoryExam: { start: string; end: string };
  practicalExam: { start: string; end: string };
  evenSemesterCommencement: string;
}

export interface AcademicCalendarResponse {
  academicYear: string;
  term: string;
  source: string;
  events: AcademicCalendarEvent[];
  semesters: AcademicSemesterSchedule[];
}

export interface AdminLoginRequest {
  idNumber: string;
  password: string;
}

export interface AdminLoginResponse {
  message: string;
  token: string;
  admin: AdminUser;
}

export interface PendingUser {
  id: string;
  idNumber: string;
  name: string;
  email: string;
  role: 'LECTURER' | 'LIBRARIAN';
  phone: string | null;
  createdAt: string;
}

export interface PendingUsersResponse {
  users: PendingUser[];
}

export interface ApproveUserResponse {
  message: string;
  user: {
    id: string;
    idNumber: string;
    name: string;
    role: Role;
    isApproved: boolean;
    approvedAt: string | null;
  };
}

export interface RejectUserRequest {
  reason?: string;
}

export interface RejectUserResponse {
  message: string;
  user: {
    id: string;
    idNumber: string;
    name: string;
    role: Role;
    isApproved: boolean;
    isActive: boolean;
  };
}

export interface SubjectItem {
  code: string;
  name: string;
  semester: number;
  category: SubjectCategory;
  isLab: boolean;
}

export interface SubjectsResponse {
  subjects: SubjectItem[];
}

export interface ResourceItem {
  id: string;
  title: string;
  subjectCode: string;
  subjectName: string;
  semester: number;
  branch: string;
  scheme: string;
  type: ResourceType;
  format: string;
  fileSizeBytes: number;
  fileSize: string;
  mimeType: string;
  moduleNumber: number | null;
  academicYear: string | null;
  status: ModerationStatus;
  uploadedBy: string;
  uploadDate: string;
  downloadsCount: number;
  downloadUrl: string;
  previewSnippet: string | null;
}

export interface ResourcesResponse {
  resources: ResourceItem[];
}

export interface ResourceCreateRequest {
  title: string;
  subjectCode: string;
  type: ResourceType;
  moduleNumber?: number;
  academicYear?: string;
}

export interface ResourceRecord {
  id: string;
  title: string;
  subjectCode: string;
  subjectName: string;
  semester: number;
  type: ResourceType;
  format: string;
  fileSizeBytes: number;
  mimeType: string;
  fileUrl: string;
  filePublicId: string | null;
  moduleNumber: number | null;
  academicYear: string | null;
  previewSnippet: string | null;
  status: ModerationStatus;
  reviewedById: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  downloadsCount: number;
  uploadedById: string;
  uploadDate: string;
}

export interface ResourceCreateResponse {
  message: string;
  resource: ResourceRecord;
}

export interface PaperItem {
  id: string;
  subjectCode: string;
  subjectName: string;
  semester: number;
  branch: string;
  scheme: string;
  category: PaperCategory;
  academicYear: string;
  maxMarks: number;
  duration: string;
  fileSizeBytes: number;
  fileSize: string;
  mimeType: string;
  hasSolution: boolean;
  fileUrl: string | null;
  status: ModerationStatus;
  uploadedBy: string;
  createdAt: string;
}

export interface PapersResponse {
  papers: PaperItem[];
}

export interface PaperCreateRequest {
  subjectCode: string;
  category: PaperCategory;
  academicYear: string;
  maxMarks?: number;
  duration: string;
  hasSolution?: boolean;
}

export interface PaperRecord {
  id: string;
  subjectCode: string;
  subjectName: string;
  semester: number;
  category: PaperCategory;
  academicYear: string;
  maxMarks: number;
  duration: string;
  hasSolution: boolean;
  fileSizeBytes: number;
  mimeType: string;
  fileUrl: string | null;
  filePublicId: string | null;
  status: ModerationStatus;
  uploadedById: string;
  reviewedById: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaperCreateResponse {
  message: string;
  paper: PaperRecord;
}

export interface ModerationPendingResource extends ResourceRecord {
  uploadedBy: Pick<ApiUser, 'id' | 'name' | 'idNumber'>;
}

export interface ModerationPendingPaper extends PaperRecord {
  uploadedBy: Pick<ApiUser, 'id' | 'name' | 'idNumber'>;
}

export interface ModerationPendingResponse {
  resources: ModerationPendingResource[];
  papers: ModerationPendingPaper[];
}

export interface ModerationActionResponse {
  message: string;
  item: ResourceRecord | PaperRecord;
}

export interface AssignmentCreateRequest {
  title: string;
  subjectCode: string;
  dueDate: string;
  priority?: Priority;
  maxScore?: number;
  description: string;
}

export interface AssignmentRecord {
  id: string;
  title: string;
  subjectCode: string;
  subjectName: string;
  dueDate: string;
  priority: Priority;
  maxScore: number;
  description: string;
  attachedFileUrl: string | null;
  attachedFilePublicId: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

export interface AssignmentCreateResponse {
  message: string;
  assignment: AssignmentRecord;
}

export interface AssignmentSubmissionResponse {
  message: string;
  submission: {
    id: string;
    assignmentId: string;
    studentId: string;
    fileUrl: string;
    filePublicId: string | null;
    submittedAt: string;
    status: SubmissionStatus;
    score: number | null;
    feedback: string | null;
  };
}

export interface AnnouncementCreateRequest {
  title: string;
  category: string;
  content: string;
  isUrgent: boolean;
  broadcastWhatsApp?: boolean;
  isPinned?: boolean;
  expiresAt?: string;
  attachmentName?: string;
  attachmentUrl?: string;
}

export interface AnnouncementCreateResponse {
  message: string;
  announcement: {
    id: string;
    title: string;
    category: string;
    content: string;
    isUrgent: boolean;
    broadcastWhatsApp: boolean;
    isPinned: boolean;
    expiresAt: string | null;
    attachmentName: string | null;
    attachmentUrl: string | null;
    attachmentPublicId: string | null;
    createdAt: string;
    authorId: string;
    author: { name: string };
  };
}

export interface IaScoreRecord {
  id: string;
  userId: string;
  subjectCode: string;
  ia1: number | null;
  ia2: number | null;
}

export interface IaScoresResponse {
  iaScores: IaScoreRecord[];
}

export interface AssignmentItem {
  id: string;
  title: string;
  subjectCode: string;
  subjectName: string;
  professor: string;
  dueDate: string;
  daysRemaining: number;
  priority: Priority;
  maxScore: number;
  description: string;
  attachedFile: string | null;
  status: SubmissionStatus;
  score: number | null;
  submissionDate?: string;
  submittedFile?: string;
}

export interface AssignmentsResponse {
  assignments: AssignmentItem[];
}

export interface AnnouncementItem {
  id: string;
  title: string;
  category: string;
  author: string;
  content: string;
  date: string;
  isUrgent: boolean;
  isPinned: boolean;
  expiresAt: string | null;
  attachmentName: string | null;
  attachmentUrl: string | null;
}

export interface AnnouncementsResponse {
  announcements: AnnouncementItem[];
}

export interface AiChatRequest {
  question: string;
  subjectCode?: string;
  semester?: number;
}

export interface AiChatSource {
  title: string;
  subjectCode: string;
  pageNumber: number;
  fileUrl: string;
}

export interface AiChatResponse {
  answer: string;
  sources: AiChatSource[];
}

export type BookingStatus =
  | 'BOOKED'
  | 'COLLECTED'
  | 'OVERDUE'
  | 'RETURNED'
  | 'EXPIRED'
  | 'CANCELLED';

export interface LibraryPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  isbn: string;
  publisher: string | null;
  edition: string | null;
  category: string;
  shelfLocation: string | null;
  coverUrl: string | null;
  description: string | null;
  totalCopies: number;
  availableCopies: number;
}

export interface LibraryBooksResponse {
  books: LibraryBook[];
  pagination: LibraryPagination;
}

export interface LibraryBooking {
  id: string;
  status: BookingStatus;
  pickupDeadline: string;
  qrExpiresAt: string;
  collectedAt: string | null;
  dueDate: string | null;
  returnedAt: string | null;
  renewalCount: number;
  createdAt: string;
  bookCopy: {
    id?: string;
    accessionNumber: string;
    book: {
      id: string;
      title: string;
      author?: string;
      coverUrl?: string | null;
    };
  };
}

export interface LibraryBookingsResponse {
  bookings: LibraryBooking[];
  pagination: LibraryPagination;
}

export interface LibrarianBooking {
  id: string;
  status: BookingStatus;
  pickupDeadline: string;
  qrExpiresAt: string;
  collectedAt: string | null;
  dueDate: string | null;
  returnedAt: string | null;
  renewalCount: number;
  createdAt: string;
  student: {
    name: string;
    idNumber: string;
  };
  bookCopy: {
    accessionNumber: string;
    book: {
      title: string;
    };
  };
}

export interface LibrarianBookingsResponse {
  bookings: LibrarianBooking[];
  pagination: LibraryPagination;
}

export interface LibraryBookingEvent {
  bookingId: string;
  studentId: string;
  studentName: string;
  studentIdNumber: string;
  bookId: string;
  bookTitle: string;
  accessionNumber: string;
  status: BookingStatus;
  pickupDeadline: string;
  qrExpiresAt: string;
  collectedAt: string | null;
  dueDate: string | null;
  returnedAt: string | null;
  renewalCount: number;
  createdAt: string;
}

export interface ScannedLibraryBooking {
  id: string;
  status: BookingStatus;
  student: {
    name: string;
    idNumber: string;
  };
  book: {
    title: string;
    accessionNumber: string;
  };
  pickupDeadline: string;
  qrExpiresAt: string;
  collectedAt: string | null;
  dueDate: string | null;
}

export interface LibrarySettings {
  id: string;
  loanDays: number;
  pickupWindowHours: number;
  maxActiveBookingsPerStudent: number;
  reminderDaysBeforeDue: number;
  maxRenewals: number;
  updatedAt: string;
}

export interface LibrarySettingsUpdate {
  loanDays?: number;
  pickupWindowHours?: number;
  maxActiveBookingsPerStudent?: number;
  reminderDaysBeforeDue?: number;
  maxRenewals?: number;
}

export interface CreateLibraryBookRequest {
  isbn: string;
  title: string;
  author: string;
  publisher?: string;
  edition?: string;
  category: string;
  description?: string;
  coverUrl?: string;
  shelfLocation?: string;
  copies?: string[];
}

export type UpdateLibraryBookRequest = Partial<Omit<CreateLibraryBookRequest, 'copies'>>;

export interface LibraryBookingResponse {
  booking: LibraryBooking;
}

export interface LibraryBookingQrResponse {
  qrToken: string;
  expiresAt: string;
}
