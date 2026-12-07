import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Lock } from 'lucide-react';
import { AuthShell } from '../components/auth/AuthShell';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/api';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const state = location.state as { from?: string; authRequiredMessage?: string } | null;

  const [idNumber, setIdNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const normalizedId = idNumber.trim().toUpperCase();
    if (!normalizedId) {
      setErrorMsg('Please enter your USN or staff ID.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setIsLoading(true);
    try {
      await login(normalizedId, password);
      navigate(state?.from || '/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 429) {
          setErrorMsg('Too many attempts, try again in a few minutes');
        } else {
          setErrorMsg(err.message);
        }
      } else {
        setErrorMsg('Unable to reach the server. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell
      title="Login"
      subtitle="Enter your account details"
      footerPrompt="Don't have an account?"
      footerActionLabel="Sign up"
      footerActionTo="/signup"
    >
      {state?.authRequiredMessage && (
        <div
          role="status"
          className="mb-5 p-3.5 rounded-xl bg-[#E8DDF5] border border-[#C8B4E8] text-xs font-semibold text-[#4A2E73] flex items-center gap-2.5"
        >
          <Lock className="w-4 h-4 text-[#7C51B0] shrink-0" />
          <span>{state.authRequiredMessage}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-1"
        >
          <div className="flex items-start gap-2 font-semibold">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          <p className="pl-6 text-[11px] text-rose-700">
            Lecturer accounts must be approved by an administrator before first login.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="login-id-number" className="block text-xs font-semibold text-neutral-700">
            USN or staff ID
          </label>
          <input
            id="login-id-number"
            name="idNumber"
            type="text"
            autoComplete="username"
            required
            value={idNumber}
            onChange={(e) => setIdNumber(e.target.value.toUpperCase())}
            placeholder="e.g. 2JH24CS001 or JCET-FAC-001"
            className="w-full px-3 py-2.5 rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] text-sm text-[#252532] font-mono placeholder:font-sans placeholder:text-neutral-400 focus:outline-none focus:border-[#7C51B0] transition-colors"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="login-password" className="block text-xs font-semibold text-neutral-700">
            Password
          </label>
          <div className="relative">
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-3 pr-10 py-2.5 rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] text-sm text-[#252532] placeholder:text-neutral-400 focus:outline-none focus:border-[#7C51B0] transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-[#252532] p-1"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3 rounded-xl bg-[#7C51B0] hover:bg-[#6A429A] text-white text-sm font-semibold transition-colors shadow-xs cursor-pointer disabled:opacity-50 flex items-center justify-center"
        >
          {isLoading ? (
            <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            'Login'
          )}
        </button>
      </form>
    </AuthShell>
  );
};
