import type {
  AdminLoginRequest,
  AdminLoginResponse,
  AnnouncementsResponse,
  ApproveUserResponse,
  AttendanceResponse,
  IaScoresResponse,
  LoginRequest,
  LoginResponse,
  MeResponse,
  PendingUsersResponse,
  RegisterRequest,
  RegisterResponse,
  RejectUserRequest,
  RejectUserResponse,
} from '../types/api';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');

export const AUTH_TOKEN_KEY = 'jcet_auth_token';
export const ADMIN_TOKEN_KEY = 'jcet_admin_token';

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getAuthToken(): string | null {
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

export function setAuthToken(token: string): void {
  localStorage.setItem(AUTH_TOKEN_KEY, token);
}

export function clearAuthToken(): void {
  localStorage.removeItem(AUTH_TOKEN_KEY);
}

export function getAdminToken(): string | null {
  return sessionStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setAdminToken(token: string): void {
  sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
}

export function clearAdminToken(): void {
  sessionStorage.removeItem(ADMIN_TOKEN_KEY);
}

type TokenScope = 'user' | 'admin' | 'none';

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  tokenScope: TokenScope = 'user'
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (tokenScope === 'user') {
    const token = getAuthToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  } else if (tokenScope === 'admin') {
    const adminToken = getAdminToken();
    if (adminToken) {
      headers['Authorization'] = `Bearer ${adminToken}`;
    }
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const data = (await response.json()) as { message?: string; error?: string };
      if (data.message) {
        message = data.message;
      } else if (data.error) {
        message = data.error;
      }
    } catch {
      // Keep default status message when response body is not JSON.
    }
    throw new ApiError(response.status, message);
  }

  return (await response.json()) as T;
}

export const authApi = {
  login: (payload: LoginRequest): Promise<LoginResponse> =>
    request<LoginResponse>(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'none'
    ),

  register: (payload: RegisterRequest): Promise<RegisterResponse> =>
    request<RegisterResponse>(
      '/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'none'
    ),

  getMe: (): Promise<MeResponse> =>
    request<MeResponse>('/auth/me', { method: 'GET' }, 'user'),
};

export const adminApi = {
  login: (payload: AdminLoginRequest): Promise<AdminLoginResponse> =>
    request<AdminLoginResponse>(
      '/admin/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'none'
    ),

  getPendingUsers: (): Promise<PendingUsersResponse> =>
    request<PendingUsersResponse>('/admin/users/pending', { method: 'GET' }, 'admin'),

  approveUser: (id: string): Promise<ApproveUserResponse> =>
    request<ApproveUserResponse>(`/admin/users/${id}/approve`, { method: 'POST' }, 'admin'),

  rejectUser: (id: string, payload: RejectUserRequest = {}): Promise<RejectUserResponse> =>
    request<RejectUserResponse>(
      `/admin/users/${id}/reject`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'admin'
    ),
};

export const academicsApi = {
  getAttendance: (): Promise<AttendanceResponse> =>
    request<AttendanceResponse>('/academics/attendance', { method: 'GET' }, 'user'),

  getIaScores: (): Promise<IaScoresResponse> =>
    request<IaScoresResponse>('/academics/ia-scores', { method: 'GET' }, 'user'),
};

export const announcementsApi = {
  getAnnouncements: (): Promise<AnnouncementsResponse> =>
    request<AnnouncementsResponse>('/announcements', { method: 'GET' }, 'user'),
};
