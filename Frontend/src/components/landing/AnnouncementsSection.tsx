import React from 'react';
import { ArrowRight, Megaphone, Pin } from 'lucide-react';
import { ANNOUNCEMENTS_SECTION_CONTENT } from '../../content/landingContent';
import { RevealSection } from './MotionPrimitives';

export const AnnouncementsSection: React.FC = () => {
  const { composer } = ANNOUNCEMENTS_SECTION_CONTENT;

  return (
    <RevealSection className="py-16 sm:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#7C51B0] mb-2">
              {ANNOUNCEMENTS_SECTION_CONTENT.eyebrow}
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#252532]">
              {ANNOUNCEMENTS_SECTION_CONTENT.heading}
            </h2>
          </div>
          <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-white border border-[#E8DDF5] text-neutral-500">
            {ANNOUNCEMENTS_SECTION_CONTENT.sampleLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-11 gap-5 items-center">
          <div className="lg:col-span-5 rounded-2xl bg-white border border-[#E8DDF5] p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#7C51B0]">Lecturer Composer</span>
              <span className="text-[11px] text-neutral-500">{composer.category}</span>
            </div>
            <div className="rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] p-3.5 space-y-2">
              <div className="text-xs font-bold text-[#252532]">{composer.title}</div>
              <p className="text-xs text-neutral-600 leading-relaxed">{composer.body}</p>
            </div>
            <div className="flex items-center justify-between pt-1">
              <div className="flex gap-1.5">
                {composer.badges.map((b) => (
                  <span
                    key={b}
                    className="px-2 py-0.5 rounded-md bg-[#E8DDF5] text-[#5D3A8E] text-[10px] font-bold"
                  >
                    {b}
                  </span>
                ))}
              </div>
              <span className="px-3 py-1 rounded-lg bg-[#7C51B0] text-white text-[11px] font-semibold">
                Published
              </span>
            </div>
          </div>

          <div className="lg:col-span-1 flex justify-center" aria-hidden="true">
            <ArrowRight className="w-5 h-5 text-[#7C51B0] rotate-90 lg:rotate-0" />
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-white border border-[#E8DDF5] p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#252532]">
                <Megaphone className="w-3.5 h-3.5 text-[#7C51B0]" />
                Student Feed
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-semibold">
                <Pin className="w-3 h-3" />
                Live notice
              </span>
            </div>

            <div className="rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#252532]">{composer.title}</span>
                <span className="px-2 py-0.5 rounded bg-[#F8E7A9] text-amber-950 text-[10px] font-bold shrink-0">
                  Urgent
                </span>
              </div>
              <p className="text-xs text-neutral-600 leading-relaxed">{composer.body}</p>
              <div className="text-[11px] text-neutral-500 pt-1 border-t border-[#E8DDF5]">
                Posted by {composer.author}
              </div>
            </div>
          </div>
        </div>
      </div>
    </RevealSection>
  );
};
