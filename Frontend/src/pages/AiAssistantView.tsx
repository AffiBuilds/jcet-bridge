import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronDown,
  FileText,
  Loader2,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { aiApi, ApiError, subjectsApi } from '../services/api';
import type { AiChatSource, SubjectItem } from '../types/api';
import {
  FilePreviewModal,
  type PreviewFileTarget,
} from '../components/FilePreviewModal';
import { useAuth } from '../context/AuthContext';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  subjectCode?: string;
  sources?: AiChatSource[];
  isError?: boolean;
}

const OrbitalAiIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(30 12 12)" />
    <ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(-30 12 12)" />
    <ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(90 12 12)" />
  </svg>
);

const QUICK_PROMPTS = [
  { label: 'What is an alphabet? (BCS503)', question: 'What is an alphabet? Give examples.', subjectCode: 'BCS503' },
  { label: 'PEAS question marks? (BCS515B)', question: 'How many marks is the PEAS question?', subjectCode: 'BCS515B' },
  { label: 'Agile topics in CIE-1? (BCS501)', question: 'Which agile topics came up?', subjectCode: 'BCS501' },
];

export const AiAssistantView: React.FC = () => {
  const { user } = useAuth();
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [mode, setMode] = useState<'chat' | 'subject'>('chat');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<PreviewFileTarget | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void subjectsApi
      .getSubjects()
      .then(({ subjects: loaded }) => setSubjects(loaded))
      .catch(() => {
        // Non-fatal: chat still works without subject dropdown
      });
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendQuestion = async (rawQuestion: string, overrideSubject?: string) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed || loading) return;

    const activeSubject = overrideSubject ?? selectedSubject;
    if (overrideSubject) {
      setSelectedSubject(overrideSubject);
    }

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      subjectCode: activeSubject !== 'ALL' ? activeSubject : undefined,
    };

    setMessages((prev) => [...prev, userMsg]);
    setQuestion('');
    setLoading(true);

    try {
      const response = await aiApi.chat({
        question: trimmed,
        subjectCode: activeSubject !== 'ALL' ? activeSubject : undefined,
      });

      const assistantMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: response.answer,
        sources: response.sources,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errorText =
        err instanceof ApiError
          ? err.message
          : 'Could not reach the AI assistant right now. Please try again.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: errorText,
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(question);
  };

  const hasStarted = messages.length > 0;
  const userSem = user && 'semester' in user && user.semester ? user.semester : null;
  const sortedSubjects = [...subjects].sort((a, b) => {
    if (userSem && a.semester !== b.semester) {
      if (a.semester === userSem) return -1;
      if (b.semester === userSem) return 1;
    }
    return a.semester - b.semester || a.code.localeCompare(b.code);
  });

  const renderInputBar = (centered: boolean) => (
    <form onSubmit={handleSubmit} className="w-full max-w-2xl mx-auto">
      <div
        className={`flex items-center gap-2 rounded-full bg-white border border-[#E8DDF5] px-3 py-2 shadow-lg shadow-[#C8B4E8]/15 focus-within:border-[#7C51B0] transition-all ${
          centered ? 'min-h-[54px]' : 'min-h-[50px]'
        }`}
      >
        <button
          type="button"
          onClick={() => setShowFilters((prev) => !prev)}
          title="Filter by subject"
          aria-label="Toggle subject filter"
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
            showFilters || selectedSubject !== 'ALL'
              ? 'bg-[#C8B4E8]/35 text-[#7C51B0]'
              : 'text-neutral-500 hover:bg-[#F8F7FB] hover:text-[#252532]'
          }`}
        >
          <Plus className="h-4 w-4" />
        </button>

        <input
          ref={inputRef}
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={1000}
          placeholder="Ask anything from uploaded notes, assignments, or IA papers..."
          aria-label="Ask AI question"
          className="flex-1 bg-transparent text-sm text-[#252532] placeholder:text-neutral-400 focus:outline-none min-w-0"
        />

        <div className="relative flex items-center shrink-0">
          <select
            aria-label="Filter AI context by subject"
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="appearance-none rounded-full bg-[#F8F7FB] border border-[#E8DDF5] pl-3 pr-7 py-1.5 text-xs font-semibold text-[#252532] hover:border-[#C8B4E8] focus:outline-none cursor-pointer max-w-[130px] truncate"
          >
            <option value="ALL">Auto (All)</option>
            {sortedSubjects.map((s) => (
              <option key={s.code} value={s.code}>
                {s.code}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-neutral-500" />
        </div>

        <button
          type="submit"
          disabled={!question.trim() || loading}
          aria-label="Send question"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#7C51B0] text-white hover:bg-[#6a429b] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ArrowUp className="h-4 w-4" />
          )}
        </button>
      </div>

      {showFilters && (
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 px-2">
          <button
            type="button"
            onClick={() => setSelectedSubject('ALL')}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
              selectedSubject === 'ALL'
                ? 'bg-[#252532] text-white'
                : 'bg-white border border-[#E8DDF5] text-neutral-600 hover:border-[#C8B4E8]'
            }`}
          >
            All Subjects
          </button>
          {sortedSubjects.slice(0, 9).map((s) => (
            <button
              key={s.code}
              type="button"
              onClick={() => setSelectedSubject(s.code)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                selectedSubject === s.code
                  ? 'bg-[#7C51B0] text-white'
                  : 'bg-white border border-[#E8DDF5] text-neutral-600 hover:border-[#C8B4E8]'
              }`}
            >
              {s.code}
            </button>
          ))}
        </div>
      )}
    </form>
  );

  return (
    <div className="relative flex flex-col min-h-[calc(100vh-8.5rem)] rounded-3xl bg-[radial-gradient(ellipse_at_center,rgba(200,180,232,0.22)_0%,rgba(248,247,251,0)_72%)] px-3 sm:px-6 py-4">
      {!hasStarted ? (
        <div className="flex flex-1 flex-col items-center justify-center text-center py-10">
          <h1 className="font-['Space_Grotesk'] text-2xl sm:text-3xl font-bold tracking-tight text-[#252532] mb-6">
            Where should we start?
          </h1>

          {renderInputBar(true)}

          <div className="mt-5 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('chat');
                setShowFilters(false);
                inputRef.current?.focus();
              }}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                mode === 'chat'
                  ? 'bg-[#E8DDF5] text-[#252532] shadow-2xs'
                  : 'text-neutral-500 hover:text-[#252532]'
              }`}
            >
              Chat
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('subject');
                setShowFilters(true);
                inputRef.current?.focus();
              }}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                mode === 'subject'
                  ? 'bg-[#E8DDF5] text-[#252532] shadow-2xs'
                  : 'text-neutral-500 hover:text-[#252532]'
              }`}
            >
              By Subject
            </button>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-2 max-w-2xl">
            {QUICK_PROMPTS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => void sendQuestion(item.question, item.subjectCode)}
                className="rounded-full bg-white/80 border border-[#E8DDF5] px-3.5 py-1.5 text-xs font-medium text-neutral-600 hover:border-[#C8B4E8] hover:text-[#252532] transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between max-w-3xl w-full mx-auto pb-3 border-b border-[#E8DDF5]/70">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-r from-[#E29AD0] via-[#9E84E8] to-[#7BA5F2] text-white">
                <OrbitalAiIcon className="h-4 w-4" />
              </div>
              <span className="text-sm font-bold text-[#252532]">JCET Ask AI</span>
              {selectedSubject !== 'ALL' && (
                <span className="rounded-full bg-[#E8DDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#7C51B0]">
                  {selectedSubject}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setQuestion('');
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E8DDF5] px-3 py-1.5 text-xs font-semibold text-neutral-600 hover:text-[#252532] hover:border-[#C8B4E8] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New chat
            </button>
          </div>

          <div className="flex-1 overflow-y-auto py-6 space-y-5 max-w-3xl w-full mx-auto">
            {messages.map((msg) =>
              msg.role === 'user' ? (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#C8B4E8]/40 border border-[#C8B4E8]/60 px-4 py-2.5 text-sm text-[#252532]">
                    {msg.subjectCode && (
                      <span className="mr-2 inline-block rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold text-[#7C51B0]">
                        {msg.subjectCode}
                      </span>
                    )}
                    <span>{msg.content}</span>
                  </div>
                </div>
              ) : (
                <div key={msg.id} className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-[#E29AD0] via-[#9E84E8] to-[#7BA5F2] text-white mt-0.5">
                    <OrbitalAiIcon className="h-4 w-4" />
                  </div>
                  <div
                    className={`flex-1 rounded-2xl border px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.isError
                        ? 'bg-rose-50 border-rose-200 text-rose-800'
                        : 'bg-white border-[#E8DDF5] text-[#252532] shadow-2xs'
                    }`}
                  >
                    {msg.content}

                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-[#E8DDF5]/70">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2">
                          Sources
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {Array.from(
                            new Map(
                              msg.sources.map((src) => [
                                `${src.subjectCode}-${src.pageNumber}-${src.fileUrl}`,
                                src,
                              ])
                            ).values()
                          ).map((src, idx) => (
                            <button
                              key={`${src.subjectCode}-${src.pageNumber}-${idx}`}
                              type="button"
                              onClick={() =>
                                setPreviewTarget({
                                  title: src.title,
                                  subtitle: `${src.subjectCode} · Page ${src.pageNumber}`,
                                  url: src.fileUrl,
                                  filename: `${src.subjectCode}_${src.title}`,
                                })
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F8F7FB] border border-[#E8DDF5] px-2.5 py-1 text-xs font-medium text-[#252532] hover:border-[#7C51B0] hover:text-[#7C51B0] transition-colors cursor-pointer"
                            >
                              <FileText className="h-3.5 w-3.5 text-[#7C51B0]" />
                              <span>
                                {src.subjectCode} · p.{src.pageNumber}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )
            )}

            {loading && (
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-[#E29AD0] via-[#9E84E8] to-[#7BA5F2] text-white">
                  <OrbitalAiIcon className="h-4 w-4 animate-spin" />
                </div>
                <div className="rounded-2xl border border-[#E8DDF5] bg-white px-4 py-3 text-xs text-neutral-500 flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7C51B0]" />
                  Searching uploaded notes and papers...
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="pt-3 sticky bottom-0 bg-gradient-to-t from-[#F8F7FB] via-[#F8F7FB]/90 to-transparent">
            {renderInputBar(false)}
          </div>
        </>
      )}

      <FilePreviewModal file={previewTarget} onClose={() => setPreviewTarget(null)} />
    </div>
  );
};
