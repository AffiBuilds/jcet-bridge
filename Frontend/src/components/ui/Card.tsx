import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
}

export const Card: React.FC<CardProps> = ({ children, className = '' }) => {
  return (
    <div
      className={`rounded-2xl bg-white border border-[#E8DDF5] shadow-2xs p-5 ${className}`}
    >
      {children}
    </div>
  );
};
