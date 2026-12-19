import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { Sidebar } from '../components/shell/Sidebar';
import { localStoragePersistence } from '../core/persistence';
import {
  canApproverActOnSubmission,
  getEffectiveDelegationStatus,
  processStepApproval,
  processStepRejection,
} from '../core/routingEngine';
import { DEMO_PERSONAS } from '../core/seedData';
import type { DemoDelegation, Submission } from '../core/types';
import { DelegationsPage } from '../pages/DelegationsPage';
import { GovernancePage } from '../pages/GovernancePage';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

const APPLICANT = DEMO_PERSONAS.find((p) => p.id === 'usr-app-01')!;
const KEPALA_UNIT = DEMO_PERSONAS.find((p) => p.id === 'usr-ku-01')!;
const MANAJER = DEMO_PERSONAS.find((p) => p.id === 'usr-mgr-01')!;
const AUDITOR = DEMO_PERSONAS.find((p) => p.id === 'usr-jury-01')!;

function makeDelegation(overrides: Partial<DemoDelegation> = {}): DemoDelegation {
  return {
    id: 'dlg-test-1',
    delegatorId: KEPALA_UNIT.id,
    delegatorName: KEPALA_UNIT.name,
    delegateId: MANAJER.id,
    delegateName: MANAJER.name,
    approverLevel: 'kepala_unit',
    unitId: 'unit-ti',
    unitName: 'Teknologi Informasi',
    validFrom: new Date(Date.now() - 3_600_000).toISOString(),
    validUntil: new Date(Date.now() + 86_400_000).toISOString(),
    reason: 'Pengujian delegasi aktif dan valid.',
    status: 'ACTIVE',
    createdAt: new Date(Date.now() - 7_200_000).toISOString(),
    ...overrides,
  };
}

