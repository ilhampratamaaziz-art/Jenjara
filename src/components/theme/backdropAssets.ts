export const BACKDROP_DAY_URL = '/bg/jenjara-office-day.webp';
export const BACKDROP_NIGHT_URL = '/bg/jenjara-office-night.webp';
export const BACKDROP_DAY_MOBILE_URL = '/bg/jenjara-office-day-mobile.webp';
export const BACKDROP_NIGHT_MOBILE_URL = '/bg/jenjara-office-night-mobile.webp';

export function getBackdropUrl(theme: 'light' | 'dark'): string {
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  if (theme === 'dark') {
    return isMobile ? BACKDROP_NIGHT_MOBILE_URL : BACKDROP_NIGHT_URL;
  }
  return isMobile ? BACKDROP_DAY_MOBILE_URL : BACKDROP_DAY_URL;
}

const loadedUrls = new Set<string>();

function preloadSingle(url: string): Promise<void> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve();
  }
  if (loadedUrls.has(url)) {
    return Promise.resolve();
  }
  loadedUrls.add(url);

  return new Promise<void>((resolve) => {
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      if (typeof img.decode === 'function') {
        img.decode().then(() => resolve()).catch(() => resolve());
      } else {
        img.onload = () => resolve();
        img.onerror = () => resolve();
      }
    } catch {
      resolve();
    }
  });
}

/**
 * Loads the opposite theme backdrop lazily (on ThemeToggle hover/focus or after initial load settles)
 * so first paint, LCP, and TBT are never blocked by decoding an unused background image.
 */
export function preloadBackdropAssets(activeTheme?: 'light' | 'dark', immediate = false): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.resolve();
  }

  const currentTheme =
    activeTheme ?? (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  const targetUrl = getBackdropUrl(immediate ? currentTheme : currentTheme === 'dark' ? 'light' : 'dark');

  if (immediate) {
    return preloadSingle(targetUrl);
  }

  if (!loadedUrls.has(targetUrl)) {
    window.setTimeout(() => {
      void preloadSingle(targetUrl);
    }, 6000);
  }

  return Promise.resolve();
}
