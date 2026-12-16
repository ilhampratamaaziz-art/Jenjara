import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../core/theme/ThemeProvider';
import { THEME_STORAGE_KEY } from '../core/theme/themeContext';
import { ThemeToggle } from '../components/theme/ThemeToggle';
import { DayNightBackdrop } from '../components/theme/DayNightBackdrop';

describe('JENJARA Day/Night Glassmorphism Theme System', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-theme-origin');
    document.documentElement.style.removeProperty('--theme-origin-x');
    document.documentElement.style.removeProperty('--theme-origin-y');
    document.documentElement.classList.remove('dark', 'jenjara-theme-vt');
    vi.restoreAllMocks();
  });

  it('defaults to light mode and persists toggle to dark and back in localStorage', async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <DayNightBackdrop />
        <ThemeToggle />
      </ThemeProvider>,
    );

    const toggle = screen.getByTestId('theme-toggle');
    expect(toggle).toHaveAttribute('role', 'switch');
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(document.documentElement.dataset.theme).toBe('light');

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(document.documentElement.style.getPropertyValue('--theme-origin-x')).toBeTruthy();

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('triggers radial View Transition circle animation from ThemeToggle coordinates when supported', async () => {
    const user = userEvent.setup();
    const animateMock = vi.fn();
    const originalAnimate = document.documentElement.animate;
    document.documentElement.animate = animateMock;

    let resolveFinished!: () => void;
    const finishedPromise = new Promise<void>((res) => {
      resolveFinished = res;
    });
    const startViewTransitionMock = vi.fn((cb: () => void) => {
      cb();
      return {
        ready: Promise.resolve(),
        finished: finishedPromise,
      };
    });
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      value: startViewTransitionMock,
    });

    try {
      render(
        <ThemeProvider withBackdrop>
          <ThemeToggle />
        </ThemeProvider>,
      );

      const toggle = screen.getByTestId('theme-toggle');
      vi.spyOn(toggle, 'getBoundingClientRect').mockReturnValue({
        left: 900,
        top: 20,
        width: 64,
        height: 36,
        right: 964,
        bottom: 56,
        x: 900,
        y: 20,
        toJSON: () => ({}),
      });

      await user.click(toggle);

      expect(startViewTransitionMock).toHaveBeenCalledTimes(1);
      expect(document.documentElement.dataset.theme).toBe('dark');
      expect(document.documentElement.style.getPropertyValue('--theme-origin-x')).toBe('932px');
      expect(document.documentElement.style.getPropertyValue('--theme-origin-y')).toBe('38px');

      await waitFor(() => {
        expect(animateMock).toHaveBeenCalledWith(
          expect.objectContaining({
            clipPath: [
              expect.stringContaining('circle(0px at 932px 38px)'),
              expect.stringContaining('circle('),
            ],
          }),
          expect.objectContaining({
            duration: 1350,
            pseudoElement: '::view-transition-new(root)',
          }),
        );
      });

      resolveFinished();
      await waitFor(() => {
        expect(document.documentElement.classList.contains('jenjara-theme-vt')).toBe(false);
      });
    } finally {
      Reflect.deleteProperty(document, 'startViewTransition');
      document.documentElement.animate = originalAnimate;
    }
  });

  it('restores previously saved dark theme immediately on mount', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );

    const toggle = screen.getByTestId('theme-toggle');
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
