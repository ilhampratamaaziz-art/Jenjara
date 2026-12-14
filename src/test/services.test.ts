import { describe, expect, it, vi } from 'vitest';
import type { TypedSupabaseClient } from '../services/serviceUtils';
import { normalizePostgrestError, ServiceError } from '../services/serviceUtils';
import {
  DIRECTORY_PROFILE_COLUMNS,
  getDirectoryProfiles,
  getMyProfile,
} from '../services/profiles.service';
import {
  cancelDraft,
  createDraft,
  listSubmissions,
  submitSubmission,
} from '../services/submissions.service';
import { decideSubmission } from '../services/approvals.service';
import { createDelegation, revokeDelegation } from '../services/delegations.service';
import { resolveEscalation } from '../services/escalations.service';
import {
  createRuleChangeRequest,
  decideRuleChangeRequest,
} from '../services/rule-governance.service';
import {
  decideBreakGlass,
  endBreakGlass,
  processBreakGlassLifecycle,
  requestBreakGlass,
  reviewBreakGlass,
} from '../services/break-glass.service';

const UUID_1 = '11111111-1111-4111-8111-111111111111';
const UUID_2 = '22222222-2222-4222-8222-222222222222';
const UUID_3 = '33333333-3333-4333-8333-333333333333';

function makeRpcMock(returnData: unknown = UUID_1, error: unknown = null) {
  const rpc = vi.fn().mockResolvedValue({ data: returnData, error });
  return {
    client: { rpc } as unknown as TypedSupabaseClient,
    rpc,
  };
}

