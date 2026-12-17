import type { Database, Json } from '../types/database.types';
import { getOrLoadReference, invalidateReferenceCache } from '../core/referenceCache';
import {
  assertNonEmptyText,
  assertValidUuid,
  normalizePostgrestError,
  requireSupabaseClient,
  ServiceError,
  type TypedSupabaseClient,
} from './serviceUtils';

export const APPROVAL_RULE_COLUMNS =
  'id, rule_code, version, name, description, min_amount, max_amount, is_active, is_demo_assumption, effective_from, effective_to, source_change_request_id, created_by, created_at' as const;

export const APPROVAL_RULE_STEP_COLUMNS =
  'id, rule_id, step_order, approver_level, role_label, subtitle, default_approver_id, created_at' as const;

export const RULE_CHANGE_REQUEST_COLUMNS =
  'id, target_rule_code, proposed_version, proposed_payload, effective_from, change_reason, maker_id, checker_id, status, decision_note, decided_at, created_at' as const;

export interface ApprovalRuleRecord {
  id: string;
  ruleCode: string;
  version: number;
  name: string;
  description: string;
  minAmount: number;
  maxAmount: number | null;
  isActive: boolean;
  isDemoAssumption: boolean;
  effectiveFrom: string;
  effectiveTo: string | null;
  sourceChangeRequestId: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface ApprovalRuleStepRecord {
  id: string;
  ruleId: string;
  stepOrder: number;
  approverLevel: string;
  roleLabel: string;
  subtitle: string;
  defaultApproverId: string | null;
  createdAt: string;
}

export interface RuleChangeRequestRecord {
  id: string;
  targetRuleCode: string;
  proposedVersion: number;
  proposedPayload: Json;
  effectiveFrom: string;
  changeReason: string;
  makerId: string;
  checkerId: string | null;
  status: string;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface CreateRuleChangeRequestInput {
  targetRuleCode: string;
  proposedVersion: number;
  payload: Json;
  effectiveFrom: string;
  changeReason: string;
}

export interface DecideRuleChangeRequestInput {
  requestId: string;
  decision: 'APPROVE' | 'REJECT';
  decisionNote: string;
}

function mapRule(row: Database['public']['Tables']['approval_rules']['Row']): ApprovalRuleRecord {
  return {
    id: row.id,
    ruleCode: row.rule_code,
    version: row.version,
    name: row.name,
    description: row.description,
    minAmount: row.min_amount,
    maxAmount: row.max_amount,
    isActive: row.is_active,
    isDemoAssumption: row.is_demo_assumption,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
    sourceChangeRequestId: row.source_change_request_id,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

function mapRuleStep(
  row: Database['public']['Tables']['approval_rule_steps']['Row'],
): ApprovalRuleStepRecord {
  return {
    id: row.id,
    ruleId: row.rule_id,
    stepOrder: row.step_order,
    approverLevel: row.approver_level,
    roleLabel: row.role_label,
    subtitle: row.subtitle,
    defaultApproverId: row.default_approver_id,
    createdAt: row.created_at,
  };
}

function mapRuleChangeRequest(
  row: Database['public']['Tables']['rule_change_requests']['Row'],
): RuleChangeRequestRecord {
  return {
    id: row.id,
    targetRuleCode: row.target_rule_code,
    proposedVersion: row.proposed_version,
    proposedPayload: row.proposed_payload,
    effectiveFrom: row.effective_from,
    changeReason: row.change_reason,
    makerId: row.maker_id,
    checkerId: row.checker_id,
    status: row.status,
    decisionNote: row.decision_note,
    decidedAt: row.decided_at,
    createdAt: row.created_at,
  };
}

/**
 * Fetches official active non-demo approval rules (`is_active = true`, `is_demo_assumption = false`).
 * Cached per-client for 5 minutes; automatically invalidated when a rule change is approved.
 */
export async function listPublishedApprovalRules(
  client: TypedSupabaseClient | null,
): Promise<ApprovalRuleRecord[]> {
  const sb = requireSupabaseClient(client);

  return getOrLoadReference(sb, 'rules:published', async () => {
    const { data, error } = await sb
      .from('approval_rules')
      .select(APPROVAL_RULE_COLUMNS)
      .eq('is_active', true)
      .eq('is_demo_assumption', false)
      .order('min_amount', { ascending: true });

    if (error) {
      throw normalizePostgrestError(error, 'Gagal memuat aturan persetujuan resmi.');
    }
    return (data ?? []).map(mapRule);
  });
}

/**
 * Batched step loader eliminating N+1 queries across multiple rules.
 */
export async function listApprovalRuleStepsByRuleIds(
  client: TypedSupabaseClient | null,
  ruleIds: string[],
): Promise<Record<string, ApprovalRuleStepRecord[]>> {
  const sb = requireSupabaseClient(client);
  if (ruleIds.length === 0) return {};

  const validIds = Array.from(new Set(ruleIds.map((id) => assertValidUuid(id, 'Rule ID'))));
  const { data, error } = await sb
    .from('approval_rule_steps')
    .select(APPROVAL_RULE_STEP_COLUMNS)
    .in('rule_id', validIds)
    .order('step_order', { ascending: true });

  if (error) {
    throw normalizePostgrestError(error, 'Gagal memuat tahapan aturan persetujuan.');
  }

  const grouped: Record<string, ApprovalRuleStepRecord[]> = {};
  for (const row of data ?? []) {
    const mapped = mapRuleStep(row);
    if (!grouped[mapped.ruleId]) {
      grouped[mapped.ruleId] = [];
    }
    grouped[mapped.ruleId].push(mapped);
  }
  return grouped;
}

export async function listPublishedApprovalRulesWithSteps(
  client: TypedSupabaseClient | null,
): Promise<Array<ApprovalRuleRecord & { steps: ApprovalRuleStepRecord[] }>> {
  const sb = requireSupabaseClient(client);

  return getOrLoadReference(sb, 'rules:published_with_steps', async () => {
    const rules = await listPublishedApprovalRules(sb);
    const stepsMap = await listApprovalRuleStepsByRuleIds(
      sb,
      rules.map((r) => r.id),
    );
    return rules.map((r) => ({
      ...r,
      steps: stepsMap[r.id] ?? [],
    }));
  });
}

export async function listApprovalRuleSteps(
  client: TypedSupabaseClient | null,
  ruleId: string,
): Promise<ApprovalRuleStepRecord[]> {
  const sb = requireSupabaseClient(client);
  const validRuleId = assertValidUuid(ruleId, 'Rule ID');

  const { data, error } = await sb
    .from('approval_rule_steps')
    .select(APPROVAL_RULE_STEP_COLUMNS)
    .eq('rule_id', validRuleId)
    .order('step_order', { ascending: true });

  if (error) {
    throw normalizePostgrestError(error, 'Gagal memuat tahapan aturan persetujuan.');
  }
  return (data ?? []).map(mapRuleStep);
}

export async function listRuleChangeRequests(
  client: TypedSupabaseClient | null,
  status?: string,
): Promise<RuleChangeRequestRecord[]> {
  const sb = requireSupabaseClient(client);

  let query = sb
    .from('rule_change_requests')
    .select(RULE_CHANGE_REQUEST_COLUMNS)
    .order('created_at', { ascending: false });

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) {
    throw normalizePostgrestError(error, 'Gagal memuat permintaan perubahan aturan.');
  }
  return (data ?? []).map(mapRuleChangeRequest);
}

/**
 * Calls `public.jenjara_create_rule_change_request`.
 * Server enforces `business_policy_admin` with `MAKER` capability and payload validation.
 */
export async function createRuleChangeRequest(
  client: TypedSupabaseClient | null,
  input: CreateRuleChangeRequestInput,
): Promise<string> {
  const sb = requireSupabaseClient(client);

  const p_target_rule_code = assertNonEmptyText(input.targetRuleCode, 'Kode aturan', 2, 64);
  if (!Number.isInteger(input.proposedVersion) || input.proposedVersion < 1) {
    throw new ServiceError('VALIDATION_ERROR', 'Versi usulan harus bilangan bulat >= 1.');
  }
  if (!Number.isFinite(Date.parse(input.effectiveFrom))) {
    throw new ServiceError('VALIDATION_ERROR', 'Tanggal efektif usulan tidak valid.');
  }
  const p_change_reason = assertNonEmptyText(input.changeReason, 'Alasan perubahan', 10, 1000);

  const { data, error } = await sb.rpc('jenjara_create_rule_change_request', {
    p_target_rule_code,
    p_proposed_version: input.proposedVersion,
    p_payload: input.payload,
    p_effective_from: input.effectiveFrom,
    p_change_reason,
  });

  if (error || typeof data !== 'string') {
    throw normalizePostgrestError(error, 'Gagal membuat usulan perubahan aturan.');
  }
  return data;
}

/**
 * Calls `public.jenjara_decide_rule_change_request`.
 * Server enforces `CHECKER` capability and `maker_id <> auth.uid()` (Maker-Checker SoD).
 */
export async function decideRuleChangeRequest(
  client: TypedSupabaseClient | null,
  input: DecideRuleChangeRequestInput,
): Promise<Json> {
  const sb = requireSupabaseClient(client);
  const p_request_id = assertValidUuid(input.requestId, 'Request ID');

  if (input.decision !== 'APPROVE' && input.decision !== 'REJECT') {
    throw new ServiceError(
      'VALIDATION_ERROR',
      'Keputusan perubahan aturan harus APPROVE atau REJECT.',
    );
  }

  const p_decision_note = assertNonEmptyText(input.decisionNote, 'Catatan keputusan Checker', 5, 1000);
  const { data, error } = await sb.rpc('jenjara_decide_rule_change_request', {
    p_request_id,
    p_decision: input.decision,
    p_decision_note,
  });

  if (error) {
    throw normalizePostgrestError(error, 'Gagal memproses keputusan perubahan aturan.');
  }
  invalidateReferenceCache(sb, 'rules:');
  return data;
}
