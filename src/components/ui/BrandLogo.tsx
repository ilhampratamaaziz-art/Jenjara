import { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { MOTION_EASE } from '../../motion';

export const BRAND_EMBLEM_LAYOUT_ID = 'jenjara-brand-mark';

/**
 * Official JENJARA geometric emblem SVG (geometry, wing angles & proportions preserved).
 * Adapted for Dark Luxury Gold theme with unique per-instance gradient IDs so sibling
 * hidden desktop/mobile instances never collide in Chrome SVG paint servers.
 */
export function BrandLogoMark({
  sizePx = 36,
  layoutId,
  className = '',
}: {
  sizePx?: number;
  layoutId?: string;
  glow?: boolean;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const uid = useId().replace(/:/g, '');
  const gradId = `jenjara-gold-chevron-${uid}`;
  const svg = (
    <svg
      width={sizePx}
      height={sizePx}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="16" y1="8" x2="32" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E4CE9C" />
          <stop offset="55%" stopColor="#C5A46D" />
          <stop offset="100%" stopColor="#9D7D48" />
        </linearGradient>
      </defs>
      {/* Back layered wing (brushed bronze-stone) */}
      <path
        d="M8 21.5L16.5 13L21 17.5L12.5 26C11.2 27.3 9.1 27.3 7.8 26C6.6 24.8 6.6 22.8 8 21.5Z"
        fill="#8E7953"
        opacity="0.9"
      />
      {/* Front layered ascending chevron (champagne gold) */}
      <path
        d="M17.2 8.8C18.5 7.5 20.6 7.5 21.9 8.8L31.4 18.3C32.7 19.6 32.7 21.7 31.4 23L21.9 32.5C20.6 33.8 18.5 33.8 17.2 32.5C15.9 31.2 15.9 29.1 17.2 27.8L24.4 20.6L17.2 13.5C15.9 12.2 15.9 10.1 17.2 8.8Z"
        fill={`url(#${gradId})`}
      />
      <circle cx="13.5" cy="12" r="2.2" fill="#E4CE9C" />
    </svg>
  );

  if (layoutId && !prefersReduced) {
    return (
      <motion.div
        layoutId={layoutId}
        transition={{ duration: 0.72, ease: MOTION_EASE }}
        className={`relative flex items-center justify-center rounded-xl shrink-0 ${className}`}
        style={{ width: sizePx, height: sizePx }}
      >
        {svg}
      </motion.div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center rounded-xl shrink-0 ${className}`}
      style={{ width: sizePx, height: sizePx }}
    >
      {svg}
    </div>
  );
}

export function BrandLogo({
  collapsed = false,
  size = 'md',
  emblemLayoutId,
  inverted = false,
}: {
  collapsed?: boolean;
  size?: 'sm' | 'md' | 'lg';
  emblemLayoutId?: string;
  inverted?: boolean;
}) {
  const iconSize = size === 'lg' ? 42 : size === 'sm' ? 32 : 36;

  return (
    <div className="flex items-center gap-3 select-none">
      <BrandLogoMark sizePx={iconSize} layoutId={emblemLayoutId} glow={!inverted} />
      {!collapsed && (
        <div className="leading-tight min-w-0">
          <div
            className={`font-display font-semibold tracking-tight text-base ${
              inverted ? 'text-white' : 'text-ink'
            }`}
          >
            JENJARA
          </div>
          <div
            className={`text-[11px] font-normal ${
              inverted ? 'text-white/75' : 'text-ink-muted'
            }`}
          >
            Sistem Persetujuan Organisasi
          </div>
        </div>
      )}
    </div>
  );
}
