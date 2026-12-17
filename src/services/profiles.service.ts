import type { Database } from '../types/database.types';
import type { ProfileRecord, RoleAssignmentRecord, UnitRecord } from '../core/auth/auth.types';
import { getOrLoadReference } from '../core/referenceCache';
import {
  PROFILE_SELF_COLUMNS,
  ROLE_ASSIGNMENT_COLUMNS,
  UNIT_COLUMNS,
} from '../core/auth/auth.service';
import {
  assertNonEmptyText,
  assertValidUuid,
  normalizePostgrestError,
  requireSupabaseClient,
  type TypedSupabaseClient,
} from './serviceUtils';

export const DIRECTORY_PROFILE_COLUMNS =
  'id, full_name, job_title, unit_id, avatar_initials, avatar_bg, is_active' as const;

export interface DirectoryProfileRecord {
  id: string;
  fullName: string;
  jobTitle: string;
  unitId: string | null;
  avatarInitials: string;
  avatarBg: string;
  isActive: boolean;
}

export interface UpdateProfileDisplayInput {
  fullName?: string;
  avatarInitials?: string;
  avatarBg?: string;
}

function mapProfile(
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

function mapDirectoryProfile(
  row: Database['public']['Views']['directory_profiles']['Row'],
): DirectoryProfileRecord | null {
  if (!row.id || !row.full_name) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    jobTitle: row.job_title ?? 'Pegawai',
    unitId: row.unit_id,
    avatarInitials: row.avatar_initials ?? '',
    avatarBg: row.avatar_bg ?? '',
    isActive: Boolean(row.is_active),
  };
}

function mapUnit(row: Database['public']['Tables']['units']['Row']): UnitRecord {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Fetches the authenticated user's profile using an explicit non-email column list.
 * Never calls `profiles.select('*')` or requests `profiles.email`.
 */
export async function getMyProfile(
  client: TypedSupabaseClient | null,
  userId: string,
): Promise<ProfileRecord | null> {
  const sb = requireSupabaseClient(client);
  const validUserId = assertValidUuid(userId, 'User ID');

  const { data, error } = await sb
    .from('profiles')
    .select(PROFILE_SELF_COLUMNS)
    .eq('id', validUserId)
    .maybeSingle();

  if (error) {
    throw normalizePostgrestError(error, 'Gagal memuat profil pengguna.');
  }
  return data ? mapProfile(data) : null;
}

/**
 * Reads safe public directory entries from `public.directory_profiles` (no email column).
 */
export async function getDirectoryProfiles(
  client: TypedSupabaseClient | null,
): Promise<DirectoryProfileRecord[]> {
  const sb = requireSupabaseClient(client);

  const { data, error } = await sb
    .from('directory_profiles')
    .select(DIRECTORY_PROFILE_COLUMNS)
    .order('full_name', { ascending: true });

  if (error) {
    throw normalizePostgrestError(error, 'Gagal memuat direktori pengguna.');
  }
  return (data ?? [])
    .map(mapDirectoryProfile)
    .filter((item): item is DirectoryProfileRecord => item !== null);
}

export async function getActiveRoleAssignments(
  client: TypedSupabaseClient | null,
  userId: string,
): Promise<RoleAssignmentRecord[]> {
  const sb = requireSupabaseClient(client);
  const validUserId = assertValidUuid(userId, 'User ID');

  const { data, error } = await sb
    .from('role_assignments')
    .select(ROLE_ASSIGNMENT_COLUMNS)
    .eq('user_id', validUserId)
    .eq('is_active', true);

  if (error) {
    throw normalizePostgrestError(error, 'Gagal memuat penugasan peran pengguna.');
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    role: row.role as RoleAssignmentRecord['role'],
    policyCapability:
      row.policy_capability === 'MAKER' || row.policy_capability === 'CHECKER'
        ? row.policy_capability
        : null,
    unitId: row.unit_id,
    isActive: row.is_active,
    assignedBy: row.assigned_by,
    createdAt: row.created_at,
    revokedAt: row.revoked_at,
  }));
}

export async function getUnits(client: TypedSupabaseClient | null): Promise<UnitRecord[]> {
  const sb = requireSupabaseClient(client);

  return getOrLoadReference(sb, 'units:active', async () => {
    const { data, error } = await sb
      .from('units')
      .select(UNIT_COLUMNS)
      .eq('is_active', true)
      .order('name', { ascending: true });

    if (error) {
      throw normalizePostgrestError(error, 'Gagal memuat daftar unit.');
    }
    return (data ?? []).map(mapUnit);
  });
}

export async function getUnitById(
  client: TypedSupabaseClient | null,
  unitId: string,
): Promise<UnitRecord | null> {
  const sb = requireSupabaseClient(client);
  const validUnitId = assertValidUuid(unitId, 'Unit ID');

  const { data, error } = await sb
    .from('units')
    .select(UNIT_COLUMNS)
    .eq('id', validUnitId)
    .maybeSingle();

  if (error) {
    throw normalizePostgrestError(error, 'Gagal memuat data unit.');
  }
  return data ? mapUnit(data) : null;
}

/**
 * Updates only display columns allowed by database column privileges (`full_name`, `avatar_initials`, `avatar_bg`).
 */
export async function updateMyProfileDisplay(
  client: TypedSupabaseClient | null,
  userId: string,
  patch: UpdateProfileDisplayInput,
): Promise<ProfileRecord> {
  const sb = requireSupabaseClient(client);
  const validUserId = assertValidUuid(userId, 'User ID');

  const payload: { full_name?: string; avatar_initials?: string; avatar_bg?: string } = {};
  if (patch.fullName !== undefined) {
    payload.full_name = assertNonEmptyText(patch.fullName, 'Nama lengkap', 2, 120);
  }
  if (patch.avatarInitials !== undefined) {
    payload.avatar_initials = patch.avatarInitials.trim().slice(0, 4);
  }
  if (patch.avatarBg !== undefined) {
    payload.avatar_bg = patch.avatarBg.trim();
  }

  const { data, error } = await sb
    .from('profiles')
    .update(payload)
    .eq('id', validUserId)
    .select(PROFILE_SELF_COLUMNS)
    .single();

  if (error || !data) {
    throw normalizePostgrestError(error, 'Gagal memperbarui profil pengguna.');
  }
  return mapProfile(data);
}
