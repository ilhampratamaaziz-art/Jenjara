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
    'bg-linear-to-b from-[#D6BD8A] to-[#B89459] hover:from-[#E0CA9B] hover:to-[#C5A46D] text-[#101010] font-semibold shadow-sm border border-[#E6D0A3]/35',
  secondary:
    'bg-surface-hover text-ink border border-border-strong hover:bg-[#2F2C26] hover:border-[#5D5446] shadow-xs',
  soft:
    'bg-powder text-primary-deep border border-primary/35 hover:bg-[#352C1F] hover:border-primary/55',
  success:
    'bg-[#357A54] hover:bg-[#2E6A49] text-[#F0ECE3] shadow-xs border border-[#4EA875]/35',
  danger:
    'bg-[#9B4340] hover:bg-[#873835] text-[#F0ECE3] shadow-xs border border-[#C25E5A]/35',
  ghost:
    'bg-transparent text-ink-muted hover:bg-surface-hover hover:text-ink border border-transparent',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3.5 py-1.5 text-xs gap-1.5 rounded-xl',
  md: 'min-h-10 px-4 py-2 text-sm gap-2 rounded-xl',
  lg: 'min-h-11 px-5 py-2.5 text-sm gap-2 rounded-2xl',
};

const baseStyle =
  'inline-flex items-center justify-center font-medium leading-snug text-center max-w-full transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] disabled:opacity-55 disabled:pointer-events-none cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/65 focus-visible:ring-offset-2 focus-visible:ring-offset-[#151412]';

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
