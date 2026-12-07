import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  adminApi,
  ApiError,
  authApi,
  clearAdminToken,
  clearAuthToken,
  getAdminToken,
  getAuthToken,
  setAdminToken,
  setAuthToken,
} from '../services/api';
import { connectSocket, disconnectSocket } from '../services/socket';
import type { AdminUser, ApiUser, RegisterRequest, RegisterResponse } from '../types/api';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';
export type SessionUser = ApiUser | AdminUser;

const ADMIN_USER_KEY = 'jcet_admin_user';

interface AuthState {
  user: SessionUser | null;
  status: AuthStatus;
}

interface AuthContextType extends AuthState {
  isAuthenticated: boolean;
  login: (idNumber: string, password: string) => Promise<ApiUser>;
  registerAccount: (payload: RegisterRequest) => Promise<RegisterResponse>;
  adminLogin: (idNumber: string, password: string) => Promise<AdminUser>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function readStoredAdminUser(): AdminUser | null {
  try {
    const raw = sessionStorage.getItem(ADMIN_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdminUser;
    return parsed?.role === 'ADMIN' ? parsed : null;
  } catch {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AuthState>(() => {
    if (getAuthToken()) {
      return { user: null, status: 'loading' };
    }
    const adminToken = getAdminToken();
    const storedAdmin = readStoredAdminUser();
    if (adminToken && storedAdmin) {
      return { user: storedAdmin, status: 'authenticated' };
    }
    return { user: null, status: 'anonymous' };
  });

  useEffect(() => {
    const token = getAuthToken();
    if (!token) return;

    let cancelled = false;

    authApi
      .getMe()
      .then(({ user }) => {
        if (!cancelled) {
          connectSocket(token);
          setState({ user, status: 'authenticated' });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        disconnectSocket();
        if (err instanceof ApiError && err.status === 401) {
          clearAuthToken();
        } else {
          clearAuthToken();
        }
        setState({ user: null, status: 'anonymous' });
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (idNumber: string, password: string): Promise<ApiUser> => {
    const res = await authApi.login({ idNumber, password });
    clearAdminToken();
    sessionStorage.removeItem(ADMIN_USER_KEY);
    setAuthToken(res.token);
    connectSocket(res.token);
    setState({ user: res.user, status: 'authenticated' });
    return res.user;
  }, []);

  const registerAccount = useCallback(
    async (payload: RegisterRequest): Promise<RegisterResponse> => {
      const res = await authApi.register(payload);
      if (res.token && 'isActive' in res.user) {
        clearAdminToken();
        sessionStorage.removeItem(ADMIN_USER_KEY);
        setAuthToken(res.token);
        connectSocket(res.token);
        setState({ user: res.user, status: 'authenticated' });
      }
      return res;
    },
    []
  );

  const adminLogin = useCallback(async (idNumber: string, password: string): Promise<AdminUser> => {
    const res = await adminApi.login({ idNumber, password });
    setAdminToken(res.token);
    sessionStorage.setItem(ADMIN_USER_KEY, JSON.stringify(res.admin));
    setState({ user: res.admin, status: 'authenticated' });
    return res.admin;
  }, []);

  const logout = useCallback(() => {
    disconnectSocket();
    clearAuthToken();
    clearAdminToken();
    sessionStorage.removeItem(ADMIN_USER_KEY);
    setState({ user: null, status: 'anonymous' });
  }, []);

  const isAuthenticated =
    state.status === 'authenticated' && state.user !== null && state.user.role !== 'ADMIN';

  return (
    <AuthContext.Provider
      value={{
        user: state.user,
        status: state.status,
        isAuthenticated,
        login,
        registerAccount,
        adminLogin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