function makeTiPendingSubmission(overrides: Partial<Submission> = {}): Submission {
  return {
    id: 'sub-test-ti',
    submissionNumber: 'PJ-2026-999',
    applicantId: APPLICANT.id,
    applicantName: APPLICANT.name,
    applicantInitials: 'IP',
    title: 'Uji Delegasi TI',
    type: 'Operasional & ATK',
    amount: 750_000,
    unitId: 'unit-ti',
    unitName: 'Teknologi Informasi',
    description: 'Pengajuan pengujian delegasi untuk unit Teknologi Informasi.',
    status: 'Pending',
    ruleId: 'rule-tier-1',
    ruleName: 'Jalur 1 Tingkat (Operasional Kecil)',
    currentStepOrder: 1,
    approvalRoute: [
      {
        id: 'sub-test-ti-1',
        stepOrder: 1,
        level: 'kepala_unit',
        roleLabel: 'Kepala Unit',
        subtitle: 'Persetujuan Akhir',
        approverId: KEPALA_UNIT.id,
        approverName: KEPALA_UNIT.name,
        status: 'Current',
      },
    ],
    attachments: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('Tahap 4 — Demo Mode Delegation Integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useWorkspaceStore.getState().resetDemoData();
  });

  it('allows valid ACTIVE delegation on matching unit/level and records both delegate & delegator in audit log', () => {
    const dlg = makeDelegation();
    const sub = makeTiPendingSubmission();
    const now = Date.now();

    expect(getEffectiveDelegationStatus(dlg, now)).toBe('ACTIVE');
    expect(canApproverActOnSubmission(sub, MANAJER, [dlg], now)).toBe(true);

    const { submission: approved, auditLog } = processStepApproval({
      submission: sub,
      approver: MANAJER,
      note: 'Disetujui sesuai wewenang delegasi.',
      delegations: [dlg],
      nowMs: now,
    });

    expect(approved.status).toBe('Approved');
    expect(auditLog.actorName).toBe(MANAJER.name);
    expect(auditLog.actorRole).toContain(KEPALA_UNIT.name);
    expect(auditLog.note).toContain(KEPALA_UNIT.name);
    expect(auditLog.note).toContain('kepala_unit');

    // Duplicate decision prevented
    expect(() =>
      processStepApproval({
        submission: approved,
        approver: MANAJER,
        delegations: [dlg],
        nowMs: now,
      }),
    ).toThrow(/selesai/i);
  });

  it('rejects scheduled (not started), expired, revoked, wrong role, wrong unit, and self-approval delegations', () => {
    const sub = makeTiPendingSubmission();
    const now = Date.now();

    const scheduled = makeDelegation({
      validFrom: new Date(now + 3_600_000).toISOString(),
      validUntil: new Date(now + 86_400_000).toISOString(),
    });
    expect(getEffectiveDelegationStatus(scheduled, now)).toBe('SCHEDULED');
    expect(canApproverActOnSubmission(sub, MANAJER, [scheduled], now)).toBe(false);

    const expired = makeDelegation({
      validFrom: new Date(now - 86_400_000).toISOString(),
      validUntil: new Date(now - 3_600_000).toISOString(),
    });
    expect(getEffectiveDelegationStatus(expired, now)).toBe('EXPIRED');
    expect(canApproverActOnSubmission(sub, MANAJER, [expired], now)).toBe(false);

    const revoked = makeDelegation({ status: 'REVOKED' });
    expect(getEffectiveDelegationStatus(revoked, now)).toBe('REVOKED');
    expect(canApproverActOnSubmission(sub, MANAJER, [revoked], now)).toBe(false);

    // Wrong unit scope (submission in unit-ops while delegation covers unit-ti)
    const activeTi = makeDelegation();
    const opsSub = makeTiPendingSubmission({ unitId: 'unit-ops', unitName: 'Operasional & Umum' });
    expect(canApproverActOnSubmission(opsSub, MANAJER, [activeTi], now)).toBe(false);

    // Non-approver role (Applicant / Auditor) cannot act via delegation
    const appDlg = makeDelegation({ delegateId: APPLICANT.id, delegateName: APPLICANT.name });
    expect(canApproverActOnSubmission(sub, APPLICANT, [appDlg], now)).toBe(false);
    expect(canApproverActOnSubmission(sub, AUDITOR, [activeTi], now)).toBe(false);

    // Anti-self-approval even with matching delegation
    const selfSub = makeTiPendingSubmission({ applicantId: MANAJER.id, applicantName: MANAJER.name });
    expect(canApproverActOnSubmission(selfSub, MANAJER, [activeTi], now)).toBe(false);
  });

  it('prevents delegator from delegating a higher authority level than their own', () => {
    useWorkspaceStore.getState().setActivePersona('usr-ku-01');
    expect(() =>
      useWorkspaceStore.getState().createDemoDelegation({
        delegateId: 'usr-mgr-01',
        approverLevel: 'direktur',
        unitId: 'unit-ti',
        validFrom: '2027-01-10T00:00:00.000Z',
        validUntil: '2027-01-15T23:59:59.000Z',
        reason: 'Percobaan delegasi tingkat lebih tinggi.',
      }),
    ).toThrow(/jenjang kewenangan yang Anda miliki/i);
  });

  it('allows delegate to process matching submission through store action and persists audit trail', () => {
    useWorkspaceStore.getState().setActivePersona('usr-app-01');
    const created = useWorkspaceStore.getState().createSubmission({
      title: 'Pengajuan ATK TI Delegasi',
      type: 'Operasional & ATK',
      amount: 600_000,
      unitId: 'unit-ti',
      description: 'Pengajuan pengujian approval lewat delegasi aktif di store.',
      saveAsDraft: false,
    });

    // Replace delegations with a guaranteed-active window for usr-ku-01 -> usr-mgr-01 on unit-ti
    const activeDlg = makeDelegation();
    useWorkspaceStore.setState({ delegations: [activeDlg] });

    useWorkspaceStore.getState().setActivePersona('usr-mgr-01');
    const approved = useWorkspaceStore
      .getState()
      .approveSubmission(created.id, 'Diproses mewakili Kepala Unit.');
    expect(approved.status).toBe('Approved');

    const log = useWorkspaceStore
      .getState()
      .auditLogs.find((l) => l.submissionId === created.id && l.action === 'APPROVED_FINAL');
    expect(log?.actorName).toBe(MANAJER.name);
    expect(log?.note).toContain(KEPALA_UNIT.name);
  });

  it('allows valid ACTIVE delegation to reject a submission and records both identities', () => {
    const dlg = makeDelegation();
    const sub = makeTiPendingSubmission();
    const now = Date.now();

    const { submission: rejected, auditLog } = processStepRejection({
      submission: sub,
      approver: MANAJER,
      reason: 'Dokumen belum lengkap sesuai standar pengadaan.',
      delegations: [dlg],
      nowMs: now,
    });

    expect(rejected.status).toBe('Rejected');
    expect(auditLog.action).toBe('REJECTED');
    expect(auditLog.actorName).toBe(MANAJER.name);
    expect(auditLog.actorRole).toContain(KEPALA_UNIT.name);
    expect(auditLog.note).toContain(KEPALA_UNIT.name);
  });

  it('persists delegations, ruleChangeRequests, rules, and auditLogs across subsequent submission actions', () => {
    useWorkspaceStore.getState().setActivePersona('usr-ku-01');
    const createdDlg = useWorkspaceStore.getState().createDemoDelegation({
      delegateId: 'usr-mgr-01',
      approverLevel: 'kepala_unit',
      unitId: 'unit-ti',
      validFrom: '2027-02-01T00:00:00.000Z',
      validUntil: '2027-02-10T23:59:59.000Z',
      reason: 'Uji persistensi delegasi lintas aksi submission.',
    });

    useWorkspaceStore.getState().setActivePersona('usr-mgr-01');
    const createdRcr = useWorkspaceStore.getState().createDemoRuleChangeRequest({
      ruleId: 'rule-tier-2',
      proposedMinAmount: 1_000_000,
      proposedMaxAmount: 6_500_000,
      summary: 'Uji persistensi usulan aturan.',
      reason: 'Memastikan data governance tidak terhapus saat createSubmission.',
    });

    useWorkspaceStore.getState().setActivePersona('usr-app-01');
    const sub = useWorkspaceStore.getState().createSubmission({
      title: 'Pengajuan Uji Persistensi',
      type: 'Operasional & ATK',
      amount: 500_000,
      unitId: 'unit-ti',
      description: 'Pengajuan untuk memeriksa persistensi seluruh slice governance.',
      saveAsDraft: false,
    });

    const loaded = localStoragePersistence.load();
    expect(loaded.delegations?.some((d) => d.id === createdDlg.id)).toBe(true);
    expect(loaded.ruleChangeRequests?.some((r) => r.id === createdRcr.id)).toBe(true);
    expect(loaded.rules?.length).toBeGreaterThanOrEqual(3);
    expect(loaded.auditLogs?.some((l) => l.submissionId === sub.id)).toBe(true);
    expect(loaded.auditLogs?.some((l) => l.submissionId === createdRcr.id)).toBe(true);
  });
});

