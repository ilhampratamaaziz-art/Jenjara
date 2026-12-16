import React from 'react';
import { useInitialLoad } from '../../motion';
import { useTheme } from '../../core/theme/themeContext';
import { DayNightBackdrop } from '../theme/DayNightBackdrop';
import { DashboardRevealWave } from '../intro/CinematicBurst';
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
  const isInitialReveal = useInitialLoad();
  const { hasManagedBackdrop } = useTheme();

  return (
    <>
      {/* Stage 1a — Persistent Cinematic Day/Night Glass Environment */}
      {!hasManagedBackdrop && <DayNightBackdrop />}
      <DashboardRevealWave active={isInitialReveal} />

      <div className="relative z-10 min-h-screen w-full px-3 sm:px-6 lg:px-10 py-4 sm:py-5 max-w-360 mx-auto flex gap-4 lg:gap-6">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-70 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-primary-strong focus:text-white focus:font-semibold"
        >
          Lewati ke konten utama
        </a>

        {/* Stage 1b — Sidebar Entrance */}
        <Sidebar />

        <div className="flex-1 min-w-0 w-full flex flex-col gap-5">
          {/* Stage 1c — Topbar Entrance (glass-topbar directly on motion.header) */}
          <Topbar />

          <main id="main-content" className="flex-1 min-w-0 w-full pb-10">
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
