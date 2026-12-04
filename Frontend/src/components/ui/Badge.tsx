import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  tone?: 'purple' | 'neutral' | 'mint';
  className?: string;
}

const BADGE_CLASSES = {
  purple: 'bg-[#E8DDF5] text-[#5D3A8E] border-[#C8B4E8]',
  neutral: 'bg-[#F8F7FB] text-neutral-700 border-[#E8DDF5]',
  mint: 'bg-[#D5EBE5] text-emerald-950 border-emerald-200',
};

export const Badge: React.FC<BadgeProps> = ({
  children,
  tone = 'purple',
  className = '',
}) => {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold ${BADGE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
};
