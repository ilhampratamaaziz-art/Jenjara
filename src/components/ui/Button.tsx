import React from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'success' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

interface LinkButtonProps extends LinkProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-linear-to-r from-sky-600 to-cyan-600 text-white shadow-[0_8px_22px_-6px_rgba(2,132,199,0.52)] hover:from-sky-700 hover:to-cyan-700 border border-white/40',
  secondary:
    'bg-white/80 text-ink border border-sky-200 hover:bg-white hover:border-primary shadow-[0_4px_14px_-6px_rgba(14,165,233,0.20)]',
  soft:
    'bg-powder/80 text-primary-deep border border-sky-300 hover:bg-powder hover:border-primary',
  success:
    'bg-linear-to-r from-[#179E62] to-[#29C27B] text-white shadow-[0_8px_20px_-6px_rgba(16,185,129,0.48)] hover:from-[#128954] hover:to-[#20B26E] border border-white/30',
  danger:
    'bg-linear-to-r from-[#E64D66] to-[#F47284] text-white shadow-[0_8px_20px_-6px_rgba(230,77,102,0.45)] hover:from-[#D43F58] hover:to-[#EC6074] border border-white/30',
  ghost:
    'bg-transparent text-[#4D5D73] hover:bg-powder/55 hover:text-[#25354C] border border-transparent',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3.5 py-1.5 text-xs gap-1.5 rounded-xl',
  md: 'min-h-10 px-4 py-2 text-sm gap-2 rounded-xl',
  lg: 'min-h-11 px-5 py-2.5 text-sm gap-2 rounded-2xl',
};

const baseStyle =
  'inline-flex items-center justify-center font-semibold leading-snug text-center tracking-[-0.01em] max-w-full transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98] disabled:opacity-55 disabled:pointer-events-none cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-1';

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  className = '',
  disabled,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${baseStyle} ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
      {...rest}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>
      )}
      <span className="min-w-0 wrap-break-word">{children}</span>
      {!loading && rightIcon && <span className="inline-flex shrink-0">{rightIcon}</span>}
    </button>
  );
}

export function LinkButton({
  variant = 'primary',
  size = 'md',
  leftIcon,
  rightIcon,
  className = '',
  children,
  ...rest
}: LinkButtonProps) {
  return (
    <Link
      className={`${baseStyle} ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
      {...rest}
    >
      {leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>}
      <span className="min-w-0 wrap-break-word">{children}</span>
      {rightIcon && <span className="inline-flex shrink-0">{rightIcon}</span>}
    </Link>
  );
}
