import { useEffect, useState } from 'react';
import { useTheme } from '../../core/theme/themeContext';
import { getBackdropUrl, preloadBackdropAssets } from './backdropAssets';

/**
 * Cinematic Modern Executive Office + Clear Urban Cityscape Environment.
 * Serves responsive WebP backgrounds (44-46 KB mobile, 122-123 KB desktop),
 * rendering only the active theme on first paint so decode/TBT stay ultra-low.
 */
export function DayNightBackdrop() {
  const { isDark } = useTheme();
  const [secondaryReady, setSecondaryReady] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768,
  );

  useEffect(() => {
    void preloadBackdropAssets(isDark ? 'dark' : 'light');
  }, [isDark]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobileViewport(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Mount opposite theme layer immediately on first theme toggle or calmly after initial load settles.
  useEffect(() => {
    const timer = window.setTimeout(() => setSecondaryReady(true), 6000);
    return () => window.clearTimeout(timer);
  }, []);

  const dayUrl = getBackdropUrl('light');
  const nightUrl = getBackdropUrl('dark');
  const showDayBg = !isDark || secondaryReady;
  const showNightBg = isDark || secondaryReady;

  return (
    <div
      aria-hidden="true"
      className="jenjara-ambient-bg"
      data-theme-scene={isDark ? 'dark' : 'light'}
    >
      {/* Layer 1 — Pixel-Aligned Daylight Modern Office & Detailed Urban Skyline */}
      {showDayBg && (
        <div
          className="jenjara-bg-layer jenjara-bg-day"
          style={{
            backgroundImage: `url("${dayUrl}")`,
            opacity: isDark ? 0 : 1,
          }}
        />
      )}

      {/* Layer 2 — Pixel-Aligned Nighttime Modern Office & Glowing City Lights */}
      {showNightBg && (
        <div
          className="jenjara-bg-layer jenjara-bg-night"
          style={{
            backgroundImage: `url("${nightUrl}")`,
            opacity: isDark ? 1 : 0,
          }}
        />
      )}

      {/* Layer 3 — Natural Aqua Daylight Wash Entering Through Office Glass */}
      {showDayBg && (
        <div
          className="jenjara-ambient-lighting jenjara-lighting-day"
          style={{ opacity: isDark ? 0 : 1 }}
        />
      )}

      {/* Layer 4 — Midnight Interior Ambience & Skyline Reflection Wash */}
      {showNightBg && (
        <div
          className="jenjara-ambient-lighting jenjara-lighting-night"
          style={{ opacity: isDark ? 1 : 0 }}
        />
      )}

      {/* Layer 5 — Animated Twinkling Urban City Lights (Desktop only; mobile WebP already contains lights) */}
      {showNightBg && !isMobileViewport && (
        <div
          className={`jenjara-city-lights ${isDark ? 'is-active' : ''}`}
          style={{ opacity: isDark ? 0.72 : 0 }}
        />
      )}

      {/* Layer 6 — Animated Celestial Sun Visible in Upper-Right Office Sky */}
      {showDayBg && (
        <div className={`jenjara-celestial jenjara-sun ${isDark ? 'is-hidden' : 'is-visible'}`}>
          <div className="jenjara-sun-halo" />
          <div className="jenjara-sun-core" />
        </div>
      )}

      {/* Layer 7 — Animated Celestial Full Moon Aligned in Upper-Right Office Sky */}
      {showNightBg && (
        <div className={`jenjara-celestial jenjara-moon ${isDark ? 'is-visible' : 'is-hidden'}`}>
          <div className="jenjara-moon-halo" />
          <div className="jenjara-moon-core">
            <span className="jenjara-moon-crater jenjara-moon-crater-1" />
            <span className="jenjara-moon-crater jenjara-moon-crater-2" />
            <span className="jenjara-moon-crater jenjara-moon-crater-3" />
          </div>
        </div>
      )}

      {/* Layer 8 — Subtle Center Readability Veil (preserves crisp skyscrapers through windows) */}
      <div
        className="jenjara-readability-scrim"
        style={{ opacity: isDark ? 0.2 : 0.14 }}
      />
    </div>
  );
}
