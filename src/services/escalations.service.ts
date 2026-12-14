import type { Database, Json } from '../types/database.types';
import {
  assertNonEmptyText,
  assertValidUuid,
  normalizePostgrestError,
  requireSupabaseClient,
  type TypedSupabaseClient,
} from './serviceUtils';

export const ESCALATION_COLUMNS =
  'id, submission_id, blocked_step_order, reason_code, reason_detail, status, resolved_by, assigned_override_approver_id, resolution_note, resolved_at, created_at' as const;

export interface AdministrativeEscalationRecord {
  id: string;
  submissionId: string;
  blockedStepOrder: number | null;
  reasonCode: string;
  reasonDetail: string;
  status: string;
  resolvedBy: string | null;
  assignedOverrideApproverId: string | null;
  resolutionNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface ResolveEscalationInput {
  escalationId: string;
  overrideApproverId: string;
  resolutionNote: string;
}

function mapEscalation(
  row: Database['public']['Tables']['administrative_escalations']['Row'],
): AdministrativeEscalationRecord {
  return {
    id: row.id,
    submissionId: row.submission_id,
    blockedStepOrder: row.blocked_step_order,
    reasonCode: row.reason_code,
    reasonDetail: row.reason_detail,
    status: row.status,
    resolvedBy: row.resolved_by,
    assignedOverrideApproverId: row.assigned_override_approver_id,
    resolutionNote: row.resolution_note,
    resolvedAt: row.resolved_at,
    createdAt: row.created_at,
  };
}

export async function listEscalations(
  client: TypedSupabaseClient | null,
  status?: string,
): Promise<AdministrativeEscalationRecord[]> {
  const sb = requireSupabaseClient(client);

  let query = sb
    .from('administrative_escalations')
    .select(ESCALATION_COLUMNS)
    .order('created_at', { ascending: false });

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) {
    throw normalizePostgrestError(error, 'Gagal memuat daftar eskalasi administratif.');
  }
  return (data ?? []).map(mapEscalation);
}

/**
 * Calls `public.jenjara_resolve_escalation(p_escalation_id, p_override_approver_id, p_resolution_note)`.
 * Server enforces authorized resolver role and anti-self-approval.
 */
export async function resolveEscalation(
  client: TypedSupabaseClient | null,
  input: ResolveEscalationInput,
): Promise<Json> {
  const sb = requireSupabaseClient(client);
  const p_escalation_id = assertValidUuid(input.escalationId, 'Escalation ID');
  const p_override_approver_id = assertValidUuid(
    input.overrideApproverId,
    'Override Approver ID',
  );
  const p_resolution_note = assertNonEmptyText(input.resolutionNote, 'Catatan resolusi', 5, 1000);

  const { data, error } = await sb.rpc('jenjara_resolve_escalation', {
    p_escalation_id,
    p_override_approver_id,
    p_resolution_note,
  });

  if (error) {
    throw normalizePostgrestError(error, 'Gagal menyelesaikan eskalasi administratif.');
  }
  return data;
}
