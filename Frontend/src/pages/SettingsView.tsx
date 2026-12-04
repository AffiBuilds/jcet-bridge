import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StatusPill } from '../components/ui/StatusPill';
import { Toast } from '../components/ui/Toast';

export const SettingsView: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  if (!user) return null;

  const isApiUser = 'isApproved' in user;

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(user.idNumber);
      setToastMsg(`Copied ${user.idNumber} to clipboard.`);
    } catch {
      setToastMsg('Unable to copy ID automatically.');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#252532]">
          Account Settings
        </h1>
        <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
          Your verified JCET-Bridge profile details
        </p>
      </div>

      <Card className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E8DDF5]">
          <div>
            <h2 className="text-base font-bold text-[#252532]">{user.name}</h2>
            <p className="text-xs font-mono text-neutral-500 mt-0.5">{user.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="purple">{user.role}</Badge>
            {isApiUser && (
              <StatusPill
                tone={user.isActive ? 'success' : 'danger'}
                label={user.isActive ? 'Active' : 'Inactive'}
              />
            )}
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <dt className="text-neutral-500 font-semibold">ID Number</dt>
            <dd className="mt-1 font-mono font-bold text-[#252532] flex items-center gap-2">
              <span>{user.idNumber}</span>
              <Button variant="ghost" size="sm" onClick={() => void handleCopyId()}>
                <Copy className="w-3 h-3" />
                <span>Copy</span>
              </Button>
            </dd>
          </div>

          <div>
            <dt className="text-neutral-500 font-semibold">Approval Status</dt>
            <dd className="mt-1">
              {isApiUser ? (
                <StatusPill
                  tone={user.isApproved ? 'success' : 'warning'}
                  label={user.isApproved ? 'Approved' : 'Pending'}
                />
              ) : (
                '—'
              )}
            </dd>
          </div>

          {isApiUser && user.semester !== undefined && user.semester !== null && (
            <div>
              <dt className="text-neutral-500 font-semibold">Semester &amp; Section</dt>
              <dd className="mt-1 font-semibold text-[#252532]">
                Semester {user.semester}
                {user.section ? ` · Section ${user.section}` : ''}
              </dd>
            </div>
          )}

          {isApiUser && user.admissionYear !== undefined && user.admissionYear !== null && (
            <div>
              <dt className="text-neutral-500 font-semibold">Admission Year</dt>
              <dd className="mt-1 font-mono font-semibold text-[#252532]">
                {user.admissionYear}
              </dd>
            </div>
          )}

          {isApiUser && user.phone && (
            <div>
              <dt className="text-neutral-500 font-semibold">Phone</dt>
              <dd className="mt-1 font-mono font-semibold text-[#252532]">{user.phone}</dd>
            </div>
          )}

          {isApiUser && user.lastLoginAt && (
            <div>
              <dt className="text-neutral-500 font-semibold">Last Sign In</dt>
              <dd className="mt-1 font-mono text-[#252532]">
                {new Date(user.lastLoginAt).toLocaleString()}
              </dd>
            </div>
          )}
        </dl>

        <div className="pt-4 border-t border-[#E8DDF5] flex justify-end">
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              logout();
              navigate('/login', { replace: true });
            }}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </Button>
        </div>
      </Card>

      <Toast message={toastMsg} onClose={() => setToastMsg(null)} />
    </div>
  );
};
