import React from 'react';

type GlassVariant = 'default' | 'elevated' | 'subtle' | 'floating';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: GlassVariant;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const variantClasses: Record<GlassVariant, string> = {
  default: 'glass-card',
  elevated: 'glass-card-elevated',
  subtle: 'glass-subtle',
  floating: 'glass-floating',
};

const paddingClasses = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-7',
};

export function GlassCard({
  variant = 'default',
  padding = 'md',
  className = '',
  children,
  ...rest
}: GlassCardProps) {
  return (
    <div
      className={`rounded-2xl ${variantClasses[variant]} ${paddingClasses[padding]} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
