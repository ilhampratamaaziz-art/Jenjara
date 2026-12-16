import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../core/theme/themeContext';
import { preloadBackdropAssets } from './backdropAssets';

interface ThemeToggleProps {
  className?: string;
  compact?: boolean;
}

/**
 * Signature JENJARA Aqua / Midnight Navy Pill Day/Night Toggle.
 * Smoothly rotates & crossfades Sun <-> Moon icon inside a glowing sliding knob.
 */
export function ThemeToggle({ className = '', compact = false }: ThemeToggleProps) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Beralih ke Mode Siang (Light Mode)' : 'Beralih ke Mode Malam (Dark Mode)'}
      title={isDark ? 'Mode Malam aktif — klik untuk Mode Siang' : 'Mode Siang aktif — klik untuk Mode Malam'}
      onPointerEnter={() => void preloadBackdropAssets(isDark ? 'light' : 'dark', true)}
      onFocus={() => void preloadBackdropAssets(isDark ? 'light' : 'dark', true)}
      onClick={(e) => toggleTheme(e.currentTarget)}
      data-testid="theme-toggle"
      className={`jenjara-theme-toggle relative inline-flex items-center rounded-full p-1 cursor-pointer select-none shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 ${
        compact ? 'w-14 h-8' : 'w-12 h-7 sm:w-16 sm:h-9'
      } ${isDark ? 'is-dark' : 'is-light'} ${className}`}
    >
      {/* Subtle track glyphs */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-1.5 sm:left-2 transition-opacity duration-700 ${
          isDark ? 'opacity-50 text-sky-200/75' : 'opacity-0'
        }`}
      >
        <Sun className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
      </span>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute right-1.5 sm:right-2 transition-opacity duration-700 ${
          isDark ? 'opacity-0' : 'opacity-55 text-sky-950/60'
        }`}
      >
        <Moon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
      </span>

      {/* Sliding luminous knob */}
      <span
        aria-hidden="true"
        className={`jenjara-theme-knob relative z-10 flex items-center justify-center rounded-full shadow-sm ${
          compact ? 'w-6 h-6' : 'w-5 h-5 sm:w-7 sm:h-7'
        } ${
          isDark
            ? compact
              ? 'translate-x-6'
              : 'translate-x-5 sm:translate-x-7'
            : 'translate-x-0'
        }`}
      >
        <Sun
          className={`absolute w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-600 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isDark ? 'opacity-0 -rotate-90 scale-50' : 'opacity-100 rotate-0 scale-100'
          }`}
        />
        <Moon
          className={`absolute w-3.5 h-3.5 sm:w-4 sm:h-4 text-white transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isDark ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 rotate-90 scale-50'
          }`}
        />
      </span>
    </button>
  );
}
