import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/api';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { adminLogin, user } = useAuth();

  const [idNumber, setIdNumber] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  if (user?.role === 'ADMIN') {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!idNumber.trim() || !password) {
      setErrorMsg('Admin ID and password are required.');
      return;
    }

    setIsLoading(true);
    try {
      await adminLogin(idNumber.trim().toUpperCase(), password);
      navigate('/admin', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.status === 429 ? 'Too many attempts, try again in a few minutes' : err.message);
      } else {
        setErrorMsg('Unable to reach authentication server.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7FB] text-[#252532] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E8DDF5] shadow-lg p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#E8DDF5] text-[#5D3A8E] flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight">Administrator Sign In</h1>
            <p className="text-xs text-neutral-500">Isolated JCET-Bridge Admin Session</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="admin-id" className="block text-xs font-semibold text-neutral-700">
              Admin ID
            </label>
            <input
              id="admin-id"
              type="text"
              required
              value={idNumber}
              onChange={(e) => setIdNumber(e.target.value.toUpperCase())}
              placeholder="JCET-ADM-001"
              className="w-full px-3 py-2.5 rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] text-sm font-mono focus:outline-none focus:border-[#7C51B0]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-password" className="block text-xs font-semibold text-neutral-700">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin password"
              className="w-full px-3 py-2.5 rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] text-sm focus:outline-none focus:border-[#7C51B0]"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 rounded-xl bg-[#7C51B0] hover:bg-[#6A429A] text-white text-sm font-semibold transition-colors disabled:opacity-50"
          >
            {isLoading ? 'Authenticating...' : 'Sign In as Admin'}
          </button>
        </form>
      </div>
    </div>
  );
};
