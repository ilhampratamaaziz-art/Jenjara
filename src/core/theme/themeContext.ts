import { createContext, useContext } from 'react';

export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'jenjara_theme_v1';

export type ThemeTransitionOrigin = HTMLElement | { x: number; y: number } | null | undefined;

export interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  hasManagedBackdrop: boolean;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: (origin?: ThemeTransitionOrigin) => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      theme: 'light',
      isDark: false,
      hasManagedBackdrop: false,
      setTheme: () => {},
      toggleTheme: () => {},
    };
  }
  return ctx;
}
