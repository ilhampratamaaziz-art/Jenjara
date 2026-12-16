import React from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'framer-motion';
import {
  staggerGlassInitialVariants,
  staggerItemReducedVariants,
  staggerItemVariants,
  useInitialLoad,
} from '../../motion';

type GlassVariant = 'default' | 'elevated' | 'subtle' | 'floating';

interface BaseGlassCardProps {
  variant?: GlassVariant;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  /**
   * When true, renders GlassCard directly as a Framer Motion stagger-item node
   * so backdrop-filter lives on the exact animated element without an outer opacity Backdrop Root.
   */
  stagger?: boolean;
  className?: string;
  children?: React.ReactNode;
}

type GlassCardProps = BaseGlassCardProps &
  Omit<React.HTMLAttributes<HTMLDivElement>, keyof BaseGlassCardProps> &
  Partial<Pick<HTMLMotionProps<'div'>, 'variants' | 'initial' | 'animate' | 'exit'>>;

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
  stagger = false,
  className = '',
  children,
  ...rest
}: GlassCardProps) {
  const prefersReduced = useReducedMotion();
  const isInitialLoad = useInitialLoad();
  const [useInitialReveal] = React.useState(() => isInitialLoad);
  const combinedClass = `rounded-2xl min-w-0 ${variantClasses[variant]} ${paddingClasses[padding]} ${className}`;

  if (stagger) {
    const variants = prefersReduced
      ? staggerItemReducedVariants
      : useInitialReveal
        ? staggerGlassInitialVariants
        : staggerItemVariants;

    return (
      <motion.div
        variants={variants}
        data-testid="stagger-item"
        className={combinedClass}
        {...(rest as HTMLMotionProps<'div'>)}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <div className={combinedClass} {...(rest as React.HTMLAttributes<HTMLDivElement>)}>
      {children}
    </div>
  );
}
