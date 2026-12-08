import type {
  AdminLoginRequest,
  AdminLoginResponse,
  AcademicCalendarResponse,
  AiChatRequest,
  AiChatResponse,
  AnnouncementCreateRequest,
  AnnouncementCreateResponse,
  AnnouncementsResponse,
  AssignmentCreateRequest,
  AssignmentCreateResponse,
  AssignmentSubmissionResponse,
  AssignmentsResponse,
  ApproveUserResponse,
  IaScoresResponse,
  LibraryBookingQrResponse,
  LibraryBookingResponse,
  LibraryBookingsResponse,
  LibraryBook,
  LibraryBooksResponse,
  LibrarianBooking,
  LibrarianBookingsResponse,
  ScannedLibraryBooking,
  LibrarySettings,
  LibrarySettingsUpdate,
  CreateLibraryBookRequest,
  UpdateLibraryBookRequest,
  LoginRequest,
  LoginResponse,
  MeResponse,
  ModerationActionResponse,
  ModerationPendingResponse,
  PaperCreateRequest,
  PaperCreateResponse,
  PapersResponse,
  PendingUsersResponse,
  RegisterRequest,
  RegisterResponse,
  ResourceCreateRequest,
  ResourceCreateResponse,
  ResourcesResponse,
  RejectUserRequest,
  RejectUserResponse,
  SubjectsResponse,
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

async function requestForm<T>(endpoint: string, formData: FormData): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getAuthToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: 'POST',
    headers,
    body: formData,
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const data = (await response.json()) as { message?: string; error?: string };
      if (data.message) message = data.message;
      else if (data.error) message = data.error;
    } catch {
      // Keep the status message when the server response is not JSON.
    }
    throw new ApiError(response.status, message);
  }

  return (await response.json()) as T;
}

function makeUploadForm(
  payload: Record<string, string | number | boolean | undefined>,
  file?: File
): FormData {
  const formData = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (value !== undefined && value !== '') formData.append(key, String(value));
  });
  if (file) formData.append('file', file);
  return formData;
}

function queryString(params: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value));
  });
  const serialized = query.toString();
  return serialized ? `?${serialized}` : '';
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
  getIaScores: (): Promise<IaScoresResponse> =>
    request<IaScoresResponse>('/academics/ia-scores', { method: 'GET' }, 'user'),
};

async function requestBlob(endpoint: string): Promise<Blob> {
  const headers: Record<string, string> = {};
  const token = getAuthToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: 'GET',
    headers,
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const data = (await response.json()) as { message?: string; error?: string };
      if (data.message) message = data.message;
      else if (data.error) message = data.error;
    } catch {
      // Keep the status message when the server response is not JSON.
    }
    throw new ApiError(response.status, message);
  }

  return response.blob();
}

export const calendarApi = {
  getAcademicCalendar: (): Promise<AcademicCalendarResponse> =>
    request<AcademicCalendarResponse>('/calendar/academic', { method: 'GET' }, 'user'),
  getSyncLink: (eventId: string): Promise<{ url: string }> =>
    request<{ url: string }>(
      `/calendar/sync-link${queryString({ eventId })}`,
      { method: 'GET' },
      'user'
    ),
  downloadIcs: (semester?: number): Promise<Blob> =>
    requestBlob(`/calendar/export-ics${queryString({ semester })}`),
};

export const subjectsApi = {
  getSubjects: (semester?: number): Promise<SubjectsResponse> =>
    request<SubjectsResponse>(`/subjects${queryString({ semester })}`, { method: 'GET' }, 'user'),
};

export const resourcesApi = {
  getResources: (params: { semester?: number; type?: string; search?: string } = {}): Promise<ResourcesResponse> =>
    request<ResourcesResponse>(`/resources${queryString(params)}`, { method: 'GET' }, 'user'),
  createResource: (payload: ResourceCreateRequest, file: File): Promise<ResourceCreateResponse> =>
    requestForm<ResourceCreateResponse>(
      '/resources',
      makeUploadForm({ ...payload }, file)
    ),
};

export const papersApi = {
  getPapers: (params: { category?: string; semester?: number; search?: string } = {}): Promise<PapersResponse> =>
    request<PapersResponse>(`/papers${queryString(params)}`, { method: 'GET' }, 'user'),
  createPaper: (payload: PaperCreateRequest, file: File): Promise<PaperCreateResponse> =>
    requestForm<PaperCreateResponse>('/papers', makeUploadForm({ ...payload }, file)),
};

export const assignmentsApi = {
  getAssignments: (): Promise<AssignmentsResponse> =>
    request<AssignmentsResponse>('/assignments', { method: 'GET' }, 'user'),
  createAssignment: (
    payload: AssignmentCreateRequest,
    attachment?: File
  ): Promise<AssignmentCreateResponse> =>
    requestForm<AssignmentCreateResponse>(
      '/assignments',
      makeUploadForm({ ...payload }, attachment)
    ),
  submitAssignment: (id: string, file: File): Promise<AssignmentSubmissionResponse> =>
    requestForm<AssignmentSubmissionResponse>(
      `/assignments/${encodeURIComponent(id)}/submissions`,
      makeUploadForm({}, file)
    ),
};

export const moderationApi = {
  getPending: (): Promise<ModerationPendingResponse> =>
    request<ModerationPendingResponse>('/moderation/pending', { method: 'GET' }, 'user'),
  approve: (kind: 'resource' | 'paper', id: string): Promise<ModerationActionResponse> =>
    request<ModerationActionResponse>(
      `/moderation/${kind}/${encodeURIComponent(id)}/approve`,
      { method: 'POST' },
      'user'
    ),
  reject: (
    kind: 'resource' | 'paper',
    id: string,
    reason: string
  ): Promise<ModerationActionResponse> =>
    request<ModerationActionResponse>(
      `/moderation/${kind}/${encodeURIComponent(id)}/reject`,
      { method: 'POST', body: JSON.stringify({ reason }) },
      'user'
    ),
};

