import { beforeEach, describe, expect, it } from 'vitest';
import { localStoragePersistence, STORAGE_KEY } from '../core/persistence';
import {
  cancelSubmissionRecord,
  computeDashboardStats,
  createSubmissionRecord,
  createUniqueId,
  processStepApproval,
  processStepRejection,
  submitDraftSubmission,
} from '../core/routingEngine';
import { DEMO_PERSONAS, UNITS } from '../core/seedData';

const applicant = DEMO_PERSONAS.find((u) => u.role === 'applicant')!;
const kepalaUnit = DEMO_PERSONAS.find((u) => u.approverLevel === 'kepala_unit')!;
const manajer = DEMO_PERSONAS.find((u) => u.approverLevel === 'manajer')!;
const direktur = DEMO_PERSONAS.find((u) => u.approverLevel === 'direktur')!;

describe('Approval Workflow & Audit Logging — Section 17.2 Workflow Tests', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('executes complete 3-tier sequential approval workflow with full audit logs', () => {
    const { submission: created, auditLog: logCreate } = createSubmissionRecord({
      input: {
        title: 'Pengadaan Server Uji Coba',
        type: 'Pengadaan Perangkat',
        amount: 7_500_000,
        unitId: UNITS[0].id,
        description: 'Pengadaan server lokal untuk pengujian otomatis sistem persetujuan.',
      },
      applicant,
      units: UNITS,
      existingSubmissions: [],
    });

    expect(created.status).toBe('Pending');
    expect(created.currentStepOrder).toBe(1);
    expect(created.approvalRoute).toHaveLength(3);
    expect(logCreate.action).toBe('SUBMITTED');
    expect(logCreate.newStatus).toBe('Pending');

    // Prevent step skipping (Manajer cannot approve step 1)
    expect(() =>
      processStepApproval({ submission: created, approver: manajer, note: 'Coba lompat' }),
    ).toThrow(/Akses ditolak/);

    // Step 1: Kepala Unit approves
    const step1 = processStepApproval({
      submission: created,
      approver: kepalaUnit,
      note: 'Sesuai kebutuhan teknis.',
    });
    expect(step1.isFinalApproval).toBe(false);
    expect(step1.submission.status).toBe('In Review');
    expect(step1.submission.currentStepOrder).toBe(2);
    expect(step1.submission.approvalRoute[0].status).toBe('Approved');
    expect(step1.submission.approvalRoute[1].status).toBe('Current');
    expect(step1.auditLog.oldStatus).toBe('Pending');
    expect(step1.auditLog.newStatus).toBe('In Review');

    // Prevent duplicate approval by Kepala Unit
    expect(() =>
      processStepApproval({ submission: step1.submission, approver: kepalaUnit }),
    ).toThrow(/Akses ditolak/);

    // Step 2: Manajer approves
    const step2 = processStepApproval({
      submission: step1.submission,
      approver: manajer,
      note: 'Anggaran tersedia.',
    });
    expect(step2.isFinalApproval).toBe(false);
    expect(step2.submission.status).toBe('In Review');
    expect(step2.submission.currentStepOrder).toBe(3);
    expect(step2.submission.approvalRoute[2].status).toBe('Current');

    // Step 3: Direktur approves (final)
    const step3 = processStepApproval({
      submission: step2.submission,
      approver: direktur,
      note: 'Disetujui penuh.',
    });
    expect(step3.isFinalApproval).toBe(true);
    expect(step3.submission.status).toBe('Approved');
    expect(step3.submission.currentStepOrder).toBeNull();
    expect(step3.auditLog.action).toBe('APPROVED_FINAL');

    // Prevent processing completed submission
    expect(() =>
      processStepApproval({ submission: step3.submission, approver: direktur }),
    ).toThrow(/sudah selesai/);
  });

  it('stops workflow on step 1 rejection and enforces mandatory reason', () => {
    const { submission } = createSubmissionRecord({
      input: {
        title: 'Pengadaan Alat Presentasi',
        type: 'Pengadaan Barang',
        amount: 3_000_000,
        unitId: UNITS[1].id,
        description: 'Pembelian alat presentasi tambahan untuk ruang diskusi tim.',
      },
      applicant,
      units: UNITS,
      existingSubmissions: [],
    });

    // Reject without valid reason fails
    expect(() =>
      processStepRejection({ submission, approver: kepalaUnit, reason: 'No' }),
    ).toThrow(/wajib diisi/);

    // Reject with proper reason succeeds and skips remaining steps
    const rejected = processStepRejection({
      submission,
      approver: kepalaUnit,
      reason: 'Spesifikasi perangkat belum melampirkan pembanding vendor.',
    });

    expect(rejected.submission.status).toBe('Rejected');
    expect(rejected.submission.currentStepOrder).toBeNull();
    expect(rejected.submission.approvalRoute[0].status).toBe('Rejected');
    expect(rejected.submission.approvalRoute[1].status).toBe('Skipped');
    expect(rejected.auditLog.action).toBe('REJECTED');
    expect(rejected.auditLog.note).toContain('pembanding vendor');

    // Subsequent approver cannot process after rejection
    expect(() =>
      processStepApproval({ submission: rejected.submission, approver: manajer }),
    ).toThrow(/sudah selesai/);
  });

  it('stops workflow on step 2 rejection and skips step 3', () => {
    const { submission } = createSubmissionRecord({
      input: {
        title: 'Pengadaan Lisensi Enterprise',
        type: 'Lisensi & Layanan',
        amount: 8_000_000,
        unitId: UNITS[0].id,
        description: 'Langganan perangkat lunak analitik untuk seluruh tim riset.',
      },
      applicant,
      units: UNITS,
      existingSubmissions: [],
    });

    const step1 = processStepApproval({ submission, approver: kepalaUnit, note: 'Lanjut' });
    const step2Reject = processStepRejection({
      submission: step1.submission,
      approver: manajer,
      reason: 'Anggaran lisensi sudah terpenuhi di pos lain.',
    });

    expect(step2Reject.submission.status).toBe('Rejected');
    expect(step2Reject.submission.approvalRoute[0].status).toBe('Approved');
    expect(step2Reject.submission.approvalRoute[1].status).toBe('Rejected');
    expect(step2Reject.submission.approvalRoute[2].status).toBe('Skipped');
  });

  it('supports Draft -> Submit and Cancel transitions cleanly', () => {
    const { submission: draft } = createSubmissionRecord({
      input: {
        title: 'Draf Kegiatan Seminar',
        type: 'Kegiatan & Acara',
        amount: 1_500_000,
        unitId: UNITS[3].id,
        description: 'Rencana awal seminar internal peningkatan produktivitas.',
        saveAsDraft: true,
      },
      applicant,
      units: UNITS,
      existingSubmissions: [],
    });
    expect(draft.status).toBe('Draft');
    expect(draft.currentStepOrder).toBeNull();

    const submitted = submitDraftSubmission({ submission: draft, actor: applicant });
    expect(submitted.submission.status).toBe('Pending');
    expect(submitted.submission.currentStepOrder).toBe(1);

    const cancelled = cancelSubmissionRecord({
      submission: submitted.submission,
      actor: applicant,
      reason: 'Jadwal kegiatan diundur ke bulan depan.',
    });
    expect(cancelled.submission.status).toBe('Cancelled');
    expect(cancelled.submission.currentStepOrder).toBeNull();
  });

  it('persists workspace state in LocalStorage, reloads accurately, and computes live stats', () => {
    const initial = localStoragePersistence.load();
    const stats = computeDashboardStats(initial.submissions);
    expect(stats.total).toBe(12);
    expect(stats.inProgress).toBe(3);
    expect(stats.approved).toBe(8);
    expect(stats.rejected).toBe(1);

    const { submission, auditLog } = createSubmissionRecord({
      input: {
        title: 'Uji Persistensi Data',
        type: 'Operasional & ATK',
        amount: 500_000,
        unitId: UNITS[0].id,
        description: 'Memastikan data tetap terjaga setelah reload halaman.',
      },
      applicant,
      units: UNITS,
      existingSubmissions: initial.submissions,
    });

    localStoragePersistence.save({
      ...initial,
      submissions: [submission, ...initial.submissions],
      auditLogs: [auditLog, ...initial.auditLogs],
    });

    const reloaded = localStoragePersistence.load();
    expect(reloaded.submissions).toHaveLength(13);
    expect(reloaded.submissions[0].title).toBe('Uji Persistensi Data');

    const resetState = localStoragePersistence.reset();
    expect(resetState.submissions).toHaveLength(12);
  });

  it('provides complete audit logs for every seed submission and handles malformed/duplicate persistence data safely', () => {
    const seed = localStoragePersistence.load();
    for (const sub of seed.submissions) {
      const subLogs = seed.auditLogs.filter((l) => l.submissionId === sub.id);
      expect(subLogs.length).toBeGreaterThanOrEqual(1);
    }

    // Generate 25 rapid unique IDs without collision
    const ids = new Set(Array.from({ length: 25 }, () => createUniqueId('sub')));
    expect(ids.size).toBe(25);

    // Corrupted schema falls back cleanly to valid seed state
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, broken: true }));
    const recovered = localStoragePersistence.load();
    expect(recovered.submissions).toHaveLength(12);
    expect(recovered.schemaVersion).toBe(3);
  });
});
