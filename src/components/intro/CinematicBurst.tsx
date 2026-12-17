import { motion, useReducedMotion } from 'framer-motion';
import { MOTION_EASE } from '../../motion';

/**
 * Brief radial light pulse anchored behind the Sidebar / Topbar BrandLogoMark
 * right as the shared-element logo completes its flight from center-screen.
 * Triggers cleanly only during initial dashboard reveal, never on normal route switches.
 */
export function CinematicLogoBurst({ active }: { active: boolean }) {
  const prefersReduced = useReducedMotion();

  if (!active || prefersReduced) {
    return null;
  }

  return (
    <span
      aria-hidden="true"
      data-testid="energy-burst"
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
    >
      {/* Concentric champagne gold light ring */}
      <motion.span
        initial={{ scale: 0.45, opacity: 0 }}
        animate={{ scale: [0.45, 2.75, 3.5], opacity: [0, 0.8, 0] }}
        transition={{ duration: 0.36, delay: 0.62, ease: MOTION_EASE }}
        className="absolute w-10 h-10 rounded-full border-2 border-[#D6BD8A]/80 shadow-[0_0_24px_rgba(197,164,109,0.58)]"
      />
      {/* Soft warm gold luminous flash bloom */}
      <motion.span
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: [0.5, 2.15, 2.75], opacity: [0, 0.55, 0] }}
        transition={{ duration: 0.34, delay: 0.6, ease: MOTION_EASE }}
        className="absolute w-12 h-12 rounded-full bg-radial from-[#D6BD8A]/65 via-[#C5A46D]/30 to-transparent blur-sm"
      />
    </span>
  );
}

/**
 * Subtle viewport-wide ambient activation wave radiating from top-left logo landing
 * as the Dashboard reveals, then vanishing cleanly.
 */
export function DashboardRevealWave({ active }: { active: boolean }) {
  const prefersReduced = useReducedMotion();

  if (!active || prefersReduced) {
    return null;
  }

  return (
    <motion.div
      aria-hidden="true"
      data-testid="dashboard-reveal-wave"
      initial={{ opacity: 0, scale: 0.72 }}
      animate={{ opacity: [0, 0.3, 0], scale: [0.72, 1.15, 1.35] }}
      transition={{ duration: 0.52, delay: 0.6, ease: MOTION_EASE }}
      className="pointer-events-none fixed -top-24 -left-24 w-130 h-130 rounded-full z-10 bg-radial from-[#D6BD8A]/26 via-[#C5A46D]/10 to-transparent blur-2xl"
    />
  );
}
