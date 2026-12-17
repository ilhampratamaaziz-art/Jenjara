export const BACKDROP_DAY_URL = '/bg/jenjara-nature-desktop.webp';
export const BACKDROP_NIGHT_URL = '/bg/jenjara-nature-desktop.webp';
export const BACKDROP_DAY_MOBILE_URL = '/bg/jenjara-nature-mobile.webp';
export const BACKDROP_NIGHT_MOBILE_URL = '/bg/jenjara-nature-mobile.webp';

export function getBackdropUrl(theme?: 'light' | 'dark'): string {
  void theme;
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  return isMobile ? BACKDROP_DAY_MOBILE_URL : BACKDROP_DAY_URL;
}

const loadedUrls = new Set<string>();

export function preloadBackdropAssets(
  activeTheme?: 'light' | 'dark',
  immediate = false,
): Promise<void> {
  void activeTheme;
  void immediate;
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve();
  }
  const url = getBackdropUrl();
  if (loadedUrls.has(url)) {
    return Promise.resolve();
  }
  loadedUrls.add(url);
  return new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = url;
  });
}
