import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { AlertCircle, RefreshCw, TrendingUp } from 'lucide-react';
import { academicsApi, ApiError } from '../services/api';
import type { IaScoreRecord } from '../types/api';
import type { DashboardContextType } from './DashboardLayout';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

export const TrackRecordView: React.FC = () => {
  const { searchQuery } = useOutletContext<DashboardContextType>();
  const [iaScores, setIaScores] = useState<IaScoreRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadTrackRecord = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const iaRes = await academicsApi.getIaScores();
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
          <h1 className="text-2xl font-extrabold tracking-tight text-[#252532]">IA Scores</h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
            Your subject-wise IA-1 and IA-2 marks.
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={() => void loadTrackRecord()}>
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </Button>
      </div>

      {filteredIa.length > 0 ? (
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
