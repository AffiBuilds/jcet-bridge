import React from 'react';

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  size?: 'sm' | 'md';
}

export const IconButton: React.FC<IconButtonProps> = ({
  label,
  size = 'md',
  className = '',
  children,
  type = 'button',
  ...rest
}) => {
  const sizeClass = size === 'sm' ? 'p-1.5 rounded-lg' : 'p-2 rounded-xl';
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center border border-[#E8DDF5] bg-white hover:bg-[#F8F7FB] text-neutral-600 hover:text-[#252532] transition-colors cursor-pointer disabled:opacity-50 ${sizeClass} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};
