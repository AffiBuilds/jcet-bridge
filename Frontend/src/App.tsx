/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  RedirectIfAuthenticated,
  RequireAdmin,
  RequireAuth,
  RequireRole,
} from './components/ProtectedRoute';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { AdminLoginPage } from './pages/AdminLoginPage';

const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  }))
);
const DashboardLayout = lazy(() =>
  import('./pages/DashboardLayout').then((m) => ({ default: m.DashboardLayout }))
);
const DashboardHome = lazy(() =>
  import('./pages/DashboardHome').then((m) => ({ default: m.DashboardHome }))
);
const TrackRecordView = lazy(() =>
  import('./pages/TrackRecordView').then((m) => ({ default: m.TrackRecordView }))
);
const AcademicCalendarView = lazy(() =>
  import('./pages/AcademicCalendarView').then((m) => ({
    default: m.AcademicCalendarView,
  }))
);
const ResourcesView = lazy(() =>
  import('./pages/ResourcesView').then((m) => ({ default: m.ResourcesView }))
);
const IaPapersView = lazy(() =>
  import('./pages/IaPapersView').then((m) => ({ default: m.IaPapersView }))
);
const AssignmentsView = lazy(() =>
  import('./pages/AssignmentsView').then((m) => ({ default: m.AssignmentsView }))
);
const ResourceUploadView = lazy(() =>
  import('./pages/ResourceUploadView').then((m) => ({ default: m.ResourceUploadView }))
);
const ModerationView = lazy(() =>
  import('./pages/ModerationView').then((m) => ({ default: m.ModerationView }))
);
const AnnouncementsView = lazy(() =>
  import('./pages/AnnouncementsView').then((m) => ({ default: m.AnnouncementsView }))
);
const SettingsView = lazy(() =>
  import('./pages/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const AiAssistantView = lazy(() =>
  import('./pages/AiAssistantView').then((m) => ({ default: m.AiAssistantView }))
);
const LibraryView = lazy(() =>
  import('./pages/LibraryView').then((m) => ({ default: m.LibraryView }))
);
const SearchResultsView = lazy(() =>
  import('./pages/SearchResultsView').then((m) => ({ default: m.SearchResultsView }))
);
const LibrarianWorkspaceLayout = lazy(() =>
  import('./pages/LibrarianWorkspaceLayout').then((m) => ({
    default: m.LibrarianWorkspaceLayout,
  }))
);
const LibrarianBookingsView = lazy(() =>
  import('./pages/LibrarianBookingsView').then((m) => ({ default: m.LibrarianBookingsView }))
);
const LibrarianScanView = lazy(() =>
  import('./pages/LibrarianScanView').then((m) => ({ default: m.LibrarianScanView }))
);
const LibrarianCatalogueView = lazy(() =>
  import('./pages/LibrarianCatalogueView').then((m) => ({
    default: m.LibrarianCatalogueView,
  }))
);
const LibrarianSettingsView = lazy(() =>
  import('./pages/LibrarianSettingsView').then((m) => ({
    default: m.LibrarianSettingsView,
  }))
);

const DashboardIndex: React.FC = () => {
  const { user } = useAuth();
  return user?.role === 'LIBRARIAN' ? (
    <Navigate to="/dashboard/librarian/bookings" replace />
  ) : (
    <DashboardHome />
  );
};

const RouteLoadingFallback: React.FC = () => (
  <div className="min-h-screen flex items-center justify-center bg-[#F8F7FB] dark:bg-neutral-950">
    <div className="w-6 h-6 border-2 border-[#7C51B0] border-t-transparent rounded-full animate-spin" />
  </div>
);

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route
                path="/login"
                element={
                  <RedirectIfAuthenticated>
                    <LoginPage />
                  </RedirectIfAuthenticated>
                }
              />
              <Route
                path="/signup"
                element={
                  <RedirectIfAuthenticated>
                    <SignupPage />
                  </RedirectIfAuthenticated>
                }
              />

              {/* Hidden Admin Routes (not linked anywhere) */}
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route
                path="/admin"
                element={
                  <RequireAdmin>
                    <AdminDashboardPage />
                  </RequireAdmin>
                }
              />

              {/* Protected Dashboard Routes (real-data pages only) */}
              <Route
                path="/dashboard"
                element={
                  <RequireAuth>
                    <DashboardLayout />
                  </RequireAuth>
                }
              >
                <Route index element={<DashboardIndex />} />
                <Route path="search" element={<SearchResultsView />} />
                <Route path="calendar" element={<AcademicCalendarView />} />
                <Route
                  path="track-record"
                  element={
                    <RequireRole roles={['STUDENT']}>
                      <TrackRecordView />
                    </RequireRole>
                  }
                />
                <Route path="resources" element={<ResourcesView />} />
                <Route path="papers" element={<IaPapersView />} />
                <Route
                  path="assignments"
                  element={
                    <RequireRole roles={['STUDENT', 'LECTURER']}>
                      <AssignmentsView />
                    </RequireRole>
                  }
                />
                <Route
                  path="resources/upload"
                  element={
                    <RequireRole roles={['LECTURER']}>
                      <ResourceUploadView />
                    </RequireRole>
                  }
                />
                <Route
                  path="moderation"
                  element={
                    <RequireRole roles={['LECTURER']}>
                      <ModerationView />
                    </RequireRole>
                  }
                />
                <Route path="announcements" element={<AnnouncementsView />} />
                <Route path="settings" element={<SettingsView />} />
                <Route path="ai" element={<AiAssistantView />} />
                <Route
                  path="library"
                  element={
                    <RequireRole roles={['STUDENT']}>
                      <LibraryView />
                    </RequireRole>
                  }
                />
                <Route
                  path="librarian"
                  element={
                    <RequireRole roles={['LIBRARIAN']}>
                      <LibrarianWorkspaceLayout />
                    </RequireRole>
                  }
                >
                  <Route index element={<Navigate to="bookings" replace />} />
                  <Route path="bookings" element={<LibrarianBookingsView />} />
                  <Route path="scan" element={<LibrarianScanView />} />
                  <Route path="catalogue" element={<LibrarianCatalogueView />} />
                  <Route path="settings" element={<LibrarianSettingsView />} />
                </Route>
              </Route>

              {/* Catch-all route */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