describe('Typed Service Layer & Exact RPC Contracts (Tahap C)', () => {
  it('throws NOT_CONFIGURED cleanly when Supabase client is null', async () => {
    await expect(getMyProfile(null, UUID_1)).rejects.toMatchObject({
      code: 'NOT_CONFIGURED',
    });
    await expect(
      createDraft(null, {
        title: 'Pengadaan Laptop',
        submissionType: 'Pengadaan Barang',
        amount: 2_500_000,
        description: 'Pengadaan laptop kerja unit teknologi informasi.',
      }),
    ).rejects.toMatchObject({ code: 'NOT_CONFIGURED' });
  });

  it('normalizes Postgres error codes safely without exposing SQL internals', () => {
    const forbidden = normalizePostgrestError(
      { code: '42501', message: 'permission denied for table audit_logs' },
      'fallback',
    );
    expect(forbidden).toBeInstanceOf(ServiceError);
    expect(forbidden.code).toBe('FORBIDDEN');
    expect(forbidden.message).not.toContain('audit_logs');

    const conflict = normalizePostgrestError({ code: '23P01', message: 'gist overlap' }, 'fallback');
    expect(conflict.code).toBe('CONFLICT');
    expect(conflict.message).not.toContain('gist');
  });

  it('queries directory_profiles with explicit non-email columns and maps submissions accurately', async () => {
    const selectSpy = vi.fn();
    const client = {
      from: vi.fn().mockImplementation((table: string) => {
        const chain = {
          select: (cols: string) => {
            selectSpy(table, cols);
            return chain;
          },
          order: () => chain,
          range: () => chain,
          eq: () => chain,
          then: (resolve: (v: unknown) => void) => {
            if (table === 'directory_profiles') {
              return resolve({
                data: [
                  {
                    id: UUID_1,
                    full_name: 'Siti Rahma',
                    job_title: 'Kepala Unit',
                    unit_id: UUID_2,
                    avatar_initials: 'SR',
                    avatar_bg: 'from-success to-[#45B67B]',
                    is_active: true,
                  },
                ],
                error: null,
              });
            }
            return resolve({
              data: [
                {
                  id: UUID_1,
                  submission_number: 'PJ-2026-001',
                  applicant_id: UUID_2,
                  unit_id: UUID_3,
                  title: 'Pengadaan Router',
                  submission_type: 'Pengadaan Perangkat',
                  amount: 1500000,
                  description: 'Pengadaan router cadangan ruang server.',
                  status: 'Pending',
                  rule_id: UUID_1,
                  rule_version: 1,
                  rule_name_snapshot: 'Aturan Resmi v1',
                  current_step_order: 1,
                  hold_reason: null,
                  submitted_at: '2026-12-14T01:00:00Z',
                  completed_at: null,
                  created_at: '2026-12-14T00:00:00Z',
                  updated_at: '2026-12-14T01:00:00Z',
                },
              ],
              error: null,
            });
          },
        };
        return chain;
      }),
    } as unknown as TypedSupabaseClient;

    const dir = await getDirectoryProfiles(client);
    expect(dir).toHaveLength(1);
    expect(dir[0].fullName).toBe('Siti Rahma');
    expect(DIRECTORY_PROFILE_COLUMNS).not.toContain('email');
    expect(selectSpy).toHaveBeenCalledWith('directory_profiles', DIRECTORY_PROFILE_COLUMNS);

    const subs = await listSubmissions(client, { limit: 10, offset: 0 });
    expect(subs[0].submissionNumber).toBe('PJ-2026-001');
    expect(subs[0].ruleNameSnapshot).toBe('Aturan Resmi v1');
  });

  it('calls submission and approval RPCs with exact live parameter names', async () => {
    const { client, rpc } = makeRpcMock(UUID_1);
    const id = await createDraft(client, {
      title: 'Pengadaan Monitor',
      submissionType: 'Pengadaan Barang',
      amount: 3_000_000,
      description: 'Pengadaan monitor kerja untuk tim desain.',
    });
    expect(id).toBe(UUID_1);
    expect(rpc).toHaveBeenCalledWith('jenjara_create_draft', {
      p_title: 'Pengadaan Monitor',
      p_submission_type: 'Pengadaan Barang',
      p_amount: 3_000_000,
      p_description: 'Pengadaan monitor kerja untuk tim desain.',
    });

    await submitSubmission(client, UUID_1);
    expect(rpc).toHaveBeenCalledWith('jenjara_submit_submission', { p_submission_id: UUID_1 });

    await cancelDraft(client, UUID_1, 'Revisi kebutuhan anggaran');
    expect(rpc).toHaveBeenCalledWith('jenjara_cancel_draft', {
      p_submission_id: UUID_1,
      p_reason: 'Revisi kebutuhan anggaran',
    });

    await decideSubmission(client, {
      approvalId: UUID_2,
      decision: 'REJECTED',
      note: 'RAB belum melampirkan penawaran vendor.',
    });
    expect(rpc).toHaveBeenCalledWith('jenjara_decide_submission', {
      p_approval_id: UUID_2,
      p_decision: 'REJECTED',
      p_note: 'RAB belum melampirkan penawaran vendor.',
    });

    await expect(
      decideSubmission(client, { approvalId: UUID_2, decision: 'REJECTED', note: 'no' }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('validates and calls delegation, escalation, rule-governance, and break-glass RPCs', async () => {
    const { client, rpc } = makeRpcMock(UUID_1);

    await createDelegation(client, {
      delegateId: UUID_2,
      role: 'kepala_unit',
      unitId: UUID_3,
      reason: 'Pelimpahan wewenang selama cuti tahunan.',
      validFrom: '2026-12-15T00:00:00Z',
      validUntil: '2026-12-25T00:00:00Z',
    });
    expect(rpc).toHaveBeenCalledWith('jenjara_create_delegation', {
      p_delegate_id: UUID_2,
      p_role: 'kepala_unit',
      p_unit_id: UUID_3,
      p_reason: 'Pelimpahan wewenang selama cuti tahunan.',
      p_valid_from: '2026-12-15T00:00:00Z',
      p_valid_until: '2026-12-25T00:00:00Z',
    });

    await expect(
      createDelegation(client, {
        delegateId: UUID_2,
        role: 'kepala_unit',
        unitId: UUID_3,
        reason: 'Durasi melebihi batas 90 hari kerja.',
        validFrom: '2026-01-01T00:00:00Z',
        validUntil: '2026-06-01T00:00:00Z',
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    await revokeDelegation(client, UUID_1, 'Delegator kembali aktif.');
    expect(rpc).toHaveBeenCalledWith('jenjara_revoke_delegation', {
      p_delegation_id: UUID_1,
      p_reason: 'Delegator kembali aktif.',
    });

    await resolveEscalation(client, {
      escalationId: UUID_1,
      overrideApproverId: UUID_2,
      resolutionNote: 'Penunjukan pejabat pengganti sesuai SK.',
    });
    expect(rpc).toHaveBeenCalledWith('jenjara_resolve_escalation', {
      p_escalation_id: UUID_1,
      p_override_approver_id: UUID_2,
      p_resolution_note: 'Penunjukan pejabat pengganti sesuai SK.',
    });

    await createRuleChangeRequest(client, {
      targetRuleCode: 'OFFICIAL_TIER_1',
      proposedVersion: 1,
      payload: { min_amount: 0, max_amount: 1000000, steps: [] },
      effectiveFrom: '2027-01-01T00:00:00Z',
      changeReason: 'Penetapan awal aturan resmi organisasi.',
    });
    expect(rpc).toHaveBeenCalledWith('jenjara_create_rule_change_request', {
      p_target_rule_code: 'OFFICIAL_TIER_1',
      p_proposed_version: 1,
      p_payload: { min_amount: 0, max_amount: 1000000, steps: [] },
      p_effective_from: '2027-01-01T00:00:00Z',
      p_change_reason: 'Penetapan awal aturan resmi organisasi.',
    });

    await decideRuleChangeRequest(client, {
      requestId: UUID_1,
      decision: 'APPROVE',
      decisionNote: 'Disetujui sesuai hasil rapat kebijakan.',
    });
    expect(rpc).toHaveBeenCalledWith('jenjara_decide_rule_change_request', {
      p_request_id: UUID_1,
      p_decision: 'APPROVE',
      p_decision_note: 'Disetujui sesuai hasil rapat kebijakan.',
    });

    await requestBreakGlass(client, {
      ticketRef: 'INC-2026-001',
      reason: 'Investigasi kegagalan eskalasi dokumen pada unit operasional.',
      scope: 'INCIDENT_SUBMISSION_READ',
      targetSubmissionId: UUID_2,
    });
    expect(rpc).toHaveBeenCalledWith('jenjara_request_break_glass', {
      p_ticket_ref: 'INC-2026-001',
      p_reason: 'Investigasi kegagalan eskalasi dokumen pada unit operasional.',
      p_scope: 'INCIDENT_SUBMISSION_READ',
      p_target_submission_id: UUID_2,
    });

    await expect(
      decideBreakGlass(client, { sessionId: UUID_1, decision: 'APPROVE', durationMinutes: 300 }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    await decideBreakGlass(client, {
      sessionId: UUID_1,
      decision: 'APPROVE',
      durationMinutes: 60,
      note: 'Disetujui untuk diagnosa insiden.',
    });
    expect(rpc).toHaveBeenCalledWith('jenjara_decide_break_glass', {
      p_session_id: UUID_1,
      p_decision: 'APPROVE',
      p_duration_minutes: 60,
      p_note: 'Disetujui untuk diagnosa insiden.',
    });

    await endBreakGlass(client, UUID_1, 'Investigasi selesai lebih cepat.');
    expect(rpc).toHaveBeenCalledWith('jenjara_end_break_glass', {
      p_session_id: UUID_1,
      p_reason: 'Investigasi selesai lebih cepat.',
    });

    await reviewBreakGlass(client, {
      sessionId: UUID_1,
      result: 'VERIFIED_JUSTIFIED',
      note: 'Penggunaan sesuai prosedur insiden.',
    });
    expect(rpc).toHaveBeenCalledWith('jenjara_review_break_glass', {
      p_session_id: UUID_1,
      p_result: 'VERIFIED_JUSTIFIED',
      p_note: 'Penggunaan sesuai prosedur insiden.',
    });

    await processBreakGlassLifecycle(client);
    expect(rpc).toHaveBeenCalledWith('jenjara_process_break_glass_lifecycle');
  });
});
