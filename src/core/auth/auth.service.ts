import type { AuthChangeEvent, Session, SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../types/database.types';
import { validateLoginCredentials } from '../accessControl';
import type {
  AuthError,
  AuthenticatedContext,
  PolicyCapability,
  ProfileRecord,
  RoleAssignmentRecord,
  ServerRole,
  UnitRecord,
} from './auth.types';

export type TypedSupabaseClient = SupabaseClient<Database>;

/**
 * Explicit column projection matching the exact 7 columns granted SELECT
 * to `authenticated` on `public.profiles`.
 * Never use `profiles.select('*')` or request `email`, `created_at`, or `updated_at`.
 */
export const PROFILE_SELF_COLUMNS =
  'id, full_name, job_title, unit_id, avatar_initials, avatar_bg, is_active' as const;

export const ROLE_ASSIGNMENT_COLUMNS =
  'id, user_id, role, policy_capability, unit_id, is_active, assigned_by, created_at, revoked_at' as const;

export const UNIT_COLUMNS = 'id, code, name, is_active, created_at, updated_at' as const;

const VALID_SERVER_ROLES = new Set<string>([
  'applicant',
  'kepala_unit',
  'manajer',
  'direktur',
  'executive_authority',
  'tech_admin',
  'business_policy_admin',
  'compliance_auditor',
]);

export function mapAuthError(rawError: unknown, fallbackCode: AuthError['code'] = 'UNKNOWN'): AuthError {
  if (!rawError) {
    return { code: fallbackCode, message: 'Terjadi kesalahan autentikasi. Silakan coba lagi.' };
  }

  if (typeof rawError === 'object' && 'code' in rawError && 'message' in rawError) {
    const known = rawError as { code?: unknown; message?: unknown };
    if (
      known.code === 'NOT_CONFIGURED' ||
      known.code === 'INVALID_CREDENTIALS' ||
      known.code === 'SESSION_EXPIRED' ||
      known.code === 'PROFILE_LOAD_FAILED' ||
      known.code === 'SIGN_OUT_FAILED' ||
      known.code === 'UNKNOWN'
    ) {
      return {
        code: known.code,
        message:
          typeof known.message === 'string' && known.message.trim().length > 0
            ? known.message
            : 'Terjadi kesalahan autentikasi. Silakan coba lagi.',
      };
    }
  }

  const message =
    rawError instanceof Error
      ? rawError.message.toLowerCase()
      : typeof rawError === 'object' && 'message' in rawError && typeof (rawError as { message?: unknown }).message === 'string'
        ? (rawError as { message: string }).message.toLowerCase()
        : '';

  if (message.includes('failed to fetch') || message.includes('networkerror') || message.includes('network request failed')) {
    return {
      code: fallbackCode,
      message: 'Tidak dapat terhubung ke server autentikasi. Periksa koneksi jaringan atau konfigurasi Supabase Anda.',
    };
  }

  if (message.includes('invalid login credentials') || message.includes('invalid credentials')) {
    return {
      code: 'INVALID_CREDENTIALS',
      message: 'Email atau kata sandi tidak valid.',
    };
  }

  if (message.includes('jwt expired') || message.includes('session') && message.includes('expired')) {
    return {
      code: 'SESSION_EXPIRED',
      message: 'Sesi Anda telah berakhir. Silakan masuk kembali.',
    };
  }

  if (fallbackCode === 'PROFILE_LOAD_FAILED') {
    return {
      code: 'PROFILE_LOAD_FAILED',
      message: 'Gagal memuat profil atau hak akses pengguna dari server.',
    };
  }

  if (fallbackCode === 'SIGN_OUT_FAILED') {
    return {
      code: 'SIGN_OUT_FAILED',
      message: 'Gagal mengakhiri sesi dengan sempurna. Silakan coba lagi.',
    };
  }

  return {
    code: fallbackCode,
    message: 'Autentikasi tidak dapat diproses saat ini. Silakan coba lagi.',
  };
}

function mapProfileRow(
  row: Pick<
    Database['public']['Tables']['profiles']['Row'],
    'id' | 'full_name' | 'job_title' | 'unit_id' | 'avatar_initials' | 'avatar_bg' | 'is_active'
  >,
): ProfileRecord {
  return {
    id: row.id,
    fullName: row.full_name,
    jobTitle: row.job_title,
    unitId: row.unit_id,
    avatarInitials: row.avatar_initials,
    avatarBg: row.avatar_bg,
    isActive: row.is_active,
  };
}

function mapRoleAssignmentRow(
  row: Database['public']['Tables']['role_assignments']['Row'],
): RoleAssignmentRecord | null {
  if (!VALID_SERVER_ROLES.has(row.role)) {
    return null;
  }
  const capability: PolicyCapability | null =
    row.policy_capability === 'MAKER' || row.policy_capability === 'CHECKER'
      ? row.policy_capability
      : null;

  return {
    id: row.id,
    userId: row.user_id,
    role: row.role as ServerRole,
    policyCapability: capability,
    unitId: row.unit_id,
    isActive: row.is_active,
    assignedBy: row.assigned_by,
    createdAt: row.created_at,
    revokedAt: row.revoked_at,
  };
}

function mapUnitRow(row: Database['public']['Tables']['units']['Row']): UnitRecord {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getCurrentSession(client: TypedSupabaseClient | null): Promise<Session | null> {
  if (!client) return null;
  const { data, error } = await client.auth.getSession();
  if (error) {
    throw mapAuthError(error, 'SESSION_EXPIRED');
  }
  return data.session ?? null;
}

export async function signInWithPassword(
  client: TypedSupabaseClient | null,
  email: string,
  password: string,
): Promise<Session> {
  if (!client) {
    throw {
      code: 'NOT_CONFIGURED',
      message: 'Konfigurasi Supabase belum tersedia.',
    } satisfies AuthError;
  }

  const validation = validateLoginCredentials({ email, password });
  if (!validation.valid) {
    const firstError = validation.errors.email ?? validation.errors.password ?? 'Input masuk tidak valid.';
    throw {
      code: 'INVALID_CREDENTIALS',
      message: firstError,
    } satisfies AuthError;
  }

  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error || !data.session) {
    throw mapAuthError(error, 'INVALID_CREDENTIALS');
  }

  return data.session;
}

export async function signOutSession(client: TypedSupabaseClient | null): Promise<void> {
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) {
    throw mapAuthError(error, 'SIGN_OUT_FAILED');
  }
}

