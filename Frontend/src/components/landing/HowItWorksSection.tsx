import React from 'react';
import { BellRing, BookMarked, UserCheck } from 'lucide-react';
import { HOW_IT_WORKS_CONTENT } from '../../content/landingContent';
import { RevealSection } from './MotionPrimitives';

export const HowItWorksSection: React.FC = () => {
  return (
    <RevealSection id="how-it-works" className="py-16 sm:py-20 bg-white/60 border-y border-[#E8DDF5]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-bold uppercase tracking-wider text-[#7C51B0] mb-2">
            {HOW_IT_WORKS_CONTENT.eyebrow}
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#252532]">
            {HOW_IT_WORKS_CONTENT.heading}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {HOW_IT_WORKS_CONTENT.steps.map((step, idx) => (
            <div
              key={step.number}
              className="rounded-2xl bg-white border border-[#E8DDF5] p-6 shadow-2xs flex flex-col justify-between gap-5"
            >
              <div className="space-y-2.5">
                <span className="inline-block font-mono text-xs font-bold text-[#7C51B0]">
                  {step.number}
                </span>
                <h3 className="text-base font-bold text-[#252532]">{step.title}</h3>
                <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                  {step.description}
                </p>
              </div>

              {idx === 0 && (
                <div className="rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] p-3 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] text-neutral-500">Student USN</div>
                    <div className="text-xs font-mono font-bold text-[#252532]">2JH24CS001</div>
                  </div>
                  <UserCheck className="w-4 h-4 text-emerald-600" />
                </div>
              )}

              {idx === 1 && (
                <div className="rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] p-3 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] text-neutral-500">Action</div>
                    <div className="text-xs font-semibold text-[#252532]">
                      Notes · Assignments · Library
                    </div>
                  </div>
                  <BookMarked className="w-4 h-4 text-[#7C51B0]" />
                </div>
              )}

              {idx === 2 && (
                <div className="rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] p-3 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] text-neutral-500">WhatsApp Alert</div>
                    <div className="text-xs font-semibold text-[#252532]">
                      Pickup &amp; due-date reminder
                    </div>
                  </div>
                  <BellRing className="w-4 h-4 text-emerald-600" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </RevealSection>
  );
};
