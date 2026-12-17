/**
 * Permanent Dark Luxury Gold — Soft Executive application canvas.
 * Renders an obsidian matte background (#101010) with ultra-subtle champagne-gold
 * ambient gradients and zero backdrop-filter or image decoding overhead.
 */
export function DayNightBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="jenjara-ambient-bg"
      data-theme-scene="dark-luxury-gold"
    />
  );
}