describe('Tahap 4 — Demo Mode Governance (Maker-Checker & Live Rule Application)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useWorkspaceStore.getState().resetDemoData();
  });

  it('blocks Applicant and Auditor from proposing rule changes (Maker)', () => {
    useWorkspaceStore.getState().setActivePersona('usr-app-01');
    expect(() =>
      useWorkspaceStore.getState().createDemoRuleChangeRequest({
        ruleId: 'rule-tier-2',
        proposedMinAmount: 1_000_000,
        proposedMaxAmount: 7_000_000,
        summary: 'Applicant coba usul aturan.',
        reason: 'Alasan tidak sah oleh peran pemohon.',
      }),
    ).toThrow(/Maker/i);

    const { unmount } = render(
      <MotionConfig reducedMotion="user">
        <MemoryRouter>
          <GovernancePage />
        </MemoryRouter>
      </MotionConfig>,
    );
    expect(screen.getByRole('button', { name: /Usulkan Perubahan/i })).toBeDisabled();
    expect(screen.getByText(/Peran Pemohon tidak memiliki kewenangan Maker/i)).toBeInTheDocument();
    unmount();

    useWorkspaceStore.getState().setActivePersona('usr-jury-01');
    expect(() =>
      useWorkspaceStore.getState().createDemoRuleChangeRequest({
        ruleId: 'rule-tier-2',
        proposedMinAmount: 1_000_000,
        proposedMaxAmount: 7_000_000,
        summary: 'Auditor coba usul aturan.',
        reason: 'Alasan tidak sah oleh peran auditor.',
      }),
    ).toThrow(/Maker/i);

    render(
      <MotionConfig reducedMotion="user">
        <MemoryRouter>
          <GovernancePage />
        </MemoryRouter>
      </MotionConfig>,
    );
    expect(screen.getByRole('button', { name: /Usulkan Perubahan/i })).toBeDisabled();
    expect(screen.getByText(/Mode Auditor \(Read-Only\)/i)).toBeInTheDocument();
  });

  it('applies approved rule change to live rules, keeps old submission snapshots, persists across reload, and ignores rejected changes', () => {
    // Capture an existing high-value submission snapshot (sub-012 = Rp7.500.000, 3 tiers)
    const oldSubBefore = useWorkspaceStore
      .getState()
      .submissions.find((s) => s.id === 'sub-012')!;
    expect(oldSubBefore.ruleId).toBe('rule-tier-3');
    expect(oldSubBefore.approvalRoute).toHaveLength(3);

    // 1. Maker (Manajer) proposes raising rule-tier-2 cap to Rp7.500.000
    useWorkspaceStore.getState().setActivePersona('usr-mgr-01');
    const rejectedReq = useWorkspaceStore.getState().createDemoRuleChangeRequest({
      ruleId: 'rule-tier-2',
      proposedMinAmount: 1_000_000,
      proposedMaxAmount: 9_000_000,
      summary: 'Naikkan batas ke Rp9 juta (untuk uji tolak).',
      reason: 'Usulan percobaan yang akan ditolak oleh Checker.',
    });

    // Self-approval blocked
    expect(() =>
      useWorkspaceStore.getState().decideDemoRuleChangeRequest(rejectedReq.id, 'APPROVED', 'OK'),
    ).toThrow(/Maker-Checker/i);

    // Checker (Direktur) rejects with reason (<5 chars blocked first)
    useWorkspaceStore.getState().setActivePersona('usr-dir-01');
    expect(() =>
      useWorkspaceStore.getState().decideDemoRuleChangeRequest(rejectedReq.id, 'REJECTED', 'No'),
    ).toThrow(/5 karakter/i);
    useWorkspaceStore
      .getState()
      .decideDemoRuleChangeRequest(rejectedReq.id, 'REJECTED', 'Nominal terlalu tinggi untuk 2 tingkat.');
    expect(useWorkspaceStore.getState().rules.find((r) => r.id === 'rule-tier-2')?.maxAmount).toBe(
      5_000_000,
    );

    // Approve existing seeded proposal rcr-seed-001 (rule-tier-2 -> Rp1jt - Rp7.5jt)
    const approvedReq = useWorkspaceStore
      .getState()
      .decideDemoRuleChangeRequest('rcr-seed-001', 'APPROVED', 'Disetujui untuk efisiensi pengadaan.');
    expect(approvedReq.status).toBe('APPROVED');

    // Rules updated in memory AND persisted in localStorage
    const tier2 = useWorkspaceStore.getState().rules.find((r) => r.id === 'rule-tier-2')!;
    const tier3 = useWorkspaceStore.getState().rules.find((r) => r.id === 'rule-tier-3')!;
    expect(tier2.maxAmount).toBe(7_500_000);
    expect(tier2.version).toBe(approvedReq.proposedVersion);
    expect(tier2.updatedAt).toBeDefined();
    expect(tier3.minAmount).toBe(7_500_000); // contiguous boundary
    expect(tier3.version).toBe(2); // auto-aligned adjacent tier bumps version too
    expect(tier3.updatedAt).toBeDefined();

    const reloaded = localStoragePersistence.load();
    expect(reloaded.rules?.find((r) => r.id === 'rule-tier-2')?.maxAmount).toBe(7_500_000);

    // New Rp6.000.000 submission MUST use updated rule-tier-2 (2 tiers)
    useWorkspaceStore.getState().setActivePersona('usr-app-01');
    const newSub = useWorkspaceStore.getState().createSubmission({
      title: 'Pengajuan Uji Aturan Baru 6Jt',
      type: 'Pengadaan Barang',
      amount: 6_000_000,
      unitId: 'unit-ti',
      description: 'Pengujian bahwa pengajuan baru memakai aturan versi terbaru.',
      saveAsDraft: false,
    });
    expect(newSub.ruleId).toBe('rule-tier-2');
    expect(newSub.approvalRoute).toHaveLength(2);

    // Old submission snapshot MUST remain unchanged (rule-tier-3, 3 tiers)
    const oldSubAfter = useWorkspaceStore
      .getState()
      .submissions.find((s) => s.id === 'sub-012')!;
    expect(oldSubAfter.ruleId).toBe('rule-tier-3');
    expect(oldSubAfter.approvalRoute).toHaveLength(3);

    // Audit log captured both approval and application
    const approvedLog = useWorkspaceStore
      .getState()
      .auditLogs.find((l) => l.submissionId === 'rcr-seed-001' && l.action === 'RULE_APPROVED');
    expect(approvedLog?.note).toContain('Diterapkan ke aturan aktif');
  });
});

