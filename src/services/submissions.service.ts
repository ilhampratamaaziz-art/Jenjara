import type { Database, Json } from '../types/database.types';
import {
  assertNonEmptyText,
  assertPositiveAmount,
  assertValidUuid,
  normalizePostgrestError,
  requireSupabaseClient,
  type TypedSupabaseClient,
} from './serviceUtils';

export const SUBMISSION_COLUMNS =
  'id, submission_number, applicant_id, unit_id, title, submission_type, amount, description, status, rule_id, rule_version, rule_name_snapshot, current_step_order, hold_reason, submitted_at, completed_at, created_at, updated_at' as const;

export const SUBMISSION_TIMELINE_COLUMNS =
  'id, submission_id, event_type, actor_display_name, actor_role_label, old_status, new_status, summary_note, occurred_at' as const;

export interface SubmissionRecord {
  id: string;
  submissionNumber: string;
  applicantId: string;
  unitId: string;
  title: string;
  submissionType: string;
  amount: number;
  description: string;
  status: string;
  ruleId: string;
  ruleVersion: number;
  ruleNameSnapshot: string;
  currentStepOrder: number | null;
  holdReason: string | null;
  submittedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubmissionTimelineEventRecord {
  id: string;
  submissionId: string;
  eventType: string;
  actorDisplayName: string;
  actorRoleLabel: string;
  oldStatus: string | null;
  newStatus: string;
  summaryNote: string;
  occurredAt: string;
}

export interface ListSubmissionsOptions {
  status?: string;
  limit?: number;
  offset?: number;
}

/**
 * Matches actual live RPC `public.jenjara_create_draft`:
 * `(p_title, p_submission_type, p_amount, p_description) -> uuid`.
 * Note: `unit_id` is derived server-side from the caller's profile.
 */
export interface CreateDraftInput {
  title: string;
  submissionType: string;
  amount: number;
  description: string;
}

function mapSubmission(row: Database['public']['Tables']['submissions']['Row']): SubmissionRecord {
  return {
    id: row.id,
    submissionNumber: row.submission_number,
    applicantId: row.applicant_id,
    unitId: row.unit_id,
    title: row.title,
    submissionType: row.submission_type,
    amount: row.amount,
    description: row.description,
    status: row.status,
    ruleId: row.rule_id,
    ruleVersion: row.rule_version,
    ruleNameSnapshot: row.rule_name_snapshot,
    currentStepOrder: row.current_step_order,
    holdReason: row.hold_reason,
    submittedAt: row.submitted_at,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapTimelineEvent(
  row: Database['public']['Tables']['submission_timeline_events']['Row'],
): SubmissionTimelineEventRecord {
  return {
    id: row.id,
    submissionId: row.submission_id,
    eventType: row.event_type,
    actorDisplayName: row.actor_display_name,
    actorRoleLabel: row.actor_role_label,
    oldStatus: row.old_status,
    newStatus: row.new_status,
    summaryNote: row.summary_note,
    occurredAt: row.occurred_at,
  };
}

export async function listSubmissions(
  client: TypedSupabaseClient | null,
  options: ListSubmissionsOptions = {},
): Promise<SubmissionRecord[]> {
  const sb = requireSupabaseClient(client);
  const limit = Math.min(Math.max(options.limit ?? 20, 1), 100);
  const offset = Math.max(options.offset ?? 0, 0);

  let query = sb
    .from('submissions')
    .select(SUBMISSION_COLUMNS)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (options.status) {
    query = query.eq('status', options.status);
  }

  const { data, error } = await query;
  if (error) {
    throw normalizePostgrestError(error, 'Gagal memuat daftar pengajuan.');
  }
  return (data ?? []).map(mapSubmission);
}

export async function getSubmissionById(
  client: TypedSupabaseClient | null,
  submissionId: string,
): Promise<SubmissionRecord | null> {
  const sb = requireSupabaseClient(client);
  const validId = assertValidUuid(submissionId, 'Submission ID');

  const { data, error } = await sb
    .from('submissions')
    .select(SUBMISSION_COLUMNS)
    .eq('id', validId)
    .maybeSingle();

  if (error) {
    throw normalizePostgrestError(error, 'Gagal memuat detail pengajuan.');
  }
  return data ? mapSubmission(data) : null;
}

export async function getSubmissionTimeline(
  client: TypedSupabaseClient | null,
  submissionId: string,
): Promise<SubmissionTimelineEventRecord[]> {
  const sb = requireSupabaseClient(client);
  const validId = assertValidUuid(submissionId, 'Submission ID');

  const { data, error } = await sb
    .from('submission_timeline_events')
    .select(SUBMISSION_TIMELINE_COLUMNS)
    .eq('submission_id', validId)
    .order('occurred_at', { ascending: true });

  if (error) {
    throw normalizePostgrestError(error, 'Gagal memuat timeline pengajuan.');
  }
  return (data ?? []).map(mapTimelineEvent);
}

/**
 * Calls `public.jenjara_create_draft`.
 * Server enforces `unit_id`, `applicant_id`, active rule (`is_demo_assumption = false`), and `submission_number`.
 */
export async function createDraft(
  client: TypedSupabaseClient | null,
  input: CreateDraftInput,
): Promise<string> {
  const sb = requireSupabaseClient(client);

  const p_title = assertNonEmptyText(input.title, 'Judul pengajuan', 4, 140);
  const p_submission_type = assertNonEmptyText(input.submissionType, 'Jenis pengajuan', 2, 80);
  const p_amount = assertPositiveAmount(input.amount, 'Nominal pengajuan');
  const p_description = assertNonEmptyText(input.description, 'Deskripsi pengajuan', 10, 1000);

  const { data, error } = await sb.rpc('jenjara_create_draft', {
    p_title,
    p_submission_type,
    p_amount,
    p_description,
  });

  if (error || typeof data !== 'string') {
    throw normalizePostgrestError(error, 'Gagal membuat draf pengajuan.');
  }
  return data;
}

/**
 * Calls `public.jenjara_update_draft`.
 * Updates an owned Draft atomically via SECURITY DEFINER RPC (never direct table UPDATE).
 * Requires migration `20261219013000_create_update_draft_rpc.sql` to be applied on Supabase.
 */
export async function updateDraft(
  client: TypedSupabaseClient | null,
  submissionId: string,
  input: CreateDraftInput,
): Promise<string> {
  const sb = requireSupabaseClient(client);
  const p_submission_id = assertValidUuid(submissionId, 'Submission ID');
  const p_title = assertNonEmptyText(input.title, 'Judul pengajuan', 4, 140);
  const p_submission_type = assertNonEmptyText(input.submissionType, 'Jenis pengajuan', 2, 80);
  const p_amount = assertPositiveAmount(input.amount, 'Nominal pengajuan');
  const p_description = assertNonEmptyText(input.description, 'Deskripsi pengajuan', 10, 1000);

  const { data, error } = await sb.rpc('jenjara_update_draft', {
    p_submission_id,
    p_title,
    p_submission_type,
    p_amount,
    p_description,
  });

  if (error || typeof data !== 'string') {
    throw normalizePostgrestError(error, 'Gagal memperbarui draf pengajuan.');
  }
  return data;
}

/**
 * Calls `public.jenjara_submit_submission(p_submission_id)`.
 */
export async function submitSubmission(
  client: TypedSupabaseClient | null,
  submissionId: string,
): Promise<Json> {
  const sb = requireSupabaseClient(client);
  const p_submission_id = assertValidUuid(submissionId, 'Submission ID');

  const { data, error } = await sb.rpc('jenjara_submit_submission', {
    p_submission_id,
  });

  if (error) {
    throw normalizePostgrestError(error, 'Gagal mengirim pengajuan ke jalur persetujuan.');
  }
  return data;
}

/**
 * Calls `public.jenjara_cancel_draft(p_submission_id, p_reason)`.
 * Note: Live schema currently supports cancelling Drafts only (no `jenjara_cancel_submission` RPC).
 */
export async function cancelDraft(
  client: TypedSupabaseClient | null,
  submissionId: string,
  reason: string,
): Promise<void> {
  const sb = requireSupabaseClient(client);
  const p_submission_id = assertValidUuid(submissionId, 'Submission ID');
  const p_reason = assertNonEmptyText(reason, 'Alasan pembatalan', 5, 500);

  const { error } = await sb.rpc('jenjara_cancel_draft', {
    p_submission_id,
    p_reason,
  });

  if (error) {
    throw normalizePostgrestError(error, 'Gagal membatalkan draf pengajuan.');
  }
}
