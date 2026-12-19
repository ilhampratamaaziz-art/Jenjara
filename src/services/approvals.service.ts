import type { Database, Json } from '../types/database.types';
import {
  assertNonEmptyText,
  assertValidUuid,
  normalizePostgrestError,
  requireSupabaseClient,
  ServiceError,
  type TypedSupabaseClient,
} from './serviceUtils';

export const SUBMISSION_APPROVAL_COLUMNS =
  'id, submission_id, step_order, approver_level, original_approver_level, is_escalated, escalation_reason, role_label_snapshot, subtitle_snapshot, assigned_approver_id, assigned_approver_name_snapshot, status, decided_by, delegation_id, decided_at, decision_note, created_at' as const;

export interface SubmissionApprovalRecord {
  id: string;
  submissionId: string;
  stepOrder: number;
  approverLevel: string;
  originalApproverLevel: string | null;
  isEscalated: boolean;
  escalationReason: string | null;
  roleLabelSnapshot: string;
  subtitleSnapshot: string;
  assignedApproverId: string | null;
  assignedApproverNameSnapshot: string;
  status: string;
  decidedBy: string | null;
  delegationId: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  createdAt: string;
}

export type ApprovalDecisionType = 'APPROVED' | 'REJECTED';

export interface DecideSubmissionInput {
  approvalId: string;
  decision: ApprovalDecisionType;
  note?: string;
}

function mapApproval(
  row: Database['public']['Tables']['submission_approvals']['Row'],
): SubmissionApprovalRecord {
  return {
    id: row.id,
    submissionId: row.submission_id,
    stepOrder: row.step_order,
    approverLevel: row.approver_level,
    originalApproverLevel: row.original_approver_level,
    isEscalated: row.is_escalated,
    escalationReason: row.escalation_reason,
    roleLabelSnapshot: row.role_label_snapshot,
    subtitleSnapshot: row.subtitle_snapshot,
    assignedApproverId: row.assigned_approver_id,
    assignedApproverNameSnapshot: row.assigned_approver_name_snapshot,
    status: row.status,
    decidedBy: row.decided_by,
    delegationId: row.delegation_id,
    decidedAt: row.decided_at,
    decisionNote: row.decision_note,
    createdAt: row.created_at,
  };
}

export async function getApprovalById(
  client: TypedSupabaseClient | null,
  approvalId: string,
): Promise<SubmissionApprovalRecord | null> {
  const sb = requireSupabaseClient(client);
  const validApprovalId = assertValidUuid(approvalId, 'Approval ID');

  const { data, error } = await sb
    .from('submission_approvals')
    .select(SUBMISSION_APPROVAL_COLUMNS)
    .eq('id', validApprovalId)
    .maybeSingle();

  if (error) {
    throw normalizePostgrestError(error, 'Gagal memuat detail tahap persetujuan.');
  }
  return data ? mapApproval(data) : null;
}

export async function listApprovalsForSubmission(
  client: TypedSupabaseClient | null,
  submissionId: string,
): Promise<SubmissionApprovalRecord[]> {
  const sb = requireSupabaseClient(client);
  const validSubmissionId = assertValidUuid(submissionId, 'Submission ID');

  const { data, error } = await sb
    .from('submission_approvals')
    .select(SUBMISSION_APPROVAL_COLUMNS)
    .eq('submission_id', validSubmissionId)
    .order('step_order', { ascending: true });

  if (error) {
    throw normalizePostgrestError(error, 'Gagal memuat daftar tahap persetujuan.');
  }
  return (data ?? []).map(mapApproval);
}

export async function listCurrentApprovalInbox(
  client: TypedSupabaseClient | null,
): Promise<SubmissionApprovalRecord[]> {
  const sb = requireSupabaseClient(client);

  const { data, error } = await sb
    .from('submission_approvals')
    .select(SUBMISSION_APPROVAL_COLUMNS)
    .eq('status', 'Current')
    .order('created_at', { ascending: false });

  if (error) {
    throw normalizePostgrestError(error, 'Gagal memuat antrean persetujuan.');
  }
  return (data ?? []).map(mapApproval);
}

/**
 * Calls `public.jenjara_decide_submission(p_approval_id, p_decision, p_note)`.
 * Server enforces `FOR UPDATE`, anti-self-approval, sequential order, and delegation validity.
 */
export async function decideSubmission(
  client: TypedSupabaseClient | null,
  input: DecideSubmissionInput,
): Promise<Json> {
  const sb = requireSupabaseClient(client);
  const p_approval_id = assertValidUuid(input.approvalId, 'Approval ID');

  if (input.decision !== 'APPROVED' && input.decision !== 'REJECTED') {
    throw new ServiceError('VALIDATION_ERROR', 'Keputusan persetujuan tidak valid.');
  }

  const trimmedNote = input.note?.trim();
  if (input.decision === 'REJECTED') {
    assertNonEmptyText(trimmedNote ?? '', 'Alasan penolakan', 5, 1000);
  }

  const { data, error } = await sb.rpc('jenjara_decide_submission', {
    p_approval_id,
    p_decision: input.decision,
    ...(trimmedNote ? { p_note: trimmedNote } : {}),
  });

  if (error) {
    throw normalizePostgrestError(error, 'Gagal memproses keputusan persetujuan.');
  }
  return data;
}
