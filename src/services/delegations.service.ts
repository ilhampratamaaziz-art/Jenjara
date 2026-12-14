import type { Database } from '../types/database.types';
import {
  assertNonEmptyText,
  assertValidUuid,
  normalizePostgrestError,
  requireSupabaseClient,
  ServiceError,
  type TypedSupabaseClient,
} from './serviceUtils';

export const DELEGATION_COLUMNS =
  'id, delegator_id, delegate_id, role, unit_id, reason, valid_from, valid_until, status, created_by, revoked_by, revoked_at, created_at' as const;

export interface DelegationRecord {
  id: string;
  delegatorId: string;
  delegateId: string;
  role: string;
  unitId: string | null;
  reason: string;
  validFrom: string;
  validUntil: string;
  status: string;
  createdBy: string;
  revokedBy: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface CreateDelegationInput {
  delegateId: string;
  role: 'kepala_unit' | 'manajer' | 'direktur' | 'executive_authority';
  unitId: string;
  reason: string;
  validFrom: string;
  validUntil: string;
}

const VALID_DELEGATION_ROLES = new Set<string>([
  'kepala_unit',
  'manajer',
  'direktur',
  'executive_authority',
]);
const MAX_DELEGATION_MS = 90 * 24 * 60 * 60 * 1000;

function mapDelegation(
  row: Database['public']['Tables']['authority_delegations']['Row'],
): DelegationRecord {
  return {
    id: row.id,
    delegatorId: row.delegator_id,
    delegateId: row.delegate_id,
    role: row.role,
    unitId: row.unit_id,
    reason: row.reason,
    validFrom: row.valid_from,
    validUntil: row.valid_until,
    status: row.status,
    createdBy: row.created_by,
    revokedBy: row.revoked_by,
    revokedAt: row.revoked_at,
    createdAt: row.created_at,
  };
}

export async function listDelegations(
  client: TypedSupabaseClient | null,
  status?: string,
): Promise<DelegationRecord[]> {
  const sb = requireSupabaseClient(client);

  let query = sb
    .from('authority_delegations')
    .select(DELEGATION_COLUMNS)
    .order('created_at', { ascending: false });

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) {
    throw normalizePostgrestError(error, 'Gagal memuat daftar delegasi wewenang.');
  }
  return (data ?? []).map(mapDelegation);
}

/**
 * Calls `public.jenjara_create_delegation`.
 * Exact live signature: `(p_delegate_id, p_role, p_unit_id, p_reason, p_valid_from, p_valid_until) -> uuid`.
 */
export async function createDelegation(
  client: TypedSupabaseClient | null,
  input: CreateDelegationInput,
): Promise<string> {
  const sb = requireSupabaseClient(client);

  const p_delegate_id = assertValidUuid(input.delegateId, 'Delegate ID');
  const p_unit_id = assertValidUuid(input.unitId, 'Unit ID');
  if (!VALID_DELEGATION_ROLES.has(input.role)) {
    throw new ServiceError('VALIDATION_ERROR', 'Peran delegasi tidak valid.');
  }
  const p_reason = assertNonEmptyText(input.reason, 'Alasan delegasi', 10, 500);

  const fromMs = Date.parse(input.validFrom);
  const untilMs = Date.parse(input.validUntil);
  if (!Number.isFinite(fromMs) || !Number.isFinite(untilMs)) {
    throw new ServiceError('VALIDATION_ERROR', 'Rentang tanggal delegasi tidak valid.');
  }
  if (untilMs <= fromMs) {
    throw new ServiceError('VALIDATION_ERROR', 'Tanggal berakhir harus setelah tanggal mulai.');
  }
  if (untilMs - fromMs > MAX_DELEGATION_MS) {
    throw new ServiceError('VALIDATION_ERROR', 'Masa aktif delegasi maksimal 90 hari.');
  }

  const { data, error } = await sb.rpc('jenjara_create_delegation', {
    p_delegate_id,
    p_role: input.role,
    p_unit_id,
    p_reason,
    p_valid_from: input.validFrom,
    p_valid_until: input.validUntil,
  });

  if (error || typeof data !== 'string') {
    throw normalizePostgrestError(error, 'Gagal membuat delegasi wewenang.');
  }
  return data;
}

/**
 * Calls `public.jenjara_revoke_delegation(p_delegation_id, p_reason)`.
 */
export async function revokeDelegation(
  client: TypedSupabaseClient | null,
  delegationId: string,
  reason: string,
): Promise<void> {
  const sb = requireSupabaseClient(client);
  const p_delegation_id = assertValidUuid(delegationId, 'Delegation ID');
  const p_reason = assertNonEmptyText(reason, 'Alasan pencabutan', 5, 500);

  const { error } = await sb.rpc('jenjara_revoke_delegation', {
    p_delegation_id,
    p_reason,
  });

  if (error) {
    throw normalizePostgrestError(error, 'Gagal mencabut delegasi wewenang.');
  }
}