export const announcementsApi = {
  getAnnouncements: (): Promise<AnnouncementsResponse> =>
    request<AnnouncementsResponse>('/announcements', { method: 'GET' }, 'user'),
  createAnnouncement: (payload: AnnouncementCreateRequest): Promise<AnnouncementCreateResponse> =>
    request<AnnouncementCreateResponse>(
      '/announcements',
      { method: 'POST', body: JSON.stringify(payload) },
      'user'
    ),
};

export const aiApi = {
  chat: (payload: AiChatRequest): Promise<AiChatResponse> =>
    request<AiChatResponse>(
      '/ai/chat',
      { method: 'POST', body: JSON.stringify(payload) },
      'user'
    ),
};

export const libraryApi = {
  getBooks: (params?: {
    search?: string;
    category?: string;
    availableOnly?: boolean;
    page?: number;
    limit?: number;
  }): Promise<LibraryBooksResponse> => {
    const query = new URLSearchParams();
    if (params?.search?.trim()) query.set('search', params.search.trim());
    if (params?.category && params.category !== 'All') query.set('category', params.category);
    if (params?.availableOnly) query.set('availableOnly', 'true');
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return request<LibraryBooksResponse>(
      `/library/books${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
      'user'
    );
  },
  createBooking: (bookId: string): Promise<LibraryBookingResponse> =>
    request<LibraryBookingResponse>(
      '/library/bookings',
      { method: 'POST', body: JSON.stringify({ bookId }) },
      'user'
    ),
  getMyBookings: (params?: { page?: number; limit?: number }): Promise<LibraryBookingsResponse> => {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return request<LibraryBookingsResponse>(
      `/library/bookings/mine${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
      'user'
    );
  },
  getLibrarianBookings: (params?: {
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<LibrarianBookingsResponse> => {
    const query = new URLSearchParams();
    if (params?.status && params.status !== 'All') query.set('status', params.status);
    if (params?.search?.trim()) query.set('search', params.search.trim());
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return request<LibrarianBookingsResponse>(
      `/library/bookings${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
      'user'
    );
  },
  scanBookingQr: (token: string): Promise<{ booking: ScannedLibraryBooking }> =>
    request<{ booking: ScannedLibraryBooking }>(
      '/library/scan',
      { method: 'POST', body: JSON.stringify({ token }) },
      'user'
    ),
  collectBooking: (bookingId: string): Promise<{ booking: LibrarianBooking }> =>
    request<{ booking: LibrarianBooking }>(
      `/library/bookings/${encodeURIComponent(bookingId)}/collect`,
      { method: 'POST' },
      'user'
    ),
  returnBooking: (bookingId: string): Promise<{ booking: LibrarianBooking }> =>
    request<{ booking: LibrarianBooking }>(
      `/library/bookings/${encodeURIComponent(bookingId)}/return`,
      { method: 'POST' },
      'user'
    ),
  createLibraryBook: (
    payload: CreateLibraryBookRequest
  ): Promise<{ book: Pick<LibraryBook, 'id' | 'isbn' | 'title' | 'author' | 'category'> }> =>
    request<{ book: Pick<LibraryBook, 'id' | 'isbn' | 'title' | 'author' | 'category'> }>(
      '/library/books',
      { method: 'POST', body: JSON.stringify(payload) },
      'user'
    ),
  updateLibraryBook: (
    bookId: string,
    payload: UpdateLibraryBookRequest
  ): Promise<{ book: Pick<LibraryBook, 'id' | 'isbn' | 'title' | 'author' | 'category'> }> =>
    request<{ book: Pick<LibraryBook, 'id' | 'isbn' | 'title' | 'author' | 'category'> }>(
      `/library/books/${encodeURIComponent(bookId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      'user'
    ),
  addBookCopies: (
    bookId: string,
    copies: string[]
  ): Promise<{ copies: Array<{ id: string; accessionNumber: string; isAvailable: boolean }> }> =>
    request<{ copies: Array<{ id: string; accessionNumber: string; isAvailable: boolean }> }>(
      `/library/books/${encodeURIComponent(bookId)}/copies`,
      { method: 'POST', body: JSON.stringify({ copies }) },
      'user'
    ),
  getLibrarySettings: (): Promise<{ settings: LibrarySettings }> =>
    request<{ settings: LibrarySettings }>('/library/settings', { method: 'GET' }, 'user'),
  updateLibrarySettings: (
    settings: LibrarySettingsUpdate
  ): Promise<{ settings: LibrarySettings }> =>
    request<{ settings: LibrarySettings }>(
      '/library/settings',
      { method: 'PATCH', body: JSON.stringify(settings) },
      'user'
    ),
  getBookingQr: (bookingId: string): Promise<LibraryBookingQrResponse> =>
    request<LibraryBookingQrResponse>(
      `/library/bookings/${encodeURIComponent(bookingId)}/qr`,
      { method: 'GET' },
      'user'
    ),
  cancelBooking: (bookingId: string): Promise<LibraryBookingResponse> =>
    request<LibraryBookingResponse>(
      `/library/bookings/${encodeURIComponent(bookingId)}/cancel`,
      { method: 'POST' },
      'user'
    ),
  renewBooking: (bookingId: string): Promise<LibraryBookingResponse> =>
    request<LibraryBookingResponse>(
      `/library/bookings/${encodeURIComponent(bookingId)}/renew`,
      { method: 'POST' },
      'user'
    ),
};
