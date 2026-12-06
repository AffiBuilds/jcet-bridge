import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Clock, Eye, EyeOff } from 'lucide-react';
import { AuthShell } from '../components/auth/AuthShell';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/api';
import type { RegisterableRole } from '../types/api';

const STUDENT_USN_REGEX = /^2JH\d{2}CS\d{3}$/;

interface FieldErrors {
  name?: string;
  idNumber?: string;
  email?: string;
  staffCode?: string;
  phone?: string;
  semester?: string;
  password?: string;
  confirmPassword?: string;
}

export const SignupPage: React.FC = () => {
  const navigate = useNavigate();
  const { registerAccount } = useAuth();

  const [role, setRole] = useState<RegisterableRole>('STUDENT');
  const [name, setName] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [staffCode, setStaffCode] = useState('');
  const [semester, setSemester] = useState('1');
  const [section, setSection] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [pendingStaff, setPendingStaff] = useState<{
    idNumber: string;
    role: RegisterableRole;
    message: string;
  } | null>(null);

  const validateClient = (): boolean => {
    const errors: FieldErrors = {};
    const trimmedName = name.trim();
    const normalizedId = idNumber.trim().toUpperCase();
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2) {
      errors.name = 'Full name must be at least 2 characters.';
    }
    if (!normalizedId) {
      errors.idNumber = role === 'STUDENT' ? 'Student USN is required.' : 'Staff ID is required.';
    } else if (role === 'STUDENT' && !STUDENT_USN_REGEX.test(normalizedId)) {
      errors.idNumber = 'Invalid Student USN. Example: 2JH24CS001';
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Please enter a valid college email address.';
    }
    if (role === 'LECTURER' && !staffCode.trim()) {
      errors.staffCode = 'Staff access code is required for lecturer registration.';
    }
    if (role === 'STUDENT') {
      const semNum = Number(semester);
      if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
        errors.semester = 'Semester must be between 1 and 8.';
      }
    }
    if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters long.';
    }
    if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');

    if (!validateClient()) return;

    const normalizedId = idNumber.trim().toUpperCase();
    setIsLoading(true);
    try {
      const res = await registerAccount({
        idNumber: normalizedId,
        email: email.trim().toLowerCase(),
        password,
        name: name.trim(),
        role,
        semester: role === 'STUDENT' ? Number(semester) : undefined,
        section: role === 'STUDENT' && section.trim() ? section.trim().toUpperCase() : undefined,
        phone: phone.trim() || undefined,
        staffCode: role === 'LECTURER' ? staffCode.trim() : undefined,
      });

      if (res.token) {
        navigate('/dashboard', { replace: true });
      } else if (role === 'LIBRARIAN') {
        setPendingStaff({
          idNumber: res.user.idNumber,
          role,
          message: res.message,
        });
      } else {
        setServerError(res.message);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 429) {
          setServerError('Too many attempts, try again in a few minutes');
        } else {
          setServerError(err.message);
        }
      } else {
        setServerError('Registration failed. Please check your connection and try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (pendingStaff) {
    return (
      <AuthShell
        title="Pending approval"
        subtitle="Your staff account has been created"
        footerPrompt="Already approved?"
        footerActionLabel="Log in"
        footerActionTo="/login"
      >
        <div className="rounded-2xl bg-[#F8F7FB] border border-[#E8DDF5] p-6 space-y-4">
          <div className="w-11 h-11 rounded-xl bg-[#E8DDF5] text-[#5D3A8E] flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-[#252532]">
              Administrator approval required
            </h2>
            <p className="text-xs text-neutral-600 leading-relaxed">
              {pendingStaff.message} Your {pendingStaff.role.toLowerCase()} ID (
              <span className="font-mono font-semibold text-[#252532]">{pendingStaff.idNumber}</span>
              ) cannot sign in until an administrator approves your account.
            </p>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#7C51B0] hover:bg-[#6A429A] text-white text-xs font-semibold transition-colors"
          >
            Go to login
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Sign up"
      subtitle="Create your JCET-Bridge account"
      footerPrompt="Already have an account?"
      footerActionLabel="Log in"
      footerActionTo="/login"
    >
      <div
        role="tablist"
        aria-label="Account role"
        className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] mb-5"
      >
        {(
          [
            { value: 'STUDENT', label: 'Student' },
            { value: 'LECTURER', label: 'Lecturer' },
            { value: 'LIBRARIAN', label: 'Librarian' },
          ] as const
        ).map((item) => {
          const active = role === item.value;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setRole(item.value);
                setFieldErrors({});
                setServerError('');
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#7C51B0] text-white'
                  : 'text-neutral-600 hover:text-[#252532]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {serverError && (
        <div
          role="alert"
          className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{serverError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div>
          <label htmlFor="signup-name" className="block text-xs font-semibold text-neutral-700 mb-1">
            Full name
          </label>
          <input
            id="signup-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Rohan M. Verma"
            className="w-full px-3 py-2 rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] text-sm text-[#252532] focus:outline-none focus:border-[#7C51B0]"
          />
          {fieldErrors.name && (
            <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.name}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="signup-id" className="block text-xs font-semibold text-neutral-700 mb-1">
              {role === 'STUDENT' ? 'USN' : role === 'LECTURER' ? 'Work ID' : 'Staff ID'}
            </label>
            <input
              id="signup-id"
              type="text"
              required
              value={idNumber}
              onChange={(e) => setIdNumber(e.target.value.toUpperCase())}
              placeholder={
                role === 'STUDENT'
                  ? '2JH24CS001'
                  : role === 'LECTURER'
                  ? 'JCET-FAC-001'
                  : 'JCET-LIB-001'
              }
              className="w-full px-3 py-2 rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] text-sm font-mono text-[#252532] focus:outline-none focus:border-[#7C51B0]"
            />
            {role === 'STUDENT' && !fieldErrors.idNumber && (
              <p className="mt-1 text-[11px] text-neutral-500">Example: 2JH24CS001</p>
            )}
            {fieldErrors.idNumber && (
              <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.idNumber}</p>
            )}
          </div>

          {role === 'LECTURER' && (
            <div>
              <label htmlFor="signup-staff-code" className="block text-xs font-semibold text-neutral-700 mb-1">
                Staff access code
              </label>
              <input
                id="signup-staff-code"
                type="password"
                required
                value={staffCode}
                onChange={(e) => setStaffCode(e.target.value)}
                autoComplete="off"
                className="w-full px-3 py-2 rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] text-sm text-[#252532] focus:outline-none focus:border-[#7C51B0]"
              />
              {fieldErrors.staffCode && (
                <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.staffCode}</p>
              )}
            </div>
          )}

          <div>
            <label htmlFor="signup-email" className="block text-xs font-semibold text-neutral-700 mb-1">
              College email
            </label>
            <input
              id="signup-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@jcet.ac.in"
              className="w-full px-3 py-2 rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] text-sm text-[#252532] focus:outline-none focus:border-[#7C51B0]"
            />
            {fieldErrors.email && (
              <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.email}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="signup-phone" className="block text-xs font-semibold text-neutral-700 mb-1">
              Phone (WhatsApp alerts)
            </label>
            <input
              id="signup-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 9876543210"
              className="w-full px-3 py-2 rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] text-sm text-[#252532] focus:outline-none focus:border-[#7C51B0]"
            />
          </div>

          {role === 'STUDENT' && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="signup-sem" className="block text-xs font-semibold text-neutral-700 mb-1">
                  Semester
                </label>
                <select
                  id="signup-sem"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] text-sm text-[#252532] focus:outline-none focus:border-[#7C51B0]"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={String(s)}>
                      Sem {s}
                    </option>
                  ))}
                </select>
                {fieldErrors.semester && (
                  <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.semester}</p>
                )}
              </div>
              <div>
                <label htmlFor="signup-section" className="block text-xs font-semibold text-neutral-700 mb-1">
                  Section
                </label>
                <input
                  id="signup-section"
                  type="text"
                  maxLength={5}
                  value={section}
                  onChange={(e) => setSection(e.target.value.toUpperCase())}
                  placeholder="A"
                  className="w-full px-2.5 py-2 rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] text-sm text-[#252532] focus:outline-none focus:border-[#7C51B0]"
                />
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="signup-password" className="block text-xs font-semibold text-neutral-700 mb-1">
              Password
            </label>
            <div className="relative">
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 8 characters"
                className="w-full px-3 pr-9 py-2 rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] text-sm text-[#252532] focus:outline-none focus:border-[#7C51B0]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-[#252532] p-1"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.password}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="signup-confirm-password"
              className="block text-xs font-semibold text-neutral-700 mb-1"
            >
              Confirm password
            </label>
            <input
              id="signup-confirm-password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              className="w-full px-3 py-2 rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] text-sm text-[#252532] focus:outline-none focus:border-[#7C51B0]"
            />
            {fieldErrors.confirmPassword && (
              <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.confirmPassword}</p>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full mt-2 py-3 rounded-xl bg-[#7C51B0] hover:bg-[#6A429A] text-white text-sm font-semibold transition-colors shadow-xs cursor-pointer disabled:opacity-50"
        >
          {isLoading ? 'Creating account...' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  );
};
