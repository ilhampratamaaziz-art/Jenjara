import React from 'react';
import { useInitialLoad } from '../../motion';
import { useTheme } from '../../core/theme/themeContext';
import { DayNightBackdrop } from '../theme/DayNightBackdrop';
import { DashboardRevealWave } from '../intro/CinematicBurst';
import { ToastContainer } from '../ui/ToastContainer';
import { FloatingNavbar } from './FloatingNavbar';
import { GlobalSearchModal } from './GlobalSearchModal';
import { SettingsModal } from './SettingsModal';

/**
 * Global Demo Mode Application Shell with Floating Top Navigation.
 * Keeps navigation mounted permanently across all route transitions so layout
 * animations never unmount or flicker. Production Mode uses `ProductionShell`.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const isInitialReveal = useInitialLoad();
  const { hasManagedBackdrop } = useTheme();

  return (
    <>
      {/* Persistent Cinematic Obsidian Luxury Environment */}
      {!hasManagedBackdrop && <DayNightBackdrop />}
      <DashboardRevealWave active={isInitialReveal} />

      <div className="relative z-10 min-h-dvh w-full flex flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-70 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-primary-strong focus:text-white focus:font-semibold"
        >
          Lewati ke konten utama
        </a>

        {/* Floating Top Navigation (replaces left sidebar in Demo Mode) */}
        <FloatingNavbar />

        <div className="flex-1 min-w-0 w-full flex flex-col px-3 sm:px-6 lg:px-8 pt-20 sm:pt-22 lg:pt-24 pb-8 max-w-360 mx-auto">
          <main id="main-content" className="flex-1 min-w-0 w-full overflow-x-clip">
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
