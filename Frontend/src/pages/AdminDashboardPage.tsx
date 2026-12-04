import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Check, LogOut, RefreshCw, Shield, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { adminApi, ApiError } from '../services/api';
import type { PendingUser } from '../types/api';

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [pendingUsers, setPendingUsers] = useState<PendingUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  const loadPending = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await adminApi.getPendingUsers();
      setPendingUsers(res.users);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        navigate('/admin/login', { replace: true });
        return;
      }
      setErrorMsg(err instanceof ApiError ? err.message : 'Failed to load pending approvals.');
    } finally {
      setLoading(false);
    }
  }, [logout, navigate]);

  useEffect(() => {
    void loadPending();
  }, [loadPending]);

  const handleApprove = async (id: string) => {
    setBusyId(id);
    setErrorMsg('');
    try {
      await adminApi.approveUser(id);
      setPendingUsers((prev) => prev.filter((u) => u.id !== id));
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Failed to approve user.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (id: string) => {
    setBusyId(id);
    setErrorMsg('');
    try {
      await adminApi.rejectUser(id);
      setPendingUsers((prev) => prev.filter((u) => u.id !== id));
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Failed to reject user.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7FB] text-[#252532] p-4 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="rounded-2xl bg-white border border-[#E8DDF5] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E8DDF5] text-[#5D3A8E] flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight">Signed in as admin</h1>
              <p className="text-xs text-neutral-500 font-mono">
                {user?.idNumber} · {user?.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/admin/login', { replace: true });
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E8DDF5] text-xs font-semibold hover:bg-[#F8F7FB]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Log out</span>
          </button>
        </header>

        <section className="rounded-2xl bg-white border border-[#E8DDF5] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold">Pending Staff Approvals</h2>
              <p className="text-xs text-neutral-500">
                Approve or reject lecturer and librarian registrations.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadPending()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8DDF5] text-xs font-semibold hover:bg-[#F8F7FB]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {loading ? (
            <p className="text-xs text-neutral-500 py-4">Loading pending users...</p>
          ) : pendingUsers.length === 0 ? (
            <p className="text-xs text-neutral-500 py-4">No pending lecturer or librarian accounts.</p>
          ) : (
            <div className="divide-y divide-[#E8DDF5]">
              {pendingUsers.map((pending) => {
                const isBusy = busyId === pending.id;
                return (
                  <div
                    key={pending.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold">{pending.name}</span>
                        <span className="px-2 py-0.5 rounded-md bg-[#E8DDF5] text-[#5D3A8E] text-[10px] font-bold">
                          {pending.role}
                        </span>
                      </div>
                      <div className="text-xs text-neutral-500 font-mono">
                        {pending.idNumber} · {pending.email}
                        {pending.phone ? ` · ${pending.phone}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleApprove(pending.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#7C51B0] hover:bg-[#6A429A] text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleReject(pending.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold disabled:opacity-50"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
