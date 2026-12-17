import React, { useCallback, useEffect } from 'react';
import { DayNightBackdrop } from '../../components/theme/DayNightBackdrop';
import {
  THEME_STORAGE_KEY,
  ThemeContext,
} from './themeContext';

function applyDarkLuxuryThemeToDocument(): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = 'dark';
  root.dataset.themeReady = 'true';
  root.style.colorScheme = 'dark';
  root.classList.add('dark');
}

/**
 * Single permanent theme provider: Dark Luxury Gold — Soft Executive.
 * Light/Dark theme switching has been permanently removed in favor of
 * consistent obsidian-and-gold executive contrast across all views.
 */
export function ThemeProvider({
  children,
  withBackdrop = false,
}: {
  children: React.ReactNode;
  withBackdrop?: boolean;
}) {
  useEffect(() => {
    applyDarkLuxuryThemeToDocument();
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    } catch {
      // Ignore storage errors in restricted contexts.
    }
  }, []);

  const noopTheme = useCallback(() => {
    applyDarkLuxuryThemeToDocument();
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme: 'dark',
        isDark: true,
        hasManagedBackdrop: withBackdrop,
        setTheme: noopTheme,
        toggleTheme: noopTheme,
      }}
    >
      {withBackdrop && <DayNightBackdrop />}
      {children}
    </ThemeContext.Provider>
  );
}
