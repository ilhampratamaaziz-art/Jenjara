export const DEMO_GUIDE_SEEN_KEY = 'jenjara_demo_guide_seen_v1';

/**
 * Stores only whether the user dismissed the optional first-entry Demo orientation banner.
 * Separate from workspace simulation data so dismissing/reopening never alters submissions or audit history.
 */
export function readDemoGuideSeenFlag(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(DEMO_GUIDE_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markDemoGuideSeenFlag(): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(DEMO_GUIDE_SEEN_KEY, '1');
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}

export function clearDemoGuideSeenFlag(): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(DEMO_GUIDE_SEEN_KEY);
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}
