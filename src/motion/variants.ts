import type { Transition, Variants } from 'framer-motion';

export const MOTION_EASE = [0.22, 1, 0.36, 1] as const;
export const MOTION_EXIT_EASE = [0.4, 0, 1, 1] as const;

export const MOTION_TIMINGS = {
  sidebarIndicator: 0.3,
  sidebarResize: 0.3,
  pageExit: 0.18,
  pageEnter: 0.26,
  staggerDelay: 0.055,
  buttonInteraction: 0.15,
  modal: 0.22,
  dropdown: 0.18,
  toast: 0.22,
} as const;

export const sidebarIndicatorTransition: Transition = {
  type: 'spring',
  stiffness: 400,
  damping: 34,
  mass: 0.85,
};

/* =========================================================
   STAGE 1 — INITIAL APPLICATION SHELL ENTRANCE (Once/Load)
   ========================================================= */
export const initialShellBgVariants: Variants = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    transition: { duration: 0.36, ease: MOTION_EASE },
  },
};

export const initialSidebarVariants: Variants = {
  initial: { opacity: 0, x: -24 },
  animate: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.48, delay: 0.16, ease: MOTION_EASE },
  },
};

export const initialTopbarVariants: Variants = {
  initial: { opacity: 0, y: -14 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.42, delay: 0.28, ease: MOTION_EASE },
  },
};

export const initialShellReducedVariants: Variants = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    transition: { duration: 0.12 },
  },
};

/* =========================================================
   STAGE 2 & 3 — CINEMATIC DASHBOARD REVEAL (after Logo Flight + Energy Burst)
   Scale 0.975 -> 1 + translateY 12 -> 0 + stagger cascade
   ========================================================= */
export const initialPageTransitionVariants: Variants = {
  initial: {
    opacity: 1,
    y: 12,
  },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
      delay: 0.4,
      ease: MOTION_EASE,
      delayChildren: 0.44,
      staggerChildren: 0.06,
    },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: {
      duration: MOTION_TIMINGS.pageExit,
      ease: MOTION_EXIT_EASE,
    },
  },
};

export const staggerGlassInitialVariants: Variants = {
  initial: {
    opacity: 0,
    y: 12,
    scale: 0.975,
  },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.46,
      ease: MOTION_EASE,
    },
  },
};

/* =========================================================
   PROTECTED GLOBAL PAGE-TO-PAGE TRANSITION SYSTEM
   Pure opacity + small translateY: keeps every glass panel intact,
   rectangular, and free of backdrop-filter flicker or folding.
   ========================================================= */
export const pageTransitionVariants: Variants = {
  initial: {
    opacity: 0,
    y: 10,
  },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: MOTION_TIMINGS.pageEnter,
      ease: MOTION_EASE,
      staggerChildren: MOTION_TIMINGS.staggerDelay,
      delayChildren: 0.02,
    },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: {
      duration: MOTION_TIMINGS.pageExit,
      ease: MOTION_EXIT_EASE,
    },
  },
};

export const pageTransitionMobileVariants: Variants = {
  initial: {
    opacity: 0,
    y: 4,
  },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.14,
      ease: MOTION_EASE,
    },
  },
  exit: {
    opacity: 0,
    transition: {
      duration: 0.08,
      ease: MOTION_EXIT_EASE,
    },
  },
};

export const pageTransitionReducedVariants: Variants = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    transition: { duration: 0.12 },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.08 },
  },
};

export const staggerContainerVariants: Variants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: MOTION_TIMINGS.staggerDelay,
      delayChildren: 0.02,
    },
  },
};

export const staggerItemVariants: Variants = {
  initial: {
    opacity: 0,
    y: 10,
  },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.26,
      ease: MOTION_EASE,
    },
  },
};

export const staggerItemReducedVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.1 } },
};

export const modalBackdropVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.18 } },
  exit: { opacity: 0, transition: { duration: 0.16 } },
};

export const modalContentVariants: Variants = {
  initial: { opacity: 0, scale: 0.97, y: 10 },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: MOTION_TIMINGS.modal, ease: MOTION_EASE },
  },
  exit: {
    opacity: 0,
    scale: 0.98,
    y: 6,
    transition: { duration: 0.16, ease: MOTION_EXIT_EASE },
  },
};

export const dropdownVariants: Variants = {
  initial: { opacity: 0, y: -6 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_TIMINGS.dropdown, ease: MOTION_EASE },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: 0.14, ease: MOTION_EXIT_EASE },
  },
};

export const toastVariants: Variants = {
  initial: { opacity: 0, x: 20 },
  animate: {
    opacity: 1,
    x: 0,
    transition: { duration: MOTION_TIMINGS.toast, ease: MOTION_EASE },
  },
  exit: {
    opacity: 0,
    x: 16,
    transition: { duration: 0.18, ease: MOTION_EXIT_EASE },
  },
};

export const loadingVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.15 } },
};
