export type AppAuthMode = 'demo' | 'production';

/**
 * Penanda tahap implementasi autentikasi produksi.
 * Tahap 1 hanya menyiapkan Supabase client & pemeriksaan konektivitas;
 * Login Page, session handling, dan RLS server belum aktif sehingga Demo Mode tetap dipertahankan.
 */
export const PRODUCTION_AUTH_IMPLEMENTED = false;

export interface AuthRuntimeConfig {
  mode: AppAuthMode;
  supabaseConfigured: boolean;
  supabaseUrl: string | null;
  demoRoleSwitcherEnabled: boolean;
}

/**
 * Menentukan konfigurasi target autentikasi dari environment variable.
 * KEAMANAN: Tidak pernah membaca localStorage atau URL query parameter agar pengguna
 * tidak dapat memanipulasi mode melalui browser.
 */
export function resolveAuthRuntimeConfig(
  env: Record<string, string | boolean | undefined> = import.meta.env as Record<
    string,
    string | boolean | undefined
  >,
): AuthRuntimeConfig {
  const rawUrl = typeof env.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : '';
  const rawPublishable =
    typeof env.VITE_SUPABASE_PUBLISHABLE_KEY === 'string'
      ? env.VITE_SUPABASE_PUBLISHABLE_KEY.trim()
      : '';
  const rawAnon =
    typeof env.VITE_SUPABASE_ANON_KEY === 'string' ? env.VITE_SUPABASE_ANON_KEY.trim() : '';
  const rawKey = rawPublishable || rawAnon;
  const requestedMode = typeof env.VITE_AUTH_MODE === 'string' ? env.VITE_AUTH_MODE.trim() : '';

  const supabaseConfigured = rawUrl.length > 0 && rawKey.length > 0;
  const isProduction = requestedMode === 'production' && supabaseConfigured;

  return {
    mode: isProduction ? 'production' : 'demo',
    supabaseConfigured,
    supabaseUrl: supabaseConfigured ? rawUrl : null,
    demoRoleSwitcherEnabled: !isProduction,
  };
}

export function isDemoMode(): boolean {
  if (!PRODUCTION_AUTH_IMPLEMENTED) return true;
  return resolveAuthRuntimeConfig().mode === 'demo';
}

export function canUseDemoRoleSwitcher(): boolean {
  if (!PRODUCTION_AUTH_IMPLEMENTED) return true;
  return resolveAuthRuntimeConfig().demoRoleSwitcherEnabled;
}
