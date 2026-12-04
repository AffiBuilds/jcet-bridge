export type Role = 'STUDENT' | 'LECTURER' | 'LIBRARIAN' | 'ADMIN';

export type RegisterableRole = 'STUDENT' | 'LECTURER' | 'LIBRARIAN';

export type AttendanceStatus = 'SAFE' | 'WARNING' | 'CRITICAL';

export type Priority = 'HIGH' | 'MEDIUM' | 'LOW';

export type SubmissionStatus = 'PENDING' | 'SUBMITTED' | 'GRADED';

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

export interface AttendanceRecord {
  id: string;
  userId: string;
  subjectCode: string;
  attended: number;
  total: number;
  percentage: number;
  status: AttendanceStatus;
  updatedAt: string;
}

export interface AttendanceResponse {
  overall: {
    totalHeld: number;
    totalAttended: number;
    overallPercentage: number;
    status: AttendanceStatus;
  };
  records: AttendanceRecord[];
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
