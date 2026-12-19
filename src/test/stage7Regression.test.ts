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
