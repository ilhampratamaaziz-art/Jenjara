import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../core/theme/ThemeProvider';
import { THEME_STORAGE_KEY } from '../core/theme/themeContext';
import { DayNightBackdrop } from '../components/theme/DayNightBackdrop';

describe('JENJARA Dark Luxury Gold Single Permanent Theme System', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-theme-ready');
    document.documentElement.classList.remove('dark');
    vi.restoreAllMocks();
  });

  it('locks the document to the permanent Dark Luxury Gold theme and ignores legacy light storage', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
    render(
      <ThemeProvider withBackdrop>
        <div data-testid="theme-child">Content</div>
      </ThemeProvider>,
    );

    expect(screen.getByTestId('theme-child')).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.dataset.themeReady).toBe('true');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('mounts the Dark Luxury Gold obsidian backdrop scene cleanly without Light/Dark toggle', () => {
    const { container } = render(
      <ThemeProvider>
        <DayNightBackdrop />
      </ThemeProvider>,
    );

    const scene = container.querySelector('[data-theme-scene="dark-luxury-gold"]');
    expect(scene).toBeInTheDocument();
    expect(screen.queryByTestId('theme-toggle')).not.toBeInTheDocument();
  });
});
