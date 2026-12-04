import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { AlertCircle, BookOpenCheck, RefreshCw, TrendingUp } from 'lucide-react';
import { academicsApi, ApiError } from '../services/api';
import type {
  AttendanceResponse,
  AttendanceStatus,
  IaScoreRecord,
} from '../types/api';
import type { DashboardContextType } from './DashboardLayout';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusPill, type StatusTone } from '../components/ui/StatusPill';
import { Tabs } from '../components/ui/Tabs';

type TrackTab = 'attendance' | 'ia';

function attendanceTone(status: AttendanceStatus): StatusTone {
  if (status === 'SAFE') return 'success';
  if (status === 'WARNING') return 'warning';
  return 'danger';
}

export const TrackRecordView: React.FC = () => {
  const { searchQuery } = useOutletContext<DashboardContextType>();
  const [tab, setTab] = useState<TrackTab>('attendance');
  const [attendance, setAttendance] = useState<AttendanceResponse | null>(null);
  const [iaScores, setIaScores] = useState<IaScoreRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadTrackRecord = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [attRes, iaRes] = await Promise.all([
        academicsApi.getAttendance(),
        academicsApi.getIaScores(),
      ]);
      setAttendance(attRes);
      setIaScores(iaRes.iaScores);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Unable to load academic track record.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTrackRecord();
  }, [loadTrackRecord]);

  const q = searchQuery.trim().toLowerCase();
  const filteredAttendance =
    attendance?.records.filter((r) => r.subjectCode.toLowerCase().includes(q)) || [];
  const filteredIa = iaScores.filter((s) => s.subjectCode.toLowerCase().includes(q));

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-10 w-64 rounded-xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (errorMsg) {
    return (
      <EmptyState
        icon={<AlertCircle className="w-5 h-5" />}
        title="Could not load track record"
        description={errorMsg}
        action={
          <Button variant="primary" size="sm" onClick={() => void loadTrackRecord()}>
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#252532]">
            Academic Track Record
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
            Subject-wise attendance and IA-1 / IA-2 marks
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Tabs<TrackTab>
            ariaLabel="Track record sections"
            value={tab}
            onChange={setTab}
            items={[
              { id: 'attendance', label: 'Attendance' },
              { id: 'ia', label: 'IA Scores' },
            ]}
          />
          <Button variant="secondary" size="sm" onClick={() => void loadTrackRecord()}>
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {tab === 'attendance' ? (
        <div className="space-y-4">
          {attendance && (
            <Card className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-neutral-500">Overall Attendance</p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-extrabold text-[#252532]">
                    {attendance.overall.overallPercentage}%
                  </span>
                  <span className="text-xs text-neutral-500">
                    {attendance.overall.totalAttended} / {attendance.overall.totalHeld} classes
                  </span>
                </div>
              </div>
              <StatusPill
                tone={attendanceTone(attendance.overall.status)}
                label={attendance.overall.status}
              />
            </Card>
          )}

          {filteredAttendance.length > 0 ? (
            <Card className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E8DDF5] text-neutral-500">
                    <th className="py-2.5 pr-4 font-semibold">Subject Code</th>
                    <th className="py-2.5 pr-4 font-semibold">Attended</th>
                    <th className="py-2.5 pr-4 font-semibold">Total</th>
                    <th className="py-2.5 pr-4 font-semibold">Percentage</th>
                    <th className="py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DDF5]">
                  {filteredAttendance.map((rec) => (
                    <tr key={rec.id}>
                      <td className="py-3 pr-4 font-mono font-bold text-[#252532]">
                        {rec.subjectCode}
                      </td>
                      <td className="py-3 pr-4 font-mono">{rec.attended}</td>
                      <td className="py-3 pr-4 font-mono">{rec.total}</td>
                      <td className="py-3 pr-4 font-mono font-semibold">{rec.percentage}%</td>
                      <td className="py-3">
                        <StatusPill
                          tone={attendanceTone(rec.status)}
                          label={rec.status}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          ) : (
            <EmptyState
              icon={<BookOpenCheck className="w-5 h-5" />}
              title="No attendance records found"
              description={
                q
                  ? `No subjects match "${searchQuery}".`
                  : 'No attendance records have been posted yet.'
              }
            />
          )}
        </div>
      ) : filteredIa.length > 0 ? (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E8DDF5] text-neutral-500">
                <th className="py-2.5 pr-4 font-semibold">Subject Code</th>
                <th className="py-2.5 pr-4 font-semibold">IA-1</th>
                <th className="py-2.5 font-semibold">IA-2</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DDF5]">
              {filteredIa.map((row) => (
                <tr key={row.id}>
                  <td className="py-3 pr-4 font-mono font-bold text-[#252532]">
                    {row.subjectCode}
                  </td>
                  <td className="py-3 pr-4 font-mono">
                    {row.ia1 !== null ? row.ia1 : '—'}
                  </td>
                  <td className="py-3 font-mono">
                    {row.ia2 !== null ? row.ia2 : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : (
        <EmptyState
          icon={<TrendingUp className="w-5 h-5" />}
          title="No IA scores found"
          description={
            q
              ? `No subjects match "${searchQuery}".`
              : 'No IA-1 or IA-2 scores have been recorded yet.'
          }
        />
      )}
    </div>
  );
};
