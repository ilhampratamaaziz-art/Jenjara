import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseEnvConfig {
  url: string;
  publishableKey: string;
}

export interface SupabaseConfigStatus {
  configured: boolean;
  hasUrl: boolean;
  hasKey: boolean;
  urlOrigin: string | null;
  missingVars: string[];
  validationError: string | null;
}

export interface SupabaseConnectivityResult {
  ok: boolean;
  configured: boolean;
  reachable: boolean;
  keyAccepted: boolean;
  authActive: false; // Tahap 1: HTTP connectivity does NOT mean user auth is active
  statusCode: number | null;
  hasActiveSession: boolean;
  message: string;
}

type EnvRecord = Record<string, string | boolean | undefined>;

function readSupabaseEnv(env: EnvRecord = import.meta.env as EnvRecord): {
  url: string;
  key: string;
} {
  const url = typeof env.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : '';
  const publishable =
    typeof env.VITE_SUPABASE_PUBLISHABLE_KEY === 'string'
      ? env.VITE_SUPABASE_PUBLISHABLE_KEY.trim()
      : '';
  const anon =
    typeof env.VITE_SUPABASE_ANON_KEY === 'string' ? env.VITE_SUPABASE_ANON_KEY.trim() : '';
  return { url, key: publishable || anon };
}

export function getSupabaseConfigStatus(
  env: EnvRecord = import.meta.env as EnvRecord,
): SupabaseConfigStatus {
  const { url, key } = readSupabaseEnv(env);
  const hasUrl = url.length > 0;
  const hasKey = key.length > 0;
  const missingVars: string[] = [];

  if (!hasUrl) missingVars.push('VITE_SUPABASE_URL');
  if (!hasKey) missingVars.push('VITE_SUPABASE_ANON_KEY / VITE_SUPABASE_PUBLISHABLE_KEY');

  let urlOrigin: string | null = null;
  let validationError: string | null = null;

  if (hasUrl) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        validationError = 'VITE_SUPABASE_URL harus menggunakan protokol http atau https.';
      } else {
        urlOrigin = parsed.origin;
      }
    } catch {
      validationError = 'Format VITE_SUPABASE_URL tidak valid.';
    }
  } else {
    validationError = 'Konfigurasi Supabase belum lengkap: URL belum diisi.';
  }

  if (!validationError && !hasKey) {
    validationError = 'Konfigurasi Supabase belum lengkap: publishable/anon key belum diisi.';
  }

  return {
    configured: hasUrl && hasKey && validationError === null,
    hasUrl,
    hasKey,
    urlOrigin,
    missingVars,
    validationError,
  };
}

export function createCentralizedSupabaseClient(
  env: EnvRecord = import.meta.env as EnvRecord,
): SupabaseClient | null {
  const status = getSupabaseConfigStatus(env);
  if (!status.configured) return null;

  const { url, key } = readSupabaseEnv(env);
  return createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

/**
 * Satu-satunya instance Supabase client terpusat untuk aplikasi JENJARA.
 * Jangan membuat instance createClient() berulang di komponen UI.
 */
export const supabaseClient: SupabaseClient | null = createCentralizedSupabaseClient();

export function getSupabaseClient(): SupabaseClient {
  if (!supabaseClient) {
    const status = getSupabaseConfigStatus();
    throw new Error(
      status.validationError ??
        'Supabase client belum siap karena environment variable belum dikonfigurasi.',
    );
  }
  return supabaseClient;
}

/**
 * Memeriksa konektivitas awal ke proyek Supabase tanpa membuat atau membaca tabel apa pun.
 * Catatan: Respons HTTP sukses hanya membuktikan endpoint & publishable key valid,
 * BUKAN bukti bahwa autentikasi pengguna atau otorisasi produksi sudah aktif.
 */
export async function checkSupabaseConnectivity(
  env: EnvRecord = import.meta.env as EnvRecord,
  clientOverride?: SupabaseClient | null,
): Promise<SupabaseConnectivityResult> {
  const status = getSupabaseConfigStatus(env);
  if (!status.configured) {
    return {
      ok: false,
      configured: false,
      reachable: false,
      keyAccepted: false,
      authActive: false,
      statusCode: null,
      hasActiveSession: false,
      message: status.validationError ?? 'Konfigurasi Supabase belum tersedia.',
    };
  }

  const { url, key } = readSupabaseEnv(env);
  const client =
    clientOverride !== undefined
      ? clientOverride
      : env === (import.meta.env as EnvRecord)
        ? supabaseClient
        : createCentralizedSupabaseClient(env);

  if (!client) {
    return {
      ok: false,
      configured: false,
      reachable: false,
      keyAccepted: false,
      authActive: false,
      statusCode: null,
      hasActiveSession: false,
      message: 'Gagal menginisialisasi Supabase client.',
    };
  }

  try {
    const settingsEndpoint = `${url.replace(/\/+$/, '')}/auth/v1/settings`;
    const response = await fetch(settingsEndpoint, {
      method: 'GET',
      headers: {
        apikey: key,
      },
    });

    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    const hasActiveSession = Boolean(!sessionError && sessionData?.session);
    const keyAccepted = response.ok;

    return {
      ok: response.ok && !sessionError,
      configured: true,
      reachable: true,
      keyAccepted,
      authActive: false,
      statusCode: response.status,
      hasActiveSession,
      message: response.ok
        ? 'Koneksi awal ke Supabase API berhasil (endpoint dan key valid; autentikasi pengguna belum diaktifkan).'
        : `Endpoint Supabase merespons status HTTP ${response.status}; periksa konfigurasi URL atau key.`,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      reachable: false,
      keyAccepted: false,
      authActive: false,
      statusCode: null,
      hasActiveSession: false,
      message:
        err instanceof Error
          ? `Gagal menjangkau Supabase API: ${err.message}`
          : 'Gagal menjangkau Supabase API.',
    };
  }
}
