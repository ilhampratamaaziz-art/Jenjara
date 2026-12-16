import React, { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { DayNightBackdrop } from '../../components/theme/DayNightBackdrop';
import { preloadBackdropAssets } from '../../components/theme/backdropAssets';
import {
  THEME_STORAGE_KEY,
  ThemeContext,
  type ThemeMode,
  type ThemeTransitionOrigin,
} from './themeContext';

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition?: () => void;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void | Promise<void>) => ViewTransitionLike;
};

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';

  const domTheme = document.documentElement.dataset.theme;
  if (domTheme === 'dark' || domTheme === 'light') {
    return domTheme;
  }

  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') {
      return stored;
    }
  } catch {
    // Ignore storage errors in restricted contexts.
  }

  try {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore matchMedia errors in test environments.
  }

  return 'light';
}

function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

function resolveOriginCoords(origin?: ThemeTransitionOrigin): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 0, y: 0 };

  if (origin && 'getBoundingClientRect' in origin) {
    const rect = origin.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      return {
        x: Math.round(rect.left + rect.width / 2),
        y: Math.round(rect.top + rect.height / 2),
      };
    }
  } else if (origin && typeof origin.x === 'number' && typeof origin.y === 'number') {
    return { x: origin.x, y: origin.y };
  }

  if (typeof document !== 'undefined') {
    const fallbackEl = document.querySelector('[data-testid="theme-toggle"]');
    if (fallbackEl) {
      const rect = fallbackEl.getBoundingClientRect();
      if (rect.width > 0 || rect.height > 0) {
        return {
          x: Math.round(rect.left + rect.width / 2),
          y: Math.round(rect.top + rect.height / 2),
        };
      }
    }
  }

  return {
    x: Math.max(24, window.innerWidth - 72),
    y: 44,
  };
}

function prefersReducedMotionActive(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    return false;
  }
}

export function ThemeProvider({
  children,
  withBackdrop = false,
}: {
  children: React.ReactNode;
  withBackdrop?: boolean;
}) {
  const [theme, setThemeState] = useState<ThemeMode>(() => readInitialTheme());
  const themeRef = useRef<ThemeMode>(theme);
  const activeTransitionRef = useRef<ViewTransitionLike | null>(null);

  useEffect(() => {
    themeRef.current = theme;
    applyThemeToDocument(theme);
  }, [theme]);

  // Enable smooth theme transitions only after initial paint to avoid FOUC/load flicker.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    void preloadBackdropAssets();
    const raf = window.requestAnimationFrame(() => {
      document.documentElement.dataset.themeReady = 'true';
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  // Sync with OS preference only when user has not explicitly saved a preference.
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      try {
        const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (stored === 'light' || stored === 'dark') return;
      } catch {
        // Ignore storage read errors.
      }
      const next: ThemeMode = e.matches ? 'dark' : 'light';
      themeRef.current = next;
      setThemeState(next);
    };
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handleChange);
      return () => mql.removeEventListener('change', handleChange);
    }
    return undefined;
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    themeRef.current = next;
    applyThemeToDocument(next);
    setThemeState(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors.
    }
  }, []);

  const toggleTheme = useCallback((origin?: ThemeTransitionOrigin) => {
    const next: ThemeMode = themeRef.current === 'dark' ? 'light' : 'dark';
    const commitTheme = () => {
      themeRef.current = next;
      applyThemeToDocument(next);
      setThemeState(next);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage write errors.
      }
    };

    if (typeof document === 'undefined' || typeof window === 'undefined') {
      commitTheme();
      return;
    }

    const { x, y } = resolveOriginCoords(origin);
    const root = document.documentElement;
    root.style.setProperty('--theme-origin-x', `${x}px`);
    root.style.setProperty('--theme-origin-y', `${y}px`);
    root.dataset.themeOrigin = `${x},${y}`;

    const docWithVt = document as DocumentWithViewTransition;
    const canUseViewTransition =
      typeof docWithVt.startViewTransition === 'function' &&
      !prefersReducedMotionActive() &&
      typeof root.animate === 'function';

    if (!canUseViewTransition) {
      commitTheme();
      return;
    }

    if (activeTransitionRef.current?.skipTransition) {
      try {
        activeTransitionRef.current.skipTransition();
      } catch {
        // Ignore already finished transitions.
      }
      activeTransitionRef.current = null;
      root.classList.remove('jenjara-theme-vt');
    }

    void preloadBackdropAssets();

    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );

    root.classList.add('jenjara-theme-vt');
    let transition: ViewTransitionLike;
    try {
      transition = docWithVt.startViewTransition!(() => {
        flushSync(() => {
          commitTheme();
        });
      });
    } catch {
      root.classList.remove('jenjara-theme-vt');
      commitTheme();
      return;
    }

    activeTransitionRef.current = transition;

    transition.ready
      .then(() => {
        try {
          root.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${Math.ceil(endRadius)}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 1350,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)',
            },
          );
        } catch {
          // Graceful fallback if pseudoElement animation is unsupported.
        }
      })
      .catch(() => {
        // Ignore aborted transition ready promise.
      });

    transition.finished
      .finally(() => {
        if (activeTransitionRef.current === transition) {
          activeTransitionRef.current = null;
          root.classList.remove('jenjara-theme-vt');
        }
      })
      .catch(() => {
        // Ignore aborted transition finished promise.
      });
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        hasManagedBackdrop: withBackdrop,
        setTheme,
        toggleTheme,
      }}
    >
      {withBackdrop && <DayNightBackdrop />}
      {children}
    </ThemeContext.Provider>
  );
}
