import React from 'react';
import { MARQUEE_CONTENT } from '../../content/landingContent';

export const SubjectsMarquee: React.FC = () => {
  const repeated = [...MARQUEE_CONTENT.subjects, ...MARQUEE_CONTENT.subjects];

  return (
    <section className="py-8 border-y border-[#E8DDF5] bg-white/60 overflow-hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 mb-4 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
          {MARQUEE_CONTENT.label}
        </p>
      </div>

      <div className="relative group overflow-hidden">
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-24 bg-gradient-to-r from-[#F8F7FB] to-transparent z-10"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-24 bg-gradient-to-l from-[#F8F7FB] to-transparent z-10"
          aria-hidden="true"
        />

        <div className="animate-jcet-marquee gap-3 px-4">
          {repeated.map((sub, idx) => (
            <div
              key={`${sub.code}-${idx}`}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#E8DDF5] shadow-2xs shrink-0"
            >
              <span className="font-mono text-xs font-bold text-[#7C51B0]">{sub.code}</span>
              <span className="text-xs font-medium text-[#252532] whitespace-nowrap">
                {sub.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
