import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Bell, BookOpenCheck, FileText, RefreshCw, TrendingUp, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { academicsApi, announcementsApi, ApiError } from '../services/api';
import type {
  AnnouncementItem,
  AttendanceResponse,
  AttendanceStatus,
  IaScoreRecord,
} from '../types/api';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusPill, type StatusTone } from '../components/ui/StatusPill';

function attendanceTone(status: AttendanceStatus): StatusTone {
  if (status === 'SAFE') return 'success';
  if (status === 'WARNING') return 'warning';
  return 'danger';
}

export const DashboardHome: React.FC = () => {
  const { user } = useAuth();
  const isStudent = user?.role === 'STUDENT';

  const [attendance, setAttendance] = useState<AttendanceResponse | null>(null);
  const [iaScores, setIaScores] = useState<IaScoreRecord[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const announcementsPromise = announcementsApi.getAnnouncements();
      if (isStudent) {
        const [attRes, iaRes, annRes] = await Promise.all([
          academicsApi.getAttendance(),
          academicsApi.getIaScores(),
          announcementsPromise,
        ]);
        setAttendance(attRes);
        setIaScores(iaRes.iaScores);
        setAnnouncements(annRes.announcements);
      } else {
        const annRes = await announcementsPromise;
        setAttendance(null);
        setIaScores([]);
        setAnnouncements(annRes.announcements);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Unable to load dashboard data.'
      );
    } finally {
      setLoading(false);
    }
  }, [isStudent]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-20 w-full rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Skeleton className="h-40 w-full rounded-2xl" />
          <Skeleton className="h-40 w-full rounded-2xl" />
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-56 w-full rounded-2xl" />
      </div>
    );
  }

  if (errorMsg) {
    return (
      <EmptyState
        icon={<AlertCircle className="w-5 h-5" />}
        title="Could not load dashboard"
        description={errorMsg}
        action={
          <Button variant="primary" size="sm" onClick={() => void loadDashboard()}>
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </Button>
        }
      />
    );
  }

  const latestAnnouncements = announcements.slice(0, 5);
  const quickActions = [
    { label: 'Resources', to: '/dashboard/resources', roles: ['STUDENT', 'LECTURER', 'LIBRARIAN'] },
    { label: 'Question papers', to: '/dashboard/papers', roles: ['STUDENT', 'LECTURER', 'LIBRARIAN'] },
    { label: 'Assignments', to: '/dashboard/assignments', roles: ['STUDENT', 'LECTURER'] },
    { label: 'Upload resource', to: '/dashboard/resources/upload', roles: ['LECTURER'] },
    { label: 'Moderation', to: '/dashboard/moderation', roles: ['LECTURER'] },
    { label: 'Track record', to: '/dashboard/track-record', roles: ['STUDENT'] },
    { label: 'Announcements', to: '/dashboard/announcements', roles: ['STUDENT', 'LECTURER', 'LIBRARIAN'] },
    { label: 'Settings', to: '/dashboard/settings', roles: ['STUDENT', 'LECTURER', 'LIBRARIAN'] },
  ].filter((action) => user && action.roles.includes(user.role));

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-3xl border border-[#E8DDF5] bg-gradient-to-br from-white via-[#F8F7FB] to-[#E8DDF5] p-5 shadow-xs sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="flex min-w-0 items-center gap-4">
            <img
              src="/jcet-official-logo.png"
              alt="JCET logo"
              className="h-14 w-14 shrink-0 object-contain sm:h-16 sm:w-16"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#7C51B0]">
                Jain College of Engineering &amp; Technology, Hubballi
              </p>
              <h1 className="mt-1 text-xl font-extrabold tracking-tight text-[#252532] sm:text-2xl">
                Welcome back, {user?.name}
              </h1>
              <p className="mt-1 text-xs text-neutral-600">
                ID <span className="font-mono font-semibold">{user?.idNumber}</span>
                {user && 'semester' in user && user.semester ? ` · Semester ${user.semester}` : ''}
                {user && 'section' in user && user.section ? ` · Section ${user.section}` : ''}
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void loadDashboard()}>
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </Button>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {quickActions.map((action) => (
            <Link
              key={action.to}
              to={action.to}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8B4E8] bg-white/80 px-3 py-2 text-xs font-semibold text-[#4A2E73] transition-colors hover:bg-white"
            >
              {action.label === 'Assignments' ? (
                <FileText className="h-3.5 w-3.5" />
              ) : action.label === 'Upload resource' ? (
                <Upload className="h-3.5 w-3.5" />
              ) : null}
              {action.label}
            </Link>
          ))}
        </div>
      </section>

      {isStudent && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpenCheck className="w-4 h-4 text-[#7C51B0]" />
                <h2 className="text-sm font-bold text-[#252532]">Attendance Summary</h2>
              </div>
              {attendance && attendance.records.length > 0 ? (
                <StatusPill
                  tone={attendanceTone(attendance.overall.status)}
                  label={attendance.overall.status}
                />
              ) : (
                <StatusPill tone="neutral" label="No data" />
              )}
            </div>

            {attendance && attendance.records.length > 0 ? (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-[#252532]">
                    {attendance.overall.overallPercentage}%
                  </span>
                  <span className="text-xs text-neutral-500">
                    ({attendance.overall.totalAttended} / {attendance.overall.totalHeld} classes)
                  </span>
                </div>

                <div className="space-y-2 pt-2 border-t border-[#E8DDF5]">
                  {attendance.records.slice(0, 4).map((rec) => (
                    <div
                      key={rec.id}
                      className="flex items-center justify-between text-xs gap-2"
                    >
                      <span className="font-mono font-semibold text-[#252532]">
                        {rec.subjectCode}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-neutral-500">
                          {rec.attended}/{rec.total} ({rec.percentage}%)
                        </span>
                        <StatusPill
                          tone={attendanceTone(rec.status)}
                          label={rec.status}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <Link
                  to="/dashboard/track-record"
                  className="inline-block text-xs font-semibold text-[#7C51B0] hover:underline pt-1"
                >
                  View full track record →
                </Link>
              </>
            ) : (
              <p className="text-xs text-neutral-500 py-2">
                No attendance records available yet.
              </p>
            )}
          </Card>

          <Card className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#7C51B0]" />
                <h2 className="text-sm font-bold text-[#252532]">IA Scores</h2>
              </div>
              <Link
                to="/dashboard/track-record"
                className="text-xs font-semibold text-[#7C51B0] hover:underline"
              >
                Details
              </Link>
            </div>

            {iaScores.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E8DDF5] text-neutral-500">
                      <th className="py-2 pr-4 font-semibold">Subject</th>
                      <th className="py-2 pr-4 font-semibold">IA-1</th>
                      <th className="py-2 font-semibold">IA-2</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8DDF5]">
                    {iaScores.map((row) => (
                      <tr key={row.id}>
                        <td className="py-2.5 pr-4 font-mono font-semibold text-[#252532]">
                          {row.subjectCode}
                        </td>
                        <td className="py-2.5 pr-4 font-mono">
                          {row.ia1 !== null ? row.ia1 : '—'}
                        </td>
                        <td className="py-2.5 font-mono">
                          {row.ia2 !== null ? row.ia2 : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-neutral-500 py-2">
                No IA scores recorded yet.
              </p>
            )}
          </Card>
        </div>
      )}

      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#7C51B0]" />
            <h2 className="text-sm font-bold text-[#252532]">Latest Announcements</h2>
          </div>
          <Link
            to="/dashboard/announcements"
            className="text-xs font-semibold text-[#7C51B0] hover:underline"
          >
            View all
          </Link>
        </div>

        {latestAnnouncements.length > 0 ? (
          <div className="divide-y divide-[#E8DDF5]">
            {latestAnnouncements.map((item) => (
              <div key={item.id} className="py-3 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#252532]">{item.title}</span>
                    <Badge tone="purple">{item.category}</Badge>
                    {item.isUrgent && <StatusPill tone="warning" label="Urgent" />}
                    {item.isPinned && <StatusPill tone="info" label="Pinned" />}
                  </div>
                  <span className="text-[11px] text-neutral-500">{item.date}</span>
                </div>
                <p className="text-xs text-neutral-600 line-clamp-2">{item.content}</p>
                <p className="text-[11px] text-neutral-500">By {item.author}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-neutral-500 py-2">
            No announcements published yet.
          </p>
        )}
      </Card>
    </div>
  );
};
