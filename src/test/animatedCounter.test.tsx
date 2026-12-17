import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnimatedCounter } from '../components/ui/AnimatedCounter';

describe('AnimatedCounter', () => {
  let rafCallbacks: FrameRequestCallback[] = [];
  let nowMs = 0;

  beforeEach(() => {
    rafCallbacks = [];
    nowMs = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const flushToTime = (t: number) => {
    nowMs = t;
    const pending = [...rafCallbacks];
    rafCallbacks = [];
    for (const cb of pending) {
      cb(t);
    }
  };

  it('animates to exact final value with formatting and exposes final value to screen readers immediately', () => {
    render(
      <AnimatedCounter
        value={1250}
        durationMs={800}
        format={(n) => `${Math.round(n).toLocaleString('id-ID')}%`}
      />,
    );

    // Screen-reader text immediately contains the exact final formatted value
    const srOnly = screen.getByText('1.250%');
    expect(srOnly).toHaveClass('sr-only');

    // Visual animated span starts at 0% and is aria-hidden
    const visual = srOnly.previousElementSibling as HTMLElement;
    expect(visual).toHaveAttribute('aria-hidden', 'true');
    expect(visual.textContent).toBe('0%');

    // First animation frame anchors start time at t=0
    flushToTime(0);
    expect(visual.textContent).toBe('0%');

    // Midpoint (400ms / 800ms -> eased > 50% due to cubic ease-out)
    flushToTime(400);
    expect(visual.textContent).not.toBe('0%');
    expect(visual.textContent).not.toBe('1.250%');

    // Completion
    flushToTime(800);
    expect(visual.textContent).toBe('1.250%');
  });

  it('does not restart animation on unrelated re-renders when value is unchanged', () => {
    const rafSpy = vi.mocked(window.requestAnimationFrame);
    const { rerender } = render(<AnimatedCounter value={42} durationMs={500} />);
    flushToTime(0);
    flushToTime(500);

    const callsAfterComplete = rafSpy.mock.calls.length;
    rerender(<AnimatedCounter value={42} durationMs={500} className="text-lg" />);
    expect(rafSpy.mock.calls.length).toBe(callsAfterComplete);
  });

  it('animates smoothly to updated value when stats change (e.g. after approval/rejection)', () => {
    const { container, rerender } = render(<AnimatedCounter value={10} durationMs={600} />);
    flushToTime(0);
    flushToTime(600);
    const visual = container.querySelector('[aria-hidden="true"]') as HTMLElement;
    const srOnly = container.querySelector('.sr-only') as HTMLElement;
    expect(visual.textContent).toBe('10');
    expect(srOnly.textContent).toBe('10');

    rerender(<AnimatedCounter value={11} durationMs={600} />);
    expect(srOnly.textContent).toBe('11');
    flushToTime(600);
    flushToTime(1200);
    expect(visual.textContent).toBe('11');
  });

  it('never renders negative values when rAF timestamp precedes performance.now()', () => {
    nowMs = 1000;
    const { container } = render(<AnimatedCounter value={12} durationMs={820} />);
    const visual = container.querySelector('[aria-hidden="true"]') as HTMLElement;

    // Simulate Chrome vsync callback timestamp earlier than mount performance.now()
    const firstPending = [...rafCallbacks];
    rafCallbacks = [];
    for (const cb of firstPending) {
      cb(880);
    }
    expect(visual.textContent).toBe('0');
    expect(visual.textContent).not.toContain('-');

    flushToTime(1700);
    expect(visual.textContent).toBe('12');
  });

  it('renders final value immediately with zero rAF when prefers-reduced-motion is enabled', () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));

    try {
      const rafSpy = vi.mocked(window.requestAnimationFrame);
      const { container } = render(<AnimatedCounter value={99} durationMs={800} />);
      expect(rafSpy).not.toHaveBeenCalled();
      expect(container.querySelector('[aria-hidden="true"]')?.textContent).toBe('99');
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });
});
