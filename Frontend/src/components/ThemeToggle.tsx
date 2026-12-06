import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface ThemeToggleProps {
  className?: string;
  showText?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  className = '',
  showText = false,
}) => {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      type="button"
      className={`inline-flex items-center justify-center ${
        showText ? 'gap-1.5 sm:gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2' : 'h-8 w-8 p-0'
      } rounded-xl text-xs font-bold transition-all duration-200 border cursor-pointer active:scale-95 shadow-2xs select-none ${
        theme === 'light'
          ? 'bg-white hover:bg-[#E8DDF5]/70 text-[#252532] border-[#E8DDF5]'
          : 'bg-[#262438] hover:bg-[#342F4B] text-[#F3F1FA] border-[#38344F]'
      } ${className}`}
      aria-label={theme === 'light' ? 'Switch to Dark theme' : 'Switch to Light theme'}
      title={theme === 'light' ? 'Switch to Dark theme' : 'Switch to Light theme'}
    >
      {theme === 'light' ? (
        <>
          <Moon className="w-3.5 h-3.5 text-[#7c51b0]" />
          {showText && <span>Switch to Dark</span>}
        </>
      ) : (
        <>
          <Sun className="w-3.5 h-3.5 text-[#F8E7A9]" />
          {showText && <span>Switch to Light</span>}
        </>
      )}
    </button>
  );
};
