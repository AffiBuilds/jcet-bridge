import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock, Pause, Play, QrCode } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { HERO_CONTENT } from '../../content/landingContent';
import { useAuth } from '../../context/AuthContext';

export const HeroSection: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const prefersReducedMotion = useReducedMotion();

  const totalChips = HERO_CONTENT.mockup.completedChips.length;
  const totalStatuses = HERO_CONTENT.mockup.activeCard.statuses.length;

  const [paused, setPaused] = useState(false);
  const [tick, setTick] = useState(() => (prefersReducedMotion ? 6 : 1));

  useEffect(() => {
    if (prefersReducedMotion || paused) return;
    const interval = setInterval(() => {
      setTick((prev) => (prev + 1) % 8);
    }, 1400);
    return () => clearInterval(interval);
  }, [prefersReducedMotion, paused]);

  const effectiveTick = prefersReducedMotion ? 6 : tick;
  const visibleChipCount = Math.min(totalChips, effectiveTick + 1);
  const statusIndex =
    effectiveTick < 2 ? 0 : effectiveTick < 4 ? 1 : Math.min(totalStatuses - 1, 2);
  const currentStatus = HERO_CONTENT.mockup.activeCard.statuses[statusIndex];
  const completedStepsCount = statusIndex + 1;

  return (
    <section id="top" className="pt-10 pb-16 sm:pt-14 sm:pb-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 space-y-6"
        >
          <a
            href="#library"
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#E8DDF5] border border-[#C8B4E8] text-[#5D3A8E] text-xs font-semibold hover:bg-[#DFCFF2] transition-colors"
          >
            <span>{HERO_CONTENT.pill}</span>
          </a>

          <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-[-0.03em] leading-[1.06] text-[#252532]">
            <span className="block">{HERO_CONTENT.headlineLine1}</span>
            <span className="block text-[#7C51B0]">{HERO_CONTENT.headlineLine2}</span>
          </h1>

          <p className="text-sm sm:text-base text-neutral-600 leading-relaxed max-w-xl">
            {HERO_CONTENT.subtext}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="px-6 py-3 rounded-xl bg-[#7C51B0] hover:bg-[#6A429A] text-white text-sm font-semibold transition-colors shadow-xs"
              >
                Go to dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/signup"
                  className="px-6 py-3 rounded-xl bg-[#7C51B0] hover:bg-[#6A429A] text-white text-sm font-semibold transition-colors shadow-xs"
                >
                  {HERO_CONTENT.primaryCta}
                </Link>
                <Link
                  to="/login"
                  className="px-6 py-3 rounded-xl bg-white hover:bg-[#E8DDF5]/40 border border-[#E8DDF5] text-[#252532] text-sm font-semibold transition-colors"
                >
                  {HERO_CONTENT.secondaryCta}
                </Link>
              </>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6"
        >
          <div className="rounded-2xl bg-white border border-[#E8DDF5] shadow-sm p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E8DDF5]">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-semibold text-[#252532]">
                  CSE Semester Workspace
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#F8F7FB] border border-[#E8DDF5] text-neutral-500">
                  {HERO_CONTENT.mockup.sampleLabel}
                </span>
                {!prefersReducedMotion && (
                  <button
                    type="button"
                    onClick={() => setPaused((p) => !p)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E8DDF5] text-[11px] font-semibold text-neutral-600 hover:text-[#252532] hover:bg-[#F8F7FB] transition-colors"
                    aria-label={paused ? 'Resume preview animation' : 'Pause preview animation'}
                  >
                    {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                    <span>{paused ? 'Resume' : 'Pause'}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {HERO_CONTENT.mockup.completedChips.map((chip, idx) => {
                const visible = idx < visibleChipCount;
                return (
                  <div
                    key={chip.id}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-all duration-300 ${
                      visible
                        ? 'opacity-100 translate-y-0 bg-emerald-50/70 border-emerald-200 text-emerald-900'
                        : 'opacity-25 translate-y-1 bg-[#F8F7FB] border-[#E8DDF5] text-neutral-400'
                    }`}
                  >
                    <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                    <span>{chip.text}</span>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] text-xs text-neutral-500">
              <Clock className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              <span className="truncate">{HERO_CONTENT.mockup.queuedItem}</span>
            </div>

            <div className="rounded-xl border border-[#E8DDF5] bg-[#F8F7FB] p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#7C51B0]">
                    {HERO_CONTENT.mockup.activeCard.source}
                  </span>
                  <h2 className="text-sm font-bold text-[#252532] mt-0.5">
                    {HERO_CONTENT.mockup.activeCard.title}
                  </h2>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 transition-colors ${
                    currentStatus === 'Collected'
                      ? 'bg-[#D5EBE5] text-emerald-900'
                      : currentStatus === 'Ready'
                      ? 'bg-[#F8E7A9] text-amber-950'
                      : 'bg-[#E8DDF5] text-[#5D3A8E]'
                  }`}
                >
                  {currentStatus}
                </span>
              </div>

              <div className="space-y-2">
                {HERO_CONTENT.mockup.activeCard.steps.map((step, idx) => {
                  const done = idx < completedStepsCount;
                  return (
                    <div key={step} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                            done
                              ? 'bg-[#7C51B0] text-white'
                              : 'bg-white border border-[#E8DDF5] text-neutral-400'
                          }`}
                        >
                          {done ? <Check className="w-2.5 h-2.5" /> : idx + 1}
                        </span>
                        <span className={done ? 'text-[#252532] font-medium' : 'text-neutral-400'}>
                          {step}
                        </span>
                      </div>
                      {idx === 1 && (
                        <QrCode className="w-3.5 h-3.5 text-[#7C51B0]" aria-hidden="true" />
                      )}
                    </div>
                  );
                })}
              </div>

              <div
                className={`pt-2.5 border-t border-[#E8DDF5] text-[11px] font-medium transition-opacity duration-300 ${
                  statusIndex === 2 ? 'opacity-100 text-emerald-700' : 'opacity-55 text-neutral-500'
                }`}
              >
                {HERO_CONTENT.mockup.activeCard.resultLine}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