describe('Tahap 4 — Sidebar Navigation & Mobile Drawer for Tata Kelola', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useWorkspaceStore.getState().resetDemoData();
    useWorkspaceStore.setState({ sidebarCollapsed: false, mobileMenuOpen: false });
  });

  it('renders Tata Kelola links with active route indicator on desktop and in mobile drawer', async () => {
    const user = userEvent.setup();
    render(
      <MotionConfig reducedMotion="user">
        <MemoryRouter initialEntries={['/governance']}>
          <Sidebar />
          <DelegationsPage />
        </MemoryRouter>
      </MotionConfig>,
    );

    const nav = screen.getByRole('navigation', { name: /Navigasi utama/i });
    expect(within(nav).getByText('Tata Kelola')).toBeInTheDocument();
    const dlgLink = within(nav).getByRole('link', { name: 'Delegasi Kewenangan' });
    const govLink = within(nav).getByRole('link', { name: 'Tata Kelola Aturan' });
    const audLink = within(nav).getByRole('link', { name: 'Audit Trail' });

    expect(dlgLink).toHaveAttribute('href', '/delegasi');
    expect(govLink).toHaveAttribute('href', '/governance');
    expect(govLink).toHaveAttribute('aria-current', 'page');
    expect(audLink).toHaveAttribute('href', '/audit-trail');

    await user.click(govLink);
    expect(govLink).toHaveAttribute('aria-current', 'page');

    // Mobile drawer also renders all 3 Tata Kelola links with active indicator
    act(() => {
      useWorkspaceStore.setState({ mobileMenuOpen: true });
    });
    const mobileDrawer = await screen.findByLabelText('Menu navigasi seluler');
    expect(within(mobileDrawer).getByText('Tata Kelola')).toBeInTheDocument();
    expect(within(mobileDrawer).getByRole('link', { name: 'Delegasi Kewenangan' })).toHaveAttribute(
      'href',
      '/delegasi',
    );
    expect(within(mobileDrawer).getByRole('link', { name: 'Tata Kelola Aturan' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(mobileDrawer).getByRole('link', { name: 'Audit Trail' })).toHaveAttribute(
      'href',
      '/audit-trail',
    );
  });
});
