import React from 'react';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

interface StatusPillProps {
  tone?: StatusTone;
  label: string;
  className?: string;
}

const TONE_CLASSES: Record<StatusTone, { wrap: string; dot: string }> = {
  success: {
    wrap: 'bg-[#D5EBE5] text-emerald-950 border-emerald-200',
    dot: 'bg-emerald-600',
  },
  warning: {
    wrap: 'bg-[#F8E7A9] text-amber-950 border-amber-200',
    dot: 'bg-amber-600',
  },
  danger: {
    wrap: 'bg-rose-50 text-rose-800 border-rose-200',
    dot: 'bg-rose-600',
  },
  info: {
    wrap: 'bg-[#E8DDF5] text-[#4A2E73] border-[#C8B4E8]',
    dot: 'bg-[#7C51B0]',
  },
  neutral: {
    wrap: 'bg-[#F8F7FB] text-neutral-700 border-[#E8DDF5]',
    dot: 'bg-neutral-500',
  },
};

export const StatusPill: React.FC<StatusPillProps> = ({
  tone = 'neutral',
  label,
  className = '',
}) => {
  const styles = TONE_CLASSES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold ${styles.wrap} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${styles.dot}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};
