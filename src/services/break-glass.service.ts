import type { Database, Json } from '../types/database.types';
import {
  assertNonEmptyText,
  assertValidUuid,
  normalizePostgrestError,
  requireSupabaseClient,
  ServiceError,
  type TypedSupabaseClient,
} from './serviceUtils';

export const BREAK_GLASS_COLUMNS =
  'id, requester_id, approved_by, rejected_by, incident_ticket_ref, reason, access_scope, target_submission_id, status, valid_from, expires_at, revoked_by, revoked_at, session_ended_at, review_due_at, post_review_status, overdue_marked_at, escalated_to_user_id, reviewed_by, reviewed_at, review_note, created_at' as const;

export type BreakGlassScope =
  | 'INCIDENT_SUBMISSION_READ'
  | 'ESCALATION_DIAGNOSTIC'
  | 'AUDIT_EXPORT';

export type BreakGlassReviewResult = 'VERIFIED_JUSTIFIED' | 'FLAGGED_VIOLATION';

export interface BreakGlassSessionRecord {
  id: string;
  requesterId: string;
  approvedBy: string | null;
  rejectedBy: string | null;
  incidentTicketRef: string;
  reason: string;
  accessScope: string;
  targetSubmissionId: string | null;
  status: string;
  validFrom: string | null;
  expiresAt: string | null;
  revokedBy: string | null;
  revokedAt: string | null;
  sessionEndedAt: string | null;
  reviewDueAt: string | null;
  postReviewStatus: string | null;
  overdueMarkedAt: string | null;
  escalatedToUserId: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
}

export interface RequestBreakGlassInput {
  ticketRef: string;
  reason: string;
  scope: BreakGlassScope;
  targetSubmissionId?: string;
}

export interface DecideBreakGlassInput {
  sessionId: string;
  decision: 'APPROVE' | 'REJECT';
  durationMinutes?: number;
  note?: string;
}

export interface ReviewBreakGlassInput {
  sessionId: string;
  result: BreakGlassReviewResult;
  note: string;
}

const VALID_SCOPES = new Set<string>([
  'INCIDENT_SUBMISSION_READ',
  'ESCALATION_DIAGNOSTIC',
  'AUDIT_EXPORT',
]);

function mapBreakGlass(
  row: Database['public']['Tables']['break_glass_sessions']['Row'],
): BreakGlassSessionRecord {
  return {
    id: row.id,
    requesterId: row.requester_id,
    approvedBy: row.approved_by,
    rejectedBy: row.rejected_by,
    incidentTicketRef: row.incident_ticket_ref,
    reason: row.reason,
    accessScope: row.access_scope,
    targetSubmissionId: row.target_submission_id,
    status: row.status,
    validFrom: row.valid_from,
    expiresAt: row.expires_at,
    revokedBy: row.revoked_by,
    revokedAt: row.revoked_at,
    sessionEndedAt: row.session_ended_at,
    reviewDueAt: row.review_due_at,
    postReviewStatus: row.post_review_status,
    overdueMarkedAt: row.overdue_marked_at,
    escalatedToUserId: row.escalated_to_user_id,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at,
    reviewNote: row.review_note,
    createdAt: row.created_at,
  };
}

export async function listBreakGlassSessions(
  client: TypedSupabaseClient | null,
  status?: string,
): Promise<BreakGlassSessionRecord[]> {
  const sb = requireSupabaseClient(client);

  let query = sb
    .from('break_glass_sessions')
    .select(BREAK_GLASS_COLUMNS)
    .order('created_at', { ascending: false });

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) {
    throw normalizePostgrestError(error, 'Gagal memuat daftar sesi Break-Glass.');
  }
  return (data ?? []).map(mapBreakGlass);
}

/**
 * Calls `public.jenjara_request_break_glass`.
 * Server enforces `tech_admin` role and ticket/reason constraints.
 */
export async function requestBreakGlass(
  client: TypedSupabaseClient | null,
  input: RequestBreakGlassInput,
): Promise<string> {
  const sb = requireSupabaseClient(client);

  const p_ticket_ref = assertNonEmptyText(input.ticketRef, 'Referensi tiket insiden', 3, 80);
  const p_reason = assertNonEmptyText(input.reason, 'Alasan Break-Glass', 20, 1000);
  if (!VALID_SCOPES.has(input.scope)) {
    throw new ServiceError('VALIDATION_ERROR', 'Cakupan akses Break-Glass tidak valid.');
  }
  const p_target_submission_id = input.targetSubmissionId
    ? assertValidUuid(input.targetSubmissionId, 'Target Submission ID')
    : undefined;

  const { data, error } = await sb.rpc('jenjara_request_break_glass', {
    p_ticket_ref,
    p_reason,
    p_scope: input.scope,
    ...(p_target_submission_id ? { p_target_submission_id } : {}),
  });

  if (error || typeof data !== 'string') {
    throw normalizePostgrestError(error, 'Gagal mengajukan sesi Break-Glass.');
  }
  return data;
}

