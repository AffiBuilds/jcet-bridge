import React from 'react';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
}) => {
  return (
    <div className="rounded-2xl bg-white border border-[#E8DDF5] p-8 text-center space-y-3">
      {icon && (
        <div className="w-11 h-11 rounded-xl bg-[#E8DDF5] text-[#5D3A8E] flex items-center justify-center mx-auto">
          {icon}
        </div>
      )}
      <h3 className="text-sm font-bold text-[#252532]">{title}</h3>
      <p className="text-xs text-neutral-500 max-w-md mx-auto leading-relaxed">{description}</p>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
};
