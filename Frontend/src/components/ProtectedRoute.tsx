import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/auth"
        state={{
          mode: 'login',
          from: location.pathname,
          authRequiredMessage: 'Access Restricted: Please log in with your JCET student account to access this portal feature.',
        }}
        replace
      />
    );
  }

  return <>{children}</>;
};
