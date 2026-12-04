import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import { ThemeToggle } from '../ThemeToggle';

interface AuthShellProps {
  title: string;
  subtitle: string;
  footerPrompt: string;
  footerActionLabel: string;
  footerActionTo: string;
  children: React.ReactNode;
}

export const AuthShell: React.FC<AuthShellProps> = ({
  title,
  subtitle,
  footerPrompt,
  footerActionLabel,
  footerActionTo,
  children,
}) => {
  return (
    <div className="min-h-screen bg-[#F8F7FB] text-[#252532] flex flex-col justify-between p-4 sm:p-6 lg:p-8 font-sans">
      <header className="max-w-[1080px] w-full mx-auto flex items-center justify-between py-2 gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 hover:text-[#7C51B0] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </Link>

        <div className="flex items-center gap-3">
          <span className="text-xs text-neutral-500 font-medium hidden sm:inline">
            CSE Academic Portal · VTU 2022 Scheme
          </span>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center my-4">
        <div className="w-full max-w-[1080px] bg-white rounded-[28px] overflow-hidden shadow-xl border border-[#E8DDF5] grid grid-cols-1 lg:grid-cols-12 min-h-[600px]">
          <div className="lg:col-span-6 p-7 sm:p-10 lg:p-12 flex flex-col justify-between bg-white">
            <div>
              <div className="flex items-center gap-3 mb-7">
                <img
                  src="/jcet-official-logo.png"
                  alt="JCET Official Logo"
                  className="w-9 h-9 object-contain shrink-0"
                />
                <div>
                  <div className="font-extrabold text-base tracking-tight text-[#252532]">
                    JCET<span className="text-[#7C51B0]">-Bridge</span>
                  </div>
                  <p className="text-[11px] text-neutral-500">
                    Jain College of Engineering &amp; Technology
                  </p>
                </div>
              </div>

              <div className="mb-6">
                <h1 className="text-3xl font-extrabold text-[#252532] tracking-[-0.02em]">
                  {title}
                </h1>
                <p className="text-xs sm:text-sm text-neutral-500 mt-1">{subtitle}</p>
              </div>

              {children}
            </div>

            <div className="pt-6 mt-6 border-t border-[#E8DDF5] flex items-center justify-between text-xs text-neutral-500">
              <span>{footerPrompt}</span>
              <Link
                to={footerActionTo}
                className="px-4 py-1.5 rounded-xl bg-[#F8F7FB] hover:bg-[#E8DDF5] text-[#252532] text-xs font-semibold border border-[#E8DDF5] transition-colors"
              >
                {footerActionLabel}
              </Link>
            </div>
          </div>

          <div className="hidden lg:flex lg:col-span-6 bg-gradient-to-br from-[#7C51B0] via-[#8E64C2] to-[#B798E0] p-10 flex-col justify-between relative overflow-hidden text-white rounded-[24px] m-2.5">
            <div className="relative z-10 space-y-2">
              <h2 className="text-4xl font-extrabold tracking-[-0.02em] leading-[1.12] text-white">
                Welcome to
                <br />
                student portal
              </h2>
              <p className="text-sm text-white/85 font-medium">
                Login to access your CSE workspace &amp; academic records
              </p>

              <div className="pt-4 space-y-2 max-w-xs">
                <div className="flex items-center gap-2 text-xs font-semibold bg-white/15 backdrop-blur-xs px-3 py-1.5 rounded-xl border border-white/25 text-white">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Verified CSE notes &amp; IA papers</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold bg-white/15 backdrop-blur-xs px-3 py-1.5 rounded-xl border border-white/25 text-white">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Library QR pickup &amp; reminders</span>
                </div>
              </div>
            </div>

            <div className="relative z-10 mt-6 flex justify-end items-end">
              <img
                src="/login-illustration.png"
                alt="Student portal illustration"
                loading="lazy"
                decoding="async"
                className="w-full max-w-[380px] object-contain drop-shadow-md"
              />
            </div>

            <div className="relative z-10 pt-4 border-t border-white/20 flex items-center justify-between text-[11px] text-white/80 font-medium">
              <span>JCET Hubballi</span>
              <span>VTU 2022 Scheme · CSE</span>
            </div>
          </div>
        </div>
      </main>

      <footer className="text-center text-[11px] text-neutral-500 py-2">
        JCET-Bridge • Jain College of Engineering &amp; Technology, Hubballi
      </footer>
    </div>
  );
};
