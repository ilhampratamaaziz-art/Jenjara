export type ResolvedAppMode = 'demo' | 'production' | 'production_misconfigured';

export interface AppModeState {
  mode: ResolvedAppMode;
  requestedMode: 'demo' | 'production';
  configError: string | null;
}

type EnvRecord = Record<string, string | boolean | undefined>;

/**
 * Pure environment check without importing `@supabase/supabase-js`, so the
 * Supabase SDK stays strictly inside the lazy-loaded Production Mode chunk.
 */
function validateSupabaseEnv(env: EnvRecord): { configured: boolean; error: string | null } {
  const url = typeof env.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : '';
  const publishable =
    typeof env.VITE_SUPABASE_PUBLISHABLE_KEY === 'string'
      ? env.VITE_SUPABASE_PUBLISHABLE_KEY.trim()
      : '';
  const anon =
    typeof env.VITE_SUPABASE_ANON_KEY === 'string' ? env.VITE_SUPABASE_ANON_KEY.trim() : '';
  const key = publishable || anon;

  if (!url) {
    return { configured: false, error: 'Konfigurasi Supabase belum lengkap: URL belum diisi.' };
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        configured: false,
        error: 'VITE_SUPABASE_URL harus menggunakan protokol http atau https.',
      };
    }
  } catch {
    return { configured: false, error: 'Format VITE_SUPABASE_URL tidak valid.' };
  }
  if (!key) {
    return {
      configured: false,
      error: 'Konfigurasi Supabase belum lengkap: publishable/anon key belum diisi.',
    };
  }
  return { configured: true, error: null };
}

/**
 * Resolves explicit application runtime mode from environment variables ONLY.
 * - Defaults to `demo` when `VITE_AUTH_MODE` is unset or not `'production'`.
 * - When `VITE_AUTH_MODE === 'production'` and Supabase config is missing/invalid,
 *   returns `'production_misconfigured'` so the app shows an explicit error instead
 *   of silently falling back to Demo Mode.
 * - Never reads `localStorage` or URL query parameters.
 */
export function resolveAppMode(env: EnvRecord = import.meta.env as EnvRecord): AppModeState {
  const rawMode =
    typeof env.VITE_AUTH_MODE === 'string' ? env.VITE_AUTH_MODE.trim().toLowerCase() : '';
  const requestedMode: 'demo' | 'production' = rawMode === 'production' ? 'production' : 'demo';

  if (requestedMode !== 'production') {
    return {
      mode: 'demo',
      requestedMode: 'demo',
      configError: null,
    };
  }

  const supabaseStatus = validateSupabaseEnv(env);
  if (!supabaseStatus.configured) {
    return {
      mode: 'production_misconfigured',
      requestedMode: 'production',
      configError:
        supabaseStatus.error ??
        'Konfigurasi Supabase belum lengkap untuk menjalankan Production Mode.',
    };
  }

  return {
    mode: 'production',
    requestedMode: 'production',
    configError: null,
  };
}
