import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  initialShellBgVariants,
  initialShellReducedVariants,
  initialTopbarVariants,
} from '../../motion';
import { ToastContainer } from '../ui/ToastContainer';
import { GlobalSearchModal } from './GlobalSearchModal';
import { SettingsModal } from './SettingsModal';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

/**
 * Global Application Shell.
 * Stays mounted permanently across all route transitions so Sidebar, Topbar,
 * and active indicator layout animations never unmount or flicker.
 * Orchestrates Stage 1 (Initial Application Shell Entrance) once on mount.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const prefersReduced = useReducedMotion();

  return (
    <>
      {/* Stage 1a — Ambient Pastel Glass Environment */}
      <motion.div
        aria-hidden="true"
        className="jenjara-ambient-bg"
        variants={prefersReduced ? initialShellReducedVariants : initialShellBgVariants}
        initial="initial"
        animate="animate"
      />

      <div className="min-h-screen w-full px-3 sm:px-5 py-4 max-w-[1520px] mx-auto flex gap-4 lg:gap-6">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#4A9AE8] focus:text-white focus:font-semibold"
        >
          Lewati ke konten utama
        </a>

        {/* Stage 1b — Sidebar Entrance */}
        <Sidebar />

        <div className="flex-1 min-w-0 flex flex-col gap-5">
          {/* Stage 1c — Topbar Entrance */}
          <motion.div
            variants={prefersReduced ? initialShellReducedVariants : initialTopbarVariants}
            initial="initial"
            animate="animate"
            className="sticky top-4 z-30"
          >
            <Topbar />
          </motion.div>

          <main id="main-content" className="flex-1 min-w-0 pb-10">
            {children}
          </main>
        </div>

        {/* Global Interaction Layer */}
        <GlobalSearchModal />
        <SettingsModal />
        <ToastContainer />
      </div>
    </>
  );
}
