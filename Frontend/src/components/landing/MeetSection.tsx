import React from 'react';
import { MEET_CONTENT } from '../../content/landingContent';
import { RevealSection } from './MotionPrimitives';

export const MeetSection: React.FC = () => {
  return (
    <RevealSection className="py-16 sm:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-bold uppercase tracking-wider text-[#7C51B0] mb-2">
            {MEET_CONTENT.eyebrow}
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#252532]">
            {MEET_CONTENT.heading}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {MEET_CONTENT.points.map((point) => (
            <div
              key={point.number}
              className="rounded-2xl bg-white border border-[#E8DDF5] p-6 shadow-2xs space-y-3"
            >
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#E8DDF5] text-[#5D3A8E] font-mono text-xs font-bold">
                {point.number}
              </span>
              <h3 className="text-base font-bold text-[#252532]">{point.title}</h3>
              <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                {point.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </RevealSection>
  );
};
