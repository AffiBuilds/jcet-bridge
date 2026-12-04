import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp } from 'lucide-react';
import { FINAL_CTA_CONTENT, FOOTER_CONTENT, NAV_LINKS } from '../../content/landingContent';
import { useAuth } from '../../context/AuthContext';
import { RevealSection } from './MotionPrimitives';

export const FinalCtaFooter: React.FC = () => {
  const { isAuthenticated } = useAuth();

  return (
    <>
      <RevealSection className="py-16 sm:py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="rounded-2xl bg-white border border-[#E8DDF5] p-8 sm:p-12 text-center shadow-sm space-y-5">
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-[-0.02em] text-[#252532]">
              {FINAL_CTA_CONTENT.heading}
            </h2>
            <p className="text-sm text-neutral-600 max-w-xl mx-auto leading-relaxed">
              {FINAL_CTA_CONTENT.subtext}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {isAuthenticated ? (
                <Link
                  to="/dashboard"
                  className="px-6 py-3 rounded-xl bg-[#7C51B0] hover:bg-[#6A429A] text-white text-sm font-semibold transition-colors"
                >
                  Go to dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/signup"
                    className="px-6 py-3 rounded-xl bg-[#7C51B0] hover:bg-[#6A429A] text-white text-sm font-semibold transition-colors"
                  >
                    {FINAL_CTA_CONTENT.primaryCta}
                  </Link>
                  <Link
                    to="/login"
                    className="px-6 py-3 rounded-xl bg-[#F8F7FB] hover:bg-[#E8DDF5]/50 border border-[#E8DDF5] text-[#252532] text-sm font-semibold transition-colors"
                  >
                    {FINAL_CTA_CONTENT.secondaryCta}
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </RevealSection>

      <footer className="border-t border-[#E8DDF5] bg-white py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-md">
              <div className="flex items-center gap-2">
                <img
                  src="/jcet-official-logo.png"
                  alt="JCET Official Logo"
                  loading="lazy"
                  decoding="async"
                  className="w-7 h-7 object-contain"
                />
                <span className="font-bold text-base tracking-tight text-[#252532]">
                  JCET<span className="text-[#7C51B0]">-Bridge</span>
                </span>
              </div>
              <p className="text-xs text-neutral-600 leading-relaxed">
                {FOOTER_CONTENT.description}
              </p>
            </div>

            <nav className="flex flex-wrap items-center gap-4" aria-label="Footer">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="text-xs font-medium text-neutral-600 hover:text-[#7C51B0] transition-colors"
                >
                  {link.label}
                </a>
              ))}
            </nav>
          </div>

          <div className="pt-5 border-t border-[#E8DDF5] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-neutral-500">
            <span>{FOOTER_CONTENT.affiliation}</span>
            <a
              href="#top"
              className="inline-flex items-center gap-1.5 font-semibold text-[#7C51B0] hover:underline"
            >
              <span>{FOOTER_CONTENT.backToTop}</span>
              <ArrowUp className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </footer>
    </>
  );
};
