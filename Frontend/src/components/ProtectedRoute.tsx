import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { Role } from '../types/api';

const AuthLoadingFallback: React.FC = () => (
  <div className="min-h-screen flex items-center justify-center bg-[#F8F7FB] dark:bg-neutral-950">
    <div className="w-6 h-6 border-2 border-[#7C51B0] border-t-transparent rounded-full animate-spin" />
  </div>
);

export const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <AuthLoadingFallback />;
  }

  if (status !== 'authenticated' || !user || user.role === 'ADMIN') {
    return (
      <Navigate
        to="/login"
        state={{
          from: `${location.pathname}${location.search}`,
          authRequiredMessage: 'Access Restricted: Please sign in with your JCET account to continue.',
        }}
        replace
      />
    );
  }

  return <>{children}</>;
};

export const RequireRole: React.FC<{ roles: Role[]; children: React.ReactNode }> = ({
  roles,
  children,
}) => {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <AuthLoadingFallback />;
  }

  if (status !== 'authenticated' || !user || user.role === 'ADMIN') {
    return (
      <Navigate
        to="/login"
        state={{
          from: `${location.pathname}${location.search}`,
          authRequiredMessage: 'Access Restricted: Please sign in with your JCET account to continue.',
        }}
        replace
      />
    );
  }

  if (!roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

export const RequireAdmin: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <AuthLoadingFallback />;
  }

  if (status !== 'authenticated' || !user || user.role !== 'ADMIN') {
    return (
      <Navigate
        to="/admin/login"
        state={{ from: `${location.pathname}${location.search}` }}
        replace
      />
    );
  }

  return <>{children}</>;
};

export const RedirectIfAuthenticated: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <AuthLoadingFallback />;
  }

  if (status === 'authenticated' && user && user.role !== 'ADMIN') {
    const destination = (location.state as { from?: string } | null)?.from || '/dashboard';
    return <Navigate to={destination} replace />;
  }

  return <>{children}</>;
};
