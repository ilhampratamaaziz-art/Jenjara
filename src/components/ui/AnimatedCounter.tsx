import { useLayoutEffect, useRef } from 'react';

interface AnimatedCounterProps {
  /** Exact numerical target value to display. */
  value: number;
  /** Animation duration in milliseconds (default: 820ms). */
  durationMs?: number;
  /** Optional formatter (e.g., thousands separator, currency, percentage). */
  format?: (n: number) => string;
  /** Optional className applied to the outer inline container. */
  className?: string;
}

const defaultFormat = (n: number) => Math.round(n).toLocaleString('id-ID');

function prefersReducedMotion(): boolean {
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

/**
 * Lightweight, zero-dependency animated number counter.
 * - Uses useLayoutEffect + requestAnimationFrame + cubic ease-out, mutating
 *   an empty span's textContent strictly via ref so React never overwrites
 *   an active animation frame during unrelated parent re-renders.
 * - Respects prefers-reduced-motion (writes final value synchronously before paint).
 * - Exposes only the exact final formatted value to screen readers via sr-only text.
 * - Uses tabular-nums to prevent layout shifts while digits count up.
 */
export function AnimatedCounter({
  value,
  durationMs = 820,
  format = defaultFormat,
  className = '',
}: AnimatedCounterProps) {
  const displayRef = useRef<HTMLSpanElement | null>(null);
  const lastTargetRef = useRef<number | null>(null);
  const currentValueRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const formatRef = useRef(format);

  useLayoutEffect(() => {
    formatRef.current = format;
  }, [format]);

  const finalFormatted = format(value);

  useLayoutEffect(() => {
    const node = displayRef.current;
    if (!node) return;

    // Never restart if the target value has not changed on unrelated re-renders.
    if (lastTargetRef.current === value) {
      return;
    }

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const from = lastTargetRef.current === null ? 0 : currentValueRef.current;
    lastTargetRef.current = value;

    if (prefersReducedMotion() || durationMs <= 0 || from === value) {
      currentValueRef.current = value;
      node.textContent = formatRef.current(value);
      return;
    }

    let startTime: number | null = null;

    const step = (now: number) => {
      if (startTime === null) {
        startTime = now;
      }
      const elapsed = Math.max(0, now - startTime);
      const progress = Math.min(1, Math.max(0, elapsed / durationMs));
      // Smooth cubic ease-out (subtle, calm deceleration, no bounce)
      const eased = 1 - Math.pow(1 - progress, 3);
      const rawNext = from + (value - from) * eased;
      const next = Object.is(rawNext, -0) ? 0 : rawNext;
      currentValueRef.current = next;
      node.textContent = formatRef.current(next);

      if (progress < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        currentValueRef.current = value;
        node.textContent = formatRef.current(value);
        rafRef.current = null;
      }
    };

    node.textContent = formatRef.current(from);
    rafRef.current = window.requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [value, durationMs]);

  return (
    <span className={`tabular-nums ${className}`}>
      <span ref={displayRef} aria-hidden="true" />
      <span className="sr-only">{finalFormatted}</span>
    </span>
  );
}
