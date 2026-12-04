import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  MessageSquare,
  X,
  Send,
  Bot,
  User,
  ArrowRight,
  Maximize2,
  Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AI_KNOWLEDGE_BASE } from '../data/mockData';

interface FloatingChatbotProps {
  isInside?: boolean;
}

export const FloatingChatbot: React.FC<FloatingChatbotProps> = ({ isInside = false }) => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [inputQuery, setInputQuery] = useState('');
  const [chatLog, setChatLog] = useState<Array<{ sender: 'user' | 'bot'; text: string }>>([
    {
      sender: 'bot',
      text: 'Hey! I am your JCET Academic AI Assistant. Ask formula derivations, algorithm breakdowns, or IA blueprint questions!',
    },
  ]);
  const [isTyping, setIsTyping] = useState(false);

  const handleButtonClick = () => {
    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          mode: 'login',
          from: '/dashboard/ai-assistant',
          authRequiredMessage: 'Login Required: Please sign in with your JCET student account to access the Academic AI Chatbot.',
        },
      });
    } else {
      setIsOpen(!isOpen);
    }
  };

  const handleSend = (textToSend?: string) => {
    const q = (textToSend || inputQuery).trim();
    if (!q) return;

    setChatLog((prev) => [...prev, { sender: 'user', text: q }]);
    setInputQuery('');
    setIsTyping(true);

    const lower = q.toLowerCase();
    let reply = '';
    if (lower.includes('dijkstra') || lower.includes('algorithm') || lower.includes('daa')) {
      reply = AI_KNOWLEDGE_BASE.dijkstra.answer;
    } else if (lower.includes('syllabus') || lower.includes('network') || lower.includes('module')) {
      reply = AI_KNOWLEDGE_BASE.syllabus.answer;
    } else if (lower.includes('sgpa') || lower.includes('cgpa') || lower.includes('credit')) {
      reply = AI_KNOWLEDGE_BASE.sgpa.answer;
    } else if (lower.includes('agile') || lower.includes('sprint') || lower.includes('assignment')) {
      reply = AI_KNOWLEDGE_BASE.agile.answer;
    } else {
      reply = `**JCET Academic AI**: Regarding "${q}", this topic is part of your 6th Sem VTU curriculum. Make sure to draw neat block diagrams for IA-2 step marks! Check Academic Resources tab for lecture notes.`;
    }

    setTimeout(() => {
      setChatLog((prev) => [...prev, { sender: 'bot', text: reply }]);
      setIsTyping(false);
    }, 450);
  };

  const handleLoginRedirect = () => {
    navigate('/login', {
      state: {
        mode: 'login',
        from: '/dashboard/ai-assistant',
        authRequiredMessage: 'Login Required: Please sign in with your JCET student account to access the Academic AI Chatbot.',
      },
    });
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      
      {/* Floating Popover Window */}
      {isOpen && (
        <div className="mb-4 w-[340px] sm:w-[380px] bg-white dark:bg-[#1E1E2D] rounded-3xl border border-[#E8DDF5] dark:border-white/10 shadow-2xl overflow-hidden flex flex-col max-h-[500px] animate-in fade-in zoom-in-95 duration-200">
          
          {/* Header */}
          <div className="px-5 py-4 bg-gradient-to-r from-[#7C51B0] to-[#553b7d] text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-[#F8E7A9]" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="text-sm font-bold font-['Space_Grotesk'] leading-tight">JCET AI Assistant</h4>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                </div>
                <p className="text-[10px] text-white/80">VTU 2022 Scheme • 24/7 Academic Tutor</p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {isAuthenticated && (
                <button
                  onClick={() => {
                    setIsOpen(false);
                    navigate('/dashboard/ai-assistant');
                  }}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-white/90 hover:text-white transition-colors"
                  title="Open Fullscreen Assistant"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white/90 hover:text-white transition-colors"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body Content */}
          {!isAuthenticated ? (
            /* Unauthenticated View: Prompt to Login */
            <div className="p-6 text-center space-y-4 bg-[#F8F7FB] dark:bg-[#14141F]">
              <div className="w-14 h-14 rounded-2xl bg-[#E8DDF5] dark:bg-[#2C243B] text-[#7C51B0] dark:text-[#C8B4E8] flex items-center justify-center mx-auto shadow-2xs">
                <Lock className="w-7 h-7" />
              </div>
              <div>
                <h5 className="text-base font-bold text-[#252532] dark:text-neutral-100">Student Login Required</h5>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1 leading-relaxed">
                  The JCET Academic AI is tuned specifically for students. Sign in with your USN to ask algorithm doubts, summarize modules, and access IA exam question banks!
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-white dark:bg-[#1E1E2D] border border-[#E8DDF5] dark:border-white/10 text-left text-xs text-neutral-600 dark:text-neutral-300 space-y-1">
                <span className="font-bold text-[#553b7d] dark:text-[#C8B4E8] block text-[11px] uppercase tracking-wider">Features Unlocked After Sign In:</span>
                <p>• 5-minute study cheatsheets for all 6th Sem courses</p>
                <p>• Step-by-step algorithms & IA-2 exam weightages</p>
                <p>• VTU credit SGPA / CGPA calculations</p>
              </div>

              <button
                onClick={handleLoginRedirect}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#C8B4E8] hover:bg-[#B89FE0] text-[#252532] text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
              >
                <span>Sign In to Access Chatbot</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            /* Authenticated Mini Chat View */
            <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-[#1E1E2D]">
              {/* Message Feed */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[300px]">
                {chatLog.map((item, idx) => (
                  <div
                    key={idx}
                    className={`flex gap-2 max-w-[90%] ${
                      item.sender === 'user' ? 'ml-auto flex-row-reverse' : 'mr-auto'
                    }`}
                  >
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 text-[10px] ${
                        item.sender === 'user'
                          ? 'bg-[#C8B4E8] text-[#252532]'
                          : 'bg-[#E8DDF5] dark:bg-[#2C243B] text-[#553b7d] dark:text-[#C8B4E8]'
                      }`}
                    >
                      {item.sender === 'user' ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                    </div>
                    <div
                      className={`p-3 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                        item.sender === 'user'
                          ? 'bg-[#252532] text-white rounded-tr-none'
                          : 'bg-[#F8F7FB] dark:bg-[#14141F] border border-[#E8DDF5] dark:border-white/10 text-neutral-800 dark:text-neutral-200 rounded-tl-none'
                      }`}
                    >
                      {item.text}
                    </div>
                  </div>
                ))}

                {isTyping && (
                  <div className="flex gap-2 mr-auto items-center text-xs text-neutral-400">
                    <div className="w-6 h-6 rounded-lg bg-[#E8DDF5] dark:bg-[#2C243B] flex items-center justify-center text-[#553b7d] dark:text-[#C8B4E8]">
                      <Bot className="w-3.5 h-3.5" />
                    </div>
                    <span className="animate-pulse">Thinking...</span>
                  </div>
                )}
              </div>

              {/* Quick Prompt Chips */}
              <div className="px-3 py-1.5 bg-[#F8F7FB] dark:bg-[#14141F] border-t border-[#E8DDF5] dark:border-white/10 flex gap-1.5 overflow-x-auto scrollbar-none">
                {["Dijkstra's steps", "Module 3 summary", "SGPA formula"].map((chip, i) => (
                  <button
                    key={i}
                    onClick={() => handleSend(chip)}
                    className="text-[10px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#1E1E2D] border border-[#E8DDF5] dark:border-white/10 text-neutral-700 dark:text-neutral-300 hover:bg-[#E8DDF5] dark:hover:bg-[#2C243B] whitespace-nowrap cursor-pointer transition-colors"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {/* Input Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="p-3 border-t border-[#E8DDF5] dark:border-white/10 flex items-center gap-2 bg-white dark:bg-[#1E1E2D]"
              >
                <input
                  type="text"
                  value={inputQuery}
                  onChange={(e) => setInputQuery(e.target.value)}
                  placeholder="Ask any syllabus doubt..."
                  className="flex-1 px-3 py-2 rounded-xl bg-[#F8F7FB] dark:bg-[#14141F] border border-[#E8DDF5] dark:border-white/10 text-xs text-[#252532] dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-[#C8B4E8]"
                />
                <button
                  type="submit"
                  disabled={!inputQuery.trim() || isTyping}
                  className="p-2 rounded-xl bg-[#C8B4E8] text-[#252532] disabled:opacity-40 hover:bg-[#bfa5e7] transition-all cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}

        </div>
      )}

      {/* Floating Trigger Button */}
      <button
        onClick={handleButtonClick}
        className="group relative flex items-center gap-2.5 px-4 py-3 rounded-full bg-gradient-to-r from-[#7C51B0] to-[#553b7d] hover:from-[#6d44a0] hover:to-[#49316d] text-white shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer border-2 border-white/80 dark:border-white/20"
        aria-label="Open JCET AI Chatbot"
        title={isAuthenticated ? 'Open JCET AI Chatbot' : 'JCET Chatbot (Sign In Required)'}
      >
        <div className="relative">
          <Sparkles className="w-5 h-5 text-[#F8E7A9] animate-pulse" />
          <span className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border-2 border-[#553b7d] ${isAuthenticated ? 'bg-emerald-400' : 'bg-amber-400'}`} />
        </div>
        <span className="text-xs font-bold font-['Space_Grotesk'] tracking-wide">
          {isOpen ? 'Close AI' : 'JCET Chatbot'}
        </span>
        {!isAuthenticated && (
          <span className="text-[9px] bg-white/25 px-1.5 py-0.5 rounded-full font-mono uppercase tracking-wider">
            Login
          </span>
        )}
      </button>

    </div>
  );
};
