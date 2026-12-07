import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, Search, Settings, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle } from './ThemeToggle';
import { IconButton } from './ui/IconButton';
import { Input } from './ui/Input';

interface HeaderProps {
  onMenuToggle: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

function getInitials(name?: string): string {
  if (!name) return 'JB';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const Header: React.FC<HeaderProps> = ({
  onMenuToggle,
  searchQuery,
  onSearchChange,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const semesterLabel =
    user && 'semester' in user && user.semester ? `Sem ${user.semester}` : user?.role || '';

  return (
    <header className="sticky top-0 z-30 bg-[#F8F7FB]/90 backdrop-blur-md border-b border-[#E8DDF5]/80 px-4 sm:px-6 lg:px-8 py-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 max-w-xl">
          <IconButton
            label="Open mobile menu"
            onClick={onMenuToggle}
            className="lg:hidden shrink-0"
          >
            <Menu className="w-4 h-4" />
          </IconButton>

          <div className="relative w-full">
            <form
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                const query = searchQuery.trim();
                if (query) navigate(`/dashboard/search?q=${encodeURIComponent(query)}`);
              }}
            >
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search dashboard by subject code or keyword..."
                aria-label="Search dashboard"
                className="pl-9 pr-9"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    if (location.pathname === '/dashboard/search') {
                      navigate('/dashboard/search', { replace: true });
                    }
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/dashboard/ai')}
            aria-label="Ask AI"
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#E29AD0] via-[#9E84E8] to-[#7BA5F2] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-4 h-4 shrink-0"
              aria-hidden="true"
            >
              <ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(30 12 12)" />
              <ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(-30 12 12)" />
              <ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(90 12 12)" />
            </svg>
            <span>Ask AI</span>
          </button>

          <ThemeToggle />

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              className="flex items-center gap-2.5 pl-2 pr-3 py-1 rounded-2xl bg-white border border-[#E8DDF5] cursor-pointer hover:border-[#C8B4E8] transition-all shadow-2xs"
            >
              <div className="w-8 h-8 rounded-xl bg-[#C8B4E8] text-[#252532] font-bold text-xs flex items-center justify-center">
                {getInitials(user?.name)}
              </div>
              <div className="hidden md:flex flex-col text-left">
                <span className="text-xs font-bold text-[#252532] leading-tight">
                  {user?.name?.split(' ')[0] || 'Account'}
                </span>
                <span className="text-[10px] font-medium text-neutral-500">
                  CSE {semesterLabel ? `· ${semesterLabel}` : ''}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-[#E8DDF5] shadow-xl p-2 z-50 space-y-1">
                <div className="px-3 py-2 border-b border-[#E8DDF5]">
                  <p className="text-xs font-bold text-[#252532] truncate">{user?.name}</p>
                  <p className="text-[11px] font-mono text-neutral-500 truncate">
                    {user?.idNumber}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate('/dashboard/settings');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#252532] hover:bg-[#F8F7FB] cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-neutral-500" />
                  <span>Account Settings</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    logout();
                    navigate('/login', { replace: true });
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-rose-600" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