export function subscribeToAuthStateChange(
  client: TypedSupabaseClient | null,
  listener: (event: AuthChangeEvent, session: Session | null) => void,
): () => void {
  if (!client) {
    return () => undefined;
  }
  const { data } = client.auth.onAuthStateChange(listener);
  return () => {
    data.subscription.unsubscribe();
  };
}

/**
 * Loads server-side profile (without `profiles.email`), active role assignments,
 * and unit context for an authenticated Supabase session.
 * Email is sourced exclusively from `session.user.email`.
 */
export async function loadAuthenticatedContext(
  client: TypedSupabaseClient,
  session: Session,
): Promise<AuthenticatedContext> {
  const userId = session.user.id;

  const [profileRes, rolesRes] = await Promise.all([
    client.from('profiles').select(PROFILE_SELF_COLUMNS).eq('id', userId).maybeSingle(),
    client
      .from('role_assignments')
      .select(ROLE_ASSIGNMENT_COLUMNS)
      .eq('user_id', userId)
      .eq('is_active', true),
  ]);

  if (profileRes.error) {
    throw mapAuthError(profileRes.error, 'PROFILE_LOAD_FAILED');
  }
  if (rolesRes.error) {
    throw mapAuthError(rolesRes.error, 'PROFILE_LOAD_FAILED');
  }

  const profile = profileRes.data ? mapProfileRow(profileRes.data) : null;
  const roleAssignments = (rolesRes.data ?? [])
    .map(mapRoleAssignmentRow)
    .filter((item): item is RoleAssignmentRecord => item !== null);

  let unit: UnitRecord | null = null;
  if (profile?.unitId) {
    const unitRes = await client
      .from('units')
      .select(UNIT_COLUMNS)
      .eq('id', profile.unitId)
      .maybeSingle();

    if (unitRes.error) {
      throw mapAuthError(unitRes.error, 'PROFILE_LOAD_FAILED');
    }
    unit = unitRes.data ? mapUnitRow(unitRes.data) : null;
  }

  return {
    userId,
    email: session.user.email ?? null,
    profile,
    roleAssignments,
    unit,
  };
}
