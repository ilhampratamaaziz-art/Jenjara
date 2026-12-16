import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, useReducedMotion, type HTMLMotionProps } from 'framer-motion';
import { InitialLoadContext, useInitialLoad } from './initialLoadContext';
import { useIsDesktopMd } from '../core/theme/useIsDesktopMd';
import {
  dropdownVariants,
  initialPageTransitionVariants,
  loadingVariants,
  modalContentVariants,
  pageTransitionMobileVariants,
  pageTransitionReducedVariants,
  pageTransitionVariants,
  sidebarIndicatorTransition,
  staggerContainerVariants,
  staggerItemReducedVariants,
  staggerItemVariants,
  toastVariants,
} from './variants';

interface BaseMotionProps extends HTMLMotionProps<'div'> {
  children?: React.ReactNode;
  className?: string;
}

export const OPENING_SEEN_STORAGE_KEY = 'jenjara_opening_seen_v1';

function hasSeenOpeningAnimation(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(OPENING_SEEN_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function markOpeningAnimationSeen(): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(OPENING_SEEN_STORAGE_KEY, '1');
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}

/**
 * Tracks whether the app is currently performing its one-time Initial Page Load entrance.
 * When `forceReveal` is true (fresh transition from FirstEntryIntro "Masuk"),
 * the cinematic logo burst and dashboard reveal always play regardless of prior localStorage state.
 */
export function InitialLoadProvider({
  children,
  forceReveal = false,
}: {
  children: React.ReactNode;
  forceReveal?: boolean;
}) {
  const { pathname } = useLocation();
  const [isInitialLoad, setIsInitialLoad] = useState<boolean>(
    () => forceReveal || !hasSeenOpeningAnimation(),
  );
  const firstPathnameRef = useRef(pathname);

  useEffect(() => {
    if (pathname !== firstPathnameRef.current && isInitialLoad) {
      markOpeningAnimationSeen();
      setIsInitialLoad(false);
    }
  }, [pathname, isInitialLoad]);

  useEffect(() => {
    if (!isInitialLoad) return;
    const timer = window.setTimeout(() => {
      markOpeningAnimationSeen();
      setIsInitialLoad(false);
    }, 1350);
    return () => window.clearTimeout(timer);
  }, [isInitialLoad]);

  const effectiveInitialLoad = isInitialLoad && pathname === firstPathnameRef.current;

  return (
    <InitialLoadContext.Provider value={effectiveInitialLoad}>
      {children}
    </InitialLoadContext.Provider>
  );
}

/**
 * Shared layoutId navigation pill indicator.
 * Moves smoothly between items inside LayoutGroup without unmounting or jumping.
 */
export function NavigationIndicator({
  layoutId = 'jenjara-sidebar-active-indicator',
  className = '',
}: {
  layoutId?: string;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.span
      layoutId={layoutId}
      aria-hidden="true"
      transition={prefersReduced ? { duration: 0.08 } : sidebarIndicatorTransition}
      className={
        className ||
        'absolute inset-0 rounded-2xl bg-linear-to-r from-primary-strong/95 via-primary/95 to-accent/95 shadow-[0_10px_26px_-6px_rgba(14,165,233,0.52),inset_0_1px_0_rgba(255,255,255,0.48)] border border-white/35'
      }
    />
  );
}

/**
 * Mandatory Global Page Transition wrapper.
 * Works inside <AnimatePresence mode="wait"> keyed by location.pathname.
 * Uses pure opacity + translateY so glass panels keep their exact rectangular
 * shape and backdrop-filter material during every transition.
 */
export function PageTransition({ children, className = '', ...rest }: BaseMotionProps) {
  const prefersReduced = useReducedMotion();
  const isInitialLoad = useInitialLoad();
  const isDesktopMd = useIsDesktopMd();
  const [useInitialEntrance] = useState(() => isInitialLoad);

  const variants = prefersReduced
    ? pageTransitionReducedVariants
    : useInitialEntrance
      ? initialPageTransitionVariants
      : isDesktopMd
        ? pageTransitionVariants
        : pageTransitionMobileVariants;

  return (
    <motion.div
      variants={variants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className}
      data-testid="page-transition"
      data-entrance-mode={useInitialEntrance ? 'initial-load' : 'route-transition'}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function PageEnter({ children, className = '', ...rest }: BaseMotionProps) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{ duration: prefersReduced ? 0.1 : 0.26, ease: [0.22, 1, 0.36, 1] }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function PageExit({ children, className = '', ...rest }: BaseMotionProps) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
      transition={{ duration: prefersReduced ? 0.08 : 0.18 }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/**
 * Sequential Content Reveal Container.
 * Reveals child StaggerItems smoothly without competing exit transforms.
 */
export function StaggerContainer({
  children,
  className = '',
  staggerDelay,
  ...rest
}: BaseMotionProps & { staggerDelay?: number }) {
  const prefersReduced = useReducedMotion();
  const customVariants =
    staggerDelay && !prefersReduced
      ? {
          initial: {},
          animate: {
            transition: {
              staggerChildren: staggerDelay,
              delayChildren: 0.02,
            },
          },
        }
      : staggerContainerVariants;

  return (
    <motion.div
      variants={customVariants}
      className={className}
      data-testid="stagger-container"
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/**
 * Individual sequential reveal group inside a PageTransition or StaggerContainer.
 */
export function StaggerItem({ children, className = '', ...rest }: BaseMotionProps) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      variants={prefersReduced ? staggerItemReducedVariants : staggerItemVariants}
      className={className}
      data-testid="stagger-item"
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function ModalTransition({ children, className = '', ...rest }: BaseMotionProps) {
  return (
    <motion.div
      variants={modalContentVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function DropdownTransition({ children, className = '', ...rest }: BaseMotionProps) {
  return (
    <motion.div
      variants={dropdownVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function ToastTransition({ children, className = '', ...rest }: BaseMotionProps) {
  return (
    <motion.div
      layout
      variants={toastVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function LoadingTransition({ children, className = '', ...rest }: BaseMotionProps) {
  return (
    <motion.div
      variants={loadingVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
