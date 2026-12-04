import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { SECURITY_CONTENT } from '../../content/landingContent';
import { RevealSection } from './MotionPrimitives';

export const SecuritySection: React.FC = () => {
  return (
    <RevealSection id="security" className="py-16 sm:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-bold uppercase tracking-wider text-[#7C51B0] mb-2">
            {SECURITY_CONTENT.eyebrow}
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#252532]">
            {SECURITY_CONTENT.heading}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {SECURITY_CONTENT.points.map((point) => (
            <div
              key={point.title}
              className="rounded-2xl bg-white border border-[#E8DDF5] p-5 shadow-2xs space-y-2.5"
            >
              <div className="w-8 h-8 rounded-lg bg-[#E8DDF5] text-[#5D3A8E] flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-[#252532]">{point.title}</h3>
              <p className="text-xs text-neutral-600 leading-relaxed">{point.description}</p>
            </div>
          ))}
        </div>
      </div>
    </RevealSection>
  );
};
