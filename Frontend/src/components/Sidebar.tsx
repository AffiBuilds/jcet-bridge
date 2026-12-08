import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { ChevronRight, LogOut, ShieldCheck, X } from 'lucide-react';
import { DASHBOARD_NAV_ITEMS } from '../config/navigation';
import { useAuth } from '../context/AuthContext';
import { Badge } from './ui/Badge';
import { IconButton } from './ui/IconButton';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

function getInitials(name?: string): string {
  if (!name) return 'JB';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const visibleNavItems = DASHBOARD_NAV_ITEMS.filter(
    (item) => user && item.roles.includes(user.role)
  );

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-xs lg:hidden"
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 h-dvh w-72 bg-white border-r border-[#E8DDF5] flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-20 shrink-0 px-6 border-b border-[#E8DDF5]/70 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/jcet-official-logo.png"
              alt="JCET"
              loading="lazy"
              decoding="async"
              className="w-9 h-9 object-contain"
            />
            <div>
              <span className="font-bold text-base text-[#252532] tracking-tight">
                JCET<span className="text-[#7C51B0]">-Bridge</span>
              </span>
              <p className="text-[11px] font-medium text-neutral-500">
                CSE · VTU 2022 Scheme
              </p>
            </div>
          </div>

          <IconButton
            label="Close sidebar"
            size="sm"
            onClick={onClose}
            className="lg:hidden"
          >
            <X className="w-4 h-4" />
          </IconButton>
        </div>

        <div className="px-4 pt-4 pb-2">
          <div className="p-3 rounded-2xl bg-[#F8F7FB] border border-[#E8DDF5] flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E8DDF5] flex items-center justify-center font-bold text-xs text-[#5D3A8E] shrink-0">
              {getInitials(user?.name)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-bold text-[#252532] truncate">
                  {user?.name || 'JCET User'}
                </p>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <p className="text-[11px] text-neutral-500 font-mono truncate">
                  {user?.idNumber}
                </p>
                {user?.role && (
                  <Badge tone="purple" className="text-[9px] px-1.5 py-0">
                    {user.role}
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-4 py-3 space-y-1.5" aria-label="Dashboard">
          <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
            Navigation
          </div>

          {visibleNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => {
                if (window.innerWidth < 1024) onClose();
              }}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C51B0] focus-visible:ring-offset-2 ${
                  isActive
                    ? 'bg-[#C8B4E8] text-[#252532] font-semibold shadow-xs'
                    : 'text-neutral-600 hover:bg-[#F8F7FB] hover:text-[#252532]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <item.icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#252532]' : 'text-neutral-500 group-hover:text-[#252532]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="shrink-0 p-4 border-t border-[#E8DDF5]/70 bg-white space-y-2">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <LogOut className="w-4 h-4 text-rose-600" />
              <span>Sign Out</span>
            </div>
            <ChevronRight className="w-4 h-4 text-rose-300" />
          </button>

          <div className="text-center text-[10px] text-neutral-400 pt-1">
            JCET Hubballi · VTU Belagavi
          </div>
        </div>
      </aside>
    </>
  );
};
