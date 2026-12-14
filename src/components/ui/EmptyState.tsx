import React from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="glass-subtle rounded-2xl py-12 px-6 text-center flex flex-col items-center justify-center">
      <div className="w-14 h-14 rounded-2xl bg-linear-to-br from-powder to-lavender flex items-center justify-center text-[#3D8CE5] mb-4 shadow-sm">
        {icon ?? <Inbox className="w-7 h-7" aria-hidden="true" />}
      </div>
      <h3 className="font-display text-base font-bold text-[#25354C]">{title}</h3>
      <p className="text-sm text-ink-muted mt-1.5 max-w-md leading-relaxed">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
