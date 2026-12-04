import React from 'react';
import { Calendar, Check, MessageSquare } from 'lucide-react';
import { WORKS_WITH_CONTENT } from '../../content/landingContent';
import { RevealSection } from './MotionPrimitives';

export const WorksWithSection: React.FC = () => {
  return (
    <RevealSection className="py-16 sm:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-bold uppercase tracking-wider text-[#7C51B0] mb-2">
            {WORKS_WITH_CONTENT.eyebrow}
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#252532]">
            {WORKS_WITH_CONTENT.heading}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {WORKS_WITH_CONTENT.items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white border border-[#E8DDF5] p-6 shadow-2xs space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#E8DDF5] text-[#5D3A8E] flex items-center justify-center shrink-0">
                    {item.id === 'whatsapp' ? (
                      <MessageSquare className="w-5 h-5" />
                    ) : (
                      <Calendar className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#252532]">{item.title}</h3>
                    <p className="text-xs text-neutral-500">{item.subtitle}</p>
                  </div>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                    item.status === 'Coming soon'
                      ? 'bg-[#F8E7A9] text-amber-950'
                      : 'bg-[#D5EBE5] text-emerald-900'
                  }`}
                >
                  {item.status}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                {item.description}
              </p>

              <ul className="space-y-2 pt-2 border-t border-[#E8DDF5]">
                {item.highlights.map((h) => (
                  <li key={h} className="flex items-center gap-2 text-xs text-[#252532]">
                    <Check className="w-3.5 h-3.5 text-[#7C51B0] shrink-0" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </RevealSection>
  );
};
