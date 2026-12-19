import { beforeEach, describe, expect, it } from 'vitest';
import { localStoragePersistence, SCHEMA_VERSION, STORAGE_KEY } from '../core/persistence';
import { applyApprovedRuleChange, DEFAULT_APPROVAL_RULES } from '../core/routingEngine';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

describe('Tahap 7 — Full Regression & Demo Security Guards', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useWorkspaceStore.getState().resetDemoData();
  });

  it('blocks Auditor (jury) at store layer from all mutating actions', () => {
    useWorkspaceStore.getState().setActivePersona('usr-app-01');
    const draft = useWorkspaceStore.getState().createSubmission({
      title: 'Draf Khusus Uji Auditor',
      type: 'Operasional & ATK',
      amount: 500_000,
      unitId: 'unit-ti',
      description: 'Pengajuan untuk memverifikasi proteksi read-only Auditor di store.',
      saveAsDraft: true,
    });

    useWorkspaceStore.getState().setActivePersona('usr-jury-01');
    const s = useWorkspaceStore.getState();

    expect(() =>
      s.createSubmission({
        title: 'Bypass Auditor',
        type: 'Operasional & ATK',
        amount: 200_000,
        unitId: 'unit-ti',
        description: 'Tidak boleh berhasil dibuat oleh Auditor.',
      }),
    ).toThrow(/read-only/i);

    expect(() =>
      s.updateDraft(draft.id, {
        title: 'Edit oleh Auditor',
        type: 'Operasional & ATK',
        amount: 500_000,
        unitId: 'unit-ti',
        description: 'Auditor tidak boleh mengedit draf.',
      }),
    ).toThrow(/Akses ditolak/i);

    expect(() => s.submitDraft(draft.id)).toThrow(/pemilik/i);
    expect(() => s.cancelSubmission(draft.id, 'Coba batal')).toThrow(/Akses ditolak/i);
    expect(() => s.approveSubmission('sub-011', 'Bypass')).toThrow();
    expect(() => s.rejectSubmission('sub-011', 'Alasan bypass cukup panjang')).toThrow();

    expect(() =>
      s.createDemoDelegation({
        delegateId: 'usr-mgr-01',
        approverLevel: 'kepala_unit',
        unitId: 'unit-ti',
        validFrom: '2027-01-01T00:00:00.000Z',
        validUntil: '2027-01-05T00:00:00.000Z',
        reason: 'Auditor tidak boleh mendelegasikan.',
      }),
    ).toThrow(/Approver/i);

    expect(() => s.revokeDemoDelegation('dlg-seed-001', 'Auditor coba cabut')).toThrow();

    expect(() =>
      s.createDemoRuleChangeRequest({
        ruleId: 'rule-tier-2',
        proposedMinAmount: 1_000_000,
        proposedMaxAmount: 7_000_000,
        summary: 'Bypass aturan oleh Auditor',
        reason: 'Seharusnya ditolak langsung di lapisan store.',
      }),
    ).toThrow(/Maker/i);

    expect(() => s.decideDemoRuleChangeRequest('rcr-seed-001', 'APPROVED', 'Bypass')).toThrow(
      /Checker/i,
    );
  });

  it('prevents non-owners from editing, submitting, or cancelling another user Draft and blocks Applicant from approvals', () => {
    useWorkspaceStore.getState().setActivePersona('usr-app-01');
    const draft = useWorkspaceStore.getState().createSubmission({
      title: 'Draf Pemilik Sah',
      type: 'Operasional & ATK',
      amount: 750_000,
      unitId: 'unit-ti',
      description: 'Hanya pemilik draf yang boleh mengubah atau mengirim draf ini.',
      saveAsDraft: true,
    });

    // Applicant cannot approve/reject/delegate/propose rule
    expect(() => useWorkspaceStore.getState().approveSubmission('sub-011', 'OK')).toThrow();
    expect(() =>
      useWorkspaceStore.getState().rejectSubmission('sub-011', 'Alasan tidak berwenang'),
    ).toThrow();
    expect(() =>
      useWorkspaceStore.getState().createDemoDelegation({
        delegateId: 'usr-mgr-01',
        approverLevel: 'kepala_unit',
        unitId: 'unit-ti',
        validFrom: '2027-01-01T00:00:00.000Z',
        validUntil: '2027-01-05T00:00:00.000Z',
        reason: 'Applicant tidak boleh delegasi.',
      }),
    ).toThrow(/Approver/i);

    // Another persona (Kepala Unit) cannot edit, submit, or cancel Ilham's Draft
    useWorkspaceStore.getState().setActivePersona('usr-ku-01');
    expect(() =>
      useWorkspaceStore.getState().updateDraft(draft.id, {
        title: 'Edit Non Pemilik',
        type: 'Operasional & ATK',
        amount: 750_000,
        unitId: 'unit-ti',
        description: 'Tidak boleh berhasil diubah oleh orang lain.',
      }),
    ).toThrow(/pemilik draf/i);
    expect(() => useWorkspaceStore.getState().submitDraft(draft.id)).toThrow(/pemilik/i);
    expect(() => useWorkspaceStore.getState().cancelSubmission(draft.id, 'Tidak sah')).toThrow(
      /pemilik/i,
    );
  });

  it('prevents self-delegation and overlapping delegation windows', () => {
    useWorkspaceStore.getState().setActivePersona('usr-ku-01');
    expect(() =>
      useWorkspaceStore.getState().createDemoDelegation({
        delegateId: 'usr-ku-01',
        approverLevel: 'kepala_unit',
        unitId: 'unit-ti',
        validFrom: '2027-03-01T00:00:00.000Z',
        validUntil: '2027-03-05T00:00:00.000Z',
        reason: 'Delegasi ke diri sendiri harus ditolak.',
      }),
    ).toThrow(/berbeda/i);

    // Overlaps seeded dlg-seed-001 (2026-12-10 .. 2026-12-24 on unit-ti)
    expect(() =>
      useWorkspaceStore.getState().createDemoDelegation({
        delegateId: 'usr-mgr-01',
        approverLevel: 'kepala_unit',
        unitId: 'unit-ti',
        validFrom: '2026-12-15T00:00:00.000Z',
        validUntil: '2026-12-28T00:00:00.000Z',
        reason: 'Uji tolak tumpang tindih delegasi aktif.',
      }),
    ).toThrow(/tumpang tindih/i);
  });

  it('keeps rule tiers strictly contiguous when shrinking or shifting bounds and rejects overlapping proposals', () => {
    // Reject proposal on rule-tier-1 that swallows rule-tier-2 (max >= 5_000_000)
    useWorkspaceStore.getState().setActivePersona('usr-mgr-01');
    expect(() =>
      useWorkspaceStore.getState().createDemoRuleChangeRequest({
        ruleId: 'rule-tier-1',
        proposedMinAmount: 0,
        proposedMaxAmount: 5_000_000,
        summary: 'Tumpang tindih dengan tier 2',
        reason: 'Pengujian validasi batas antar tier aturan.',
      }),
    ).toThrow(/jenjang aturan berikutnya/i);

    // Reject proposal on rule-tier-2 that overlaps backwards into rule-tier-1 (min <= 0)
    expect(() =>
      useWorkspaceStore.getState().createDemoRuleChangeRequest({
        ruleId: 'rule-tier-2',
        proposedMinAmount: 0,
        proposedMaxAmount: 4_000_000,
        summary: 'Tumpang tindih dengan tier 1',
        reason: 'Pengujian validasi batas bawah antar tier aturan.',
      }),
    ).toThrow(/jenjang aturan sebelumnya/i);

    // Shrinking rule-tier-2 (1M–5M -> 1M–3M) must pull rule-tier-3 down to 3M (no dead gap!)
    const shrunk = applyApprovedRuleChange(DEFAULT_APPROVAL_RULES, {
      id: 'rcr-shrink',
      ruleId: 'rule-tier-2',
      ruleName: 'Jalur 2 Tingkat (Menengah)',
      currentVersion: 1,
      proposedVersion: 2,
      proposedMinAmount: 1_000_000,
      proposedMaxAmount: 3_000_000,
      summary: 'Turunkan batas ke Rp3 juta.',
      reason: 'Pengujian penyempitan batas agar tidak ada celah.',
      makerId: 'usr-mgr-01',
      makerName: 'Nadia Kusuma, M.M.',
      makerRole: 'Manajer',
      status: 'APPROVED',
      createdAt: new Date().toISOString(),
    });
    expect(shrunk.find((r) => r.id === 'rule-tier-2')?.maxAmount).toBe(3_000_000);
    expect(shrunk.find((r) => r.id === 'rule-tier-3')?.minAmount).toBe(3_000_000);
    expect(shrunk.find((r) => r.id === 'rule-tier-3')?.description).toContain('Rp3.000.000');

    // Shifting rule-tier-2 lower bound (1M -> 1.5M) must align rule-tier-1 upper cap to 1.5M
    const shifted = applyApprovedRuleChange(DEFAULT_APPROVAL_RULES, {
      id: 'rcr-shift-min',
      ruleId: 'rule-tier-2',
      ruleName: 'Jalur 2 Tingkat (Menengah)',
      currentVersion: 1,
      proposedVersion: 2,
      proposedMinAmount: 1_500_000,
      proposedMaxAmount: 5_000_000,
      summary: 'Geser batas bawah ke Rp1,5 juta.',
      reason: 'Pengujian penyelarasan batas tier sebelumnya.',
      makerId: 'usr-mgr-01',
      makerName: 'Nadia Kusuma, M.M.',
      makerRole: 'Manajer',
      status: 'APPROVED',
      createdAt: new Date().toISOString(),
    });
    expect(shifted.find((r) => r.id === 'rule-tier-1')?.maxAmount).toBe(1_500_000);
    expect(shifted.find((r) => r.id === 'rule-tier-2')?.minAmount).toBe(1_500_000);
    expect(shifted.find((r) => r.id === 'rule-tier-1')?.version).toBe(2);
    expect(shifted.find((r) => r.id === 'rule-tier-3')?.version).toBeUndefined(); // untouched tier stays unbumped
  });

  it('Tahap 10.2 — keeps adjacent rule versions synchronized, prevents duplicate version numbers, preserves snapshots, and routes new submissions accurately', () => {
    // Capture old submission snapshot (sub-012 = Rp7.500.000, 3 tiers)
    const oldSubBefore = useWorkspaceStore
      .getState()
      .submissions.find((s) => s.id === 'sub-012')!;
    const oldRouteSnapshot = oldSubBefore.approvalRoute.map((st) => ({ ...st }));

    // Test 1 & Test 2: Maker proposes tier-2 1M–7M, Checker approves -> tier-2 v2 AND tier-3 v2; tier-1 stays untouched (v1/undefined)
    useWorkspaceStore.getState().setActivePersona('usr-mgr-01');
    const propTier2 = useWorkspaceStore.getState().createDemoRuleChangeRequest({
      ruleId: 'rule-tier-2',
      proposedMinAmount: 1_000_000,
      proposedMaxAmount: 7_000_000,
      summary: 'Naikkan batas tier 2 ke Rp7 juta.',
      reason: 'Pengujian sinkronisasi versi tier 2 dan tier 3.',
    });
    expect(propTier2.proposedVersion).toBe(2);

    // Rejected proposal on tier-2 must not break next version calculation (Test 7)
    const propRejected = useWorkspaceStore.getState().createDemoRuleChangeRequest({
      ruleId: 'rule-tier-2',
      proposedMinAmount: 1_000_000,
      proposedMaxAmount: 8_000_000,
      summary: 'Usulan tier 2 yang ditolak.',
      reason: 'Memastikan riwayat proposal ditolak tidak mengacaukan versi.',
    });

    useWorkspaceStore.getState().setActivePersona('usr-dir-01');
    useWorkspaceStore
      .getState()
      .decideDemoRuleChangeRequest(propRejected.id, 'REJECTED', 'Nominal terlalu tinggi.');
    useWorkspaceStore
      .getState()
      .decideDemoRuleChangeRequest(propTier2.id, 'APPROVED', 'Disetujui ke Rp7 juta.');

    const rulesAfterApprove = useWorkspaceStore.getState().rules;
    const t1 = rulesAfterApprove.find((r) => r.id === 'rule-tier-1')!;
    const t2 = rulesAfterApprove.find((r) => r.id === 'rule-tier-2')!;
    const t3 = rulesAfterApprove.find((r) => r.id === 'rule-tier-3')!;

    expect(t1.version).toBeUndefined(); // untouched
    expect(t2.maxAmount).toBe(7_000_000);
    expect(t2.version).toBe(2);
    expect(t3.minAmount).toBe(7_000_000);
    expect(t3.version).toBe(2);
    expect(t3.updatedAt).toBeDefined();

    // Test 3: New proposal for auto-aligned Tier 3 MUST propose v3, NOT duplicate v2
    useWorkspaceStore.getState().setActivePersona('usr-mgr-01');
    const propTier3 = useWorkspaceStore.getState().createDemoRuleChangeRequest({
      ruleId: 'rule-tier-3',
      proposedMinAmount: 8_000_000,
      proposedMaxAmount: 50_000_000,
      summary: 'Geser batas bawah tier 3 ke Rp8 juta.',
      reason: 'Memastikan tidak ada duplikasi nomor versi pada tier 3.',
    });
    expect(propTier3.currentVersion).toBe(2);
    expect(propTier3.proposedVersion).toBe(3);

    // Test 4: Reverse direction — approving Tier 3 (min 8M) shifts Tier 2 upper cap to 8M and bumps Tier 2 to v3; Tier 1 stays untouched
    useWorkspaceStore.getState().setActivePersona('usr-dir-01');
    useWorkspaceStore
      .getState()
      .decideDemoRuleChangeRequest(propTier3.id, 'APPROVED', 'Disetujui geser ke Rp8 juta.');

    const rulesAfterReverse = useWorkspaceStore.getState().rules;
    expect(rulesAfterReverse.find((r) => r.id === 'rule-tier-1')?.version).toBeUndefined();
    expect(rulesAfterReverse.find((r) => r.id === 'rule-tier-2')?.maxAmount).toBe(8_000_000);
    expect(rulesAfterReverse.find((r) => r.id === 'rule-tier-2')?.version).toBe(3);
    expect(rulesAfterReverse.find((r) => r.id === 'rule-tier-3')?.minAmount).toBe(8_000_000);
    expect(rulesAfterReverse.find((r) => r.id === 'rule-tier-3')?.version).toBe(3);

    // Test 5: Old submission snapshot remains untouched
    const oldSubAfter = useWorkspaceStore
      .getState()
      .submissions.find((s) => s.id === 'sub-012')!;
    expect(oldSubAfter.ruleId).toBe(oldSubBefore.ruleId);
    expect(oldSubAfter.ruleName).toBe(oldSubBefore.ruleName);
    expect(oldSubAfter.approvalRoute).toEqual(oldRouteSnapshot);

    // Test 6: New submission routing with zero gap/overlap (using 7M/8M boundary cleanly)
    useWorkspaceStore.getState().setActivePersona('usr-app-01');
    const sub6m = useWorkspaceStore.getState().createSubmission({
      title: 'Uji Routing 6 Juta',
      type: 'Pengadaan Barang',
      amount: 6_000_000,
      unitId: 'unit-ops',
      description: 'Pengajuan baru di bawah batas baru tier 2.',
      saveAsDraft: false,
    });
    const sub8m = useWorkspaceStore.getState().createSubmission({
      title: 'Uji Routing 8 Juta',
      type: 'Pengadaan Barang',
      amount: 8_000_000,
      unitId: 'unit-ops',
      description: 'Pengajuan baru tepat di batas bawah baru tier 3.',
      saveAsDraft: false,
    });
    expect(sub6m.approvalRoute).toHaveLength(2);
    expect(sub8m.approvalRoute).toHaveLength(3);

    // Test 7: Historical proposals preserved untouched
    const allReqs = useWorkspaceStore.getState().ruleChangeRequests;
    expect(allReqs.find((r) => r.id === propRejected.id)?.status).toBe('REJECTED');
    expect(allReqs.find((r) => r.id === propTier2.id)?.status).toBe('APPROVED');
    expect(allReqs.find((r) => r.id === propTier3.id)?.status).toBe('APPROVED');
  });

  it('safely sanitizes tampered LocalStorage fields without crashing and resets all slices cleanly', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        schemaVersion: SCHEMA_VERSION,
        submissions: [],
        auditLogs: [],
        notifications: [],
        activePersonaId: 'usr-hax-invalid',
        rules: 'corrupted-not-an-array',
        delegations: { bad: true },
        ruleChangeRequests: [null, { broken: true }],
      }),
    );

    const recovered = localStoragePersistence.load();
    expect(recovered.activePersonaId).toBe('usr-app-01');
    expect(recovered.rules).toBeUndefined();
    expect(recovered.delegations).toBeUndefined();
    expect(recovered.ruleChangeRequests).toBeUndefined();

    useWorkspaceStore.getState().resetDemoData();
    const afterReset = useWorkspaceStore.getState();
    expect(afterReset.submissions).toHaveLength(12);
    expect(afterReset.delegations).toHaveLength(2);
    expect(afterReset.ruleChangeRequests).toHaveLength(2);
    expect(afterReset.rules.find((r) => r.id === 'rule-tier-2')?.maxAmount).toBe(5_000_000);
  });
});
