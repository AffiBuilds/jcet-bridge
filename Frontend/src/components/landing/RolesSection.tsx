import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { ROLES_CONTENT } from '../../content/landingContent';
import { RevealSection } from './MotionPrimitives';

export const RolesSection: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [userInteracted, setUserInteracted] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion || userInteracted) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % ROLES_CONTENT.tabs.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [prefersReducedMotion, userInteracted]);

  const activeTab = ROLES_CONTENT.tabs[activeIndex];

  return (
    <RevealSection id="roles" className="py-16 sm:py-20 bg-white/60 border-y border-[#E8DDF5]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="max-w-2xl mb-8">
          <p className="text-xs font-bold uppercase tracking-wider text-[#7C51B0] mb-2">
            {ROLES_CONTENT.eyebrow}
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#252532]">
            {ROLES_CONTENT.heading}
          </h2>
        </div>

        <div className="flex flex-wrap gap-2 mb-6" role="tablist" aria-label="Portal roles">
          {ROLES_CONTENT.tabs.map((tab, idx) => {
            const selected = idx === activeIndex;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setUserInteracted(true);
                  setActiveIndex(idx);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#7C51B0] text-white'
                    : 'bg-white border border-[#E8DDF5] text-neutral-700 hover:bg-[#E8DDF5]/40'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl bg-white border border-[#E8DDF5] p-6 sm:p-8 shadow-2xs grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <h3 className="text-xl font-bold text-[#252532]">{activeTab.label}</h3>
            <p className="text-sm text-neutral-600">{activeTab.tagline}</p>

            <ul className="space-y-2.5 pt-2">
              {activeTab.benefits.map((benefit) => (
                <li key={benefit} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#252532]">
                  <span className="mt-0.5 w-5 h-5 rounded-full bg-[#E8DDF5] text-[#5D3A8E] flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3" />
                  </span>
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-5 rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] p-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[#7C51B0]">
              What you can do
            </div>
            <div className="space-y-2">
              {activeTab.activities.map((activity) => (
                <div
                  key={activity}
                  className="px-3 py-2.5 rounded-lg bg-white border border-[#E8DDF5] text-xs font-medium text-[#252532]"
                >
                  {activity}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </RevealSection>
  );
};
