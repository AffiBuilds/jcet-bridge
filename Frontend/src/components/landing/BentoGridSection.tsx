import React, { useState } from 'react';
import { BENTO_CONTENT } from '../../content/landingContent';
import { RevealSection } from './MotionPrimitives';

export const BentoGridSection: React.FC = () => {
  const [ia1, setIa1] = useState(21);
  const [ia2, setIa2] = useState(24);

  const average = ((ia1 + ia2) / 2).toFixed(1);
  const isPass = Number(average) > 23;

  return (
    <RevealSection id="features" className="py-16 sm:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#7C51B0] mb-2">
              {BENTO_CONTENT.eyebrow}
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#252532]">
              {BENTO_CONTENT.heading}
            </h2>
          </div>
          <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-white border border-[#E8DDF5] text-neutral-500">
            {BENTO_CONTENT.sampleLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {BENTO_CONTENT.cards.map((card) => (
            <div
              key={card.id}
              id={card.id === 'library' ? 'library' : undefined}
              className="rounded-2xl bg-white border border-[#E8DDF5] p-5 shadow-2xs flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#E8DDF5] text-[#5D3A8E] text-[11px] font-semibold">
                  {card.chip}
                </span>
                <h3 className="text-base font-bold text-[#252532]">{card.title}</h3>
                <p className="text-xs text-neutral-600 leading-relaxed">{card.description}</p>
              </div>

              {card.id === 'notes' && (
                <div className="rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#252532]">BCS304 · Module 2 Notes</span>
                    <span className="text-[10px] font-mono text-[#7C51B0]">PDF</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-neutral-500">
                    <span>Approved · Sem 3</span>
                    <span>2.4 MB</span>
                  </div>
                </div>
              )}

              {card.id === 'papers' && (
                <div className="rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#252532]">BCS401 · IA-1 Paper</span>
                    <span className="px-2 py-0.5 rounded-md bg-[#D5EBE5] text-emerald-900 text-[10px] font-semibold">
                      Key included
                    </span>
                  </div>
                  <div className="text-[11px] text-neutral-500">
                    VTU 2022 Scheme · Max Marks: 25
                  </div>
                </div>
              )}

              {card.id === 'assignments' && (
                <div className="rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#252532]">DBMS ER Normalization</span>
                    <span className="px-2 py-0.5 rounded-md bg-[#F8E7A9] text-amber-950 text-[10px] font-semibold">
                      HIGH
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-neutral-500">
                    <span>Due Friday</span>
                    <span>Max 25 pts</span>
                  </div>
                </div>
              )}

              {card.id === 'marks' && (
                <div className="rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] p-3 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block text-[11px] text-neutral-600">
                      IA-1 (/25)
                      <input
                        type="number"
                        min={0}
                        max={25}
                        value={ia1}
                        onChange={(e) =>
                          setIa1(Math.max(0, Math.min(25, Number(e.target.value) || 0)))
                        }
                        className="mt-1 w-full px-2 py-1 rounded-lg bg-white border border-[#E8DDF5] text-xs font-mono text-[#252532]"
                      />
                    </label>
                    <label className="block text-[11px] text-neutral-600">
                      IA-2 (/25)
                      <input
                        type="number"
                        min={0}
                        max={25}
                        value={ia2}
                        onChange={(e) =>
                          setIa2(Math.max(0, Math.min(25, Number(e.target.value) || 0)))
                        }
                        className="mt-1 w-full px-2 py-1 rounded-lg bg-white border border-[#E8DDF5] text-xs font-mono text-[#252532]"
                      />
                    </label>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1 border-t border-[#E8DDF5]">
                    <span className="font-mono font-bold text-[#252532]">Avg: {average}</span>
                    <span
                      className={`text-[11px] font-semibold ${
                        isPass ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {isPass ? 'Above threshold' : 'Needs improvement'}
                    </span>
                  </div>
                </div>
              )}

              {card.id === 'library' && (
                <div className="rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] p-3 flex items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs font-semibold text-[#252532] truncate">
                      Computer Networks
                    </div>
                    <div className="text-[11px] text-neutral-500">Copy #CN-04 · Ready</div>
                  </div>
                  <div
                    className="w-10 h-10 rounded-lg bg-white border border-[#E8DDF5] p-1 grid grid-cols-3 gap-0.5 shrink-0"
                    aria-hidden="true"
                  >
                    <span className="bg-[#252532] rounded-[1px]" />
                    <span className="bg-transparent" />
                    <span className="bg-[#252532] rounded-[1px]" />
                    <span className="bg-transparent" />
                    <span className="bg-[#7C51B0] rounded-[1px]" />
                    <span className="bg-transparent" />
                    <span className="bg-[#252532] rounded-[1px]" />
                    <span className="bg-[#252532] rounded-[1px]" />
                    <span className="bg-transparent" />
                  </div>
                </div>
              )}

              {card.id === 'announcements' && (
                <div className="rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-[#E8DDF5] text-[#5D3A8E] text-[10px] font-bold">
                      Pinned
                    </span>
                    <span className="text-xs font-semibold text-[#252532] truncate">
                      IA-2 Schedule Published
                    </span>
                  </div>
                  <div className="text-[11px] text-neutral-500">
                    CSE Department · Examinations
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </RevealSection>
  );
};
