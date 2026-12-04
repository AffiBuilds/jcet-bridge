import React from 'react';
import { Bot, FileText, User } from 'lucide-react';
import { AI_COMPANION_CONTENT } from '../../content/landingContent';
import { RevealSection } from './MotionPrimitives';

export const AiCompanionSection: React.FC = () => {
  return (
    <RevealSection id="ai-companion" className="py-16 sm:py-20 bg-white/60 border-y border-[#E8DDF5]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5 space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-[#7C51B0]">
            {AI_COMPANION_CONTENT.eyebrow}
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#252532]">
            {AI_COMPANION_CONTENT.heading}
          </h2>
          <p className="text-sm text-neutral-600 leading-relaxed">
            Retrieves relevant syllabus chunks from approved CSE course notes and cites the exact module and page.
          </p>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-2xl bg-white border border-[#E8DDF5] p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E8DDF5]">
              <span className="text-xs font-bold text-[#252532]">JCET AI Companion</span>
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#F8F7FB] border border-[#E8DDF5] text-neutral-500">
                {AI_COMPANION_CONTENT.sampleLabel}
              </span>
            </div>

            <div className="flex items-start gap-2.5 justify-end">
              <div className="rounded-xl bg-[#7C51B0] text-white px-3.5 py-2.5 text-xs max-w-md">
                {AI_COMPANION_CONTENT.userQuestion}
              </div>
              <div className="w-7 h-7 rounded-full bg-[#E8DDF5] text-[#5D3A8E] flex items-center justify-center shrink-0">
                <User className="w-3.5 h-3.5" />
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="w-7 h-7 rounded-full bg-[#252532] text-white flex items-center justify-center shrink-0">
                <Bot className="w-3.5 h-3.5" />
              </div>
              <div className="rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] p-3.5 space-y-2.5 max-w-lg">
                <p className="text-xs text-[#252532] leading-relaxed">
                  {AI_COMPANION_CONTENT.assistantAnswer}
                </p>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#E8DDF5] text-[11px] font-mono font-semibold text-[#7C51B0]">
                  <FileText className="w-3 h-3" />
                  <span>{AI_COMPANION_CONTENT.sourceLine}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </RevealSection>
  );
};