/**
 * Calls `public.jenjara_decide_break_glass`.
 * Server enforces independent approver (`approved_by <> requester_id`) and max 4h (240m) duration.
 */
export async function decideBreakGlass(
  client: TypedSupabaseClient | null,
  input: DecideBreakGlassInput,
): Promise<void> {
  const sb = requireSupabaseClient(client);
  const p_session_id = assertValidUuid(input.sessionId, 'Session ID');

  if (input.decision !== 'APPROVE' && input.decision !== 'REJECT') {
    throw new ServiceError('VALIDATION_ERROR', 'Keputusan Break-Glass harus APPROVE atau REJECT.');
  }
  if (input.durationMinutes !== undefined) {
    if (
      !Number.isInteger(input.durationMinutes) ||
      input.durationMinutes < 1 ||
      input.durationMinutes > 240
    ) {
      throw new ServiceError('VALIDATION_ERROR', 'Durasi Break-Glass harus 1–240 menit.');
    }
  }

  const trimmedNote = input.note?.trim();
  const { error } = await sb.rpc('jenjara_decide_break_glass', {
    p_session_id,
    p_decision: input.decision,
    ...(input.durationMinutes !== undefined ? { p_duration_minutes: input.durationMinutes } : {}),
    ...(trimmedNote ? { p_note: trimmedNote } : {}),
  });

  if (error) {
    throw normalizePostgrestError(error, 'Gagal memproses keputusan Break-Glass.');
  }
}

/**
 * Calls `public.jenjara_end_break_glass(p_session_id, p_reason)`.
 */
export async function endBreakGlass(
  client: TypedSupabaseClient | null,
  sessionId: string,
  reason: string,
): Promise<void> {
  const sb = requireSupabaseClient(client);
  const p_session_id = assertValidUuid(sessionId, 'Session ID');
  const p_reason = assertNonEmptyText(reason, 'Alasan pengakhiran sesi', 5, 500);

  const { error } = await sb.rpc('jenjara_end_break_glass', {
    p_session_id,
    p_reason,
  });

  if (error) {
    throw normalizePostgrestError(error, 'Gagal mengakhiri sesi Break-Glass.');
  }
}

/**
 * Calls `public.jenjara_review_break_glass(p_session_id, p_result, p_note)`.
 * Server enforces independent `compliance_auditor` reviewer (`<> requester_id` and `<> approved_by`).
 */
export async function reviewBreakGlass(
  client: TypedSupabaseClient | null,
  input: ReviewBreakGlassInput,
): Promise<void> {
  const sb = requireSupabaseClient(client);
  const p_session_id = assertValidUuid(input.sessionId, 'Session ID');

  if (input.result !== 'VERIFIED_JUSTIFIED' && input.result !== 'FLAGGED_VIOLATION') {
    throw new ServiceError('VALIDATION_ERROR', 'Hasil review Break-Glass tidak valid.');
  }
  const p_note = assertNonEmptyText(input.note, 'Catatan review auditor', 5, 1000);

  const { error } = await sb.rpc('jenjara_review_break_glass', {
    p_session_id,
    p_result: input.result,
    p_note,
  });

  if (error) {
    throw normalizePostgrestError(error, 'Gagal menyimpan review pasca-penggunaan Break-Glass.');
  }
}

/**
 * Calls `public.jenjara_process_break_glass_lifecycle()`.
 * NOTE: Intended for trusted server worker / cron orchestration; keep restricted
 * and review Advisor warning `0029` before exposing in any user-facing UI.
 */
export async function processBreakGlassLifecycle(
  client: TypedSupabaseClient | null,
): Promise<Json> {
  const sb = requireSupabaseClient(client);

  const { data, error } = await sb.rpc('jenjara_process_break_glass_lifecycle');
  if (error) {
    throw normalizePostgrestError(error, 'Gagal menjalankan pemrosesan lifecycle Break-Glass.');
  }
  return data;
}
