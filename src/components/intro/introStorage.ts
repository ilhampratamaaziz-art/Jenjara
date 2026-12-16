export const INTRO_SEEN_SESSION_KEY = 'jenjara_intro_seen_v1';

export function readIntroSeenFlag(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return window.sessionStorage.getItem(INTRO_SEEN_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function markIntroSeenFlag(): void {
  try {
    if (typeof window === 'undefined') return;
    window.sessionStorage.setItem(INTRO_SEEN_SESSION_KEY, '1');
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}
