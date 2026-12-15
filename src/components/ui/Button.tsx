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
    'bg-linear-to-r from-[#509FEB] to-[#72B9F6] text-white shadow-[0_8px_20px_-6px_rgba(74,154,232,0.55)] hover:from-[#3F91E3] hover:to-[#63AEF3] border border-white/40',
  secondary:
    'bg-white/85 text-ink border border-[#C6DCF5] hover:bg-white hover:border-primary shadow-[0_4px_14px_-6px_rgba(102,146,204,0.22)]',
  soft:
    'bg-powder/80 text-[#266BB5] border border-[#B9DCFA] hover:bg-powder hover:border-primary',
  success:
    'bg-linear-to-r from-[#45BC7E] to-success text-white shadow-[0_8px_20px_-6px_rgba(69,188,126,0.5)] hover:from-[#39AA6F] hover:to-[#56C086] border border-white/30',
  danger:
    'bg-linear-to-r from-[#F06B80] to-danger text-white shadow-[0_8px_20px_-6px_rgba(240,107,128,0.45)] hover:from-[#E35970] hover:to-[#F7788B] border border-white/30',
  ghost:
    'bg-transparent text-[#4D5D73] hover:bg-powder/55 hover:text-[#25354C] border border-transparent',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3.5 py-1.5 text-xs gap-1.5 rounded-xl',
  md: 'min-h-10 px-4 py-2 text-sm gap-2 rounded-xl',
  lg: 'min-h-11 px-5 py-2.5 text-sm gap-2 rounded-2xl',
};

const baseStyle =
  'inline-flex items-center justify-center font-semibold leading-snug text-center tracking-[-0.01em] max-w-full transition-all duration-150 ease-out active:scale-[0.98] disabled:opacity-55 disabled:pointer-events-none cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-1';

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
