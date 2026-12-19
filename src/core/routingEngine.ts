import { generateSubmissionNumber } from './formatters';
import type {
  ApprovalRule,
  ApprovalRuleStep,
  ApproverLevel,
  AuditLog,
  CreateSubmissionInput,
  DemoDelegation,
  DemoRuleChangeRequest,
  RoutingValidationResult,
  Submission,
  SubmissionApproval,
  SubmissionStatus,
  Unit,
  User,
} from './types';

/**
 * Konfigurasi aturan jalur persetujuan default.
 * Dirancang terpusat dan mudah disesuaikan untuk kebijakan organisasi nyata.
 */
export const APPROVER_DIRECTORY: Record<
  ApproverLevel,
  { id: string; name: string; label: string; subtitle: string }
> = {
  kepala_unit: {
    id: 'usr-ku-01',
    name: 'Dr. Andi Saputra',
    label: 'Kepala Unit',
    subtitle: 'Tingkat 1',
  },
  manajer: {
    id: 'usr-mgr-01',
    name: 'Nadia Kusuma, M.M.',
    label: 'Manajer',
    subtitle: 'Tingkat 2',
  },
  direktur: {
    id: 'usr-dir-01',
    name: 'Ir. Hendra Wijaya',
    label: 'Direktur',
    subtitle: 'Persetujuan Akhir',
  },
};

function makeStep(order: number, level: ApproverLevel, subtitleOverride?: string): ApprovalRuleStep {
  const dir = APPROVER_DIRECTORY[level];
  return {
    order,
    level,
    label: dir.label,
    subtitle: subtitleOverride ?? dir.subtitle,
    defaultApproverId: dir.id,
    defaultApproverName: dir.name,
  };
}

export const DEFAULT_APPROVAL_RULES: ApprovalRule[] = [
  {
    id: 'rule-tier-1',
    name: 'Jalur 1 Tingkat (Operasional Kecil)',
    description: 'Nominal di bawah Rp1.000.000 cukup disetujui oleh Kepala Unit.',
    minAmount: 0,
    maxAmount: 1_000_000,
    steps: [makeStep(1, 'kepala_unit', 'Persetujuan Akhir')],
    isDemoAssumption: true,
  },
  {
    id: 'rule-tier-2',
    name: 'Jalur 2 Tingkat (Menengah)',
    description:
      'Nominal Rp1.000.000 hingga di bawah Rp5.000.000 memerlukan persetujuan Kepala Unit lalu Manajer.',
    minAmount: 1_000_000,
    maxAmount: 5_000_000,
    steps: [makeStep(1, 'kepala_unit', 'Tingkat 1'), makeStep(2, 'manajer', 'Persetujuan Akhir')],
    isDemoAssumption: true,
  },
  {
    id: 'rule-tier-3',
    name: 'Jalur 3 Tingkat (Strategis / Nilai Tinggi)',
    description:
      'Nominal Rp5.000.000 ke atas memerlukan persetujuan berjenjang Kepala Unit, Manajer, dan Direktur.',
    minAmount: 5_000_000,
    maxAmount: null,
    steps: [
      makeStep(1, 'kepala_unit', 'Tingkat 1'),
      makeStep(2, 'manajer', 'Tingkat 2'),
      makeStep(3, 'direktur', 'Persetujuan Akhir'),
    ],
    isDemoAssumption: true,
  },
];

export const MIN_SUBMISSION_AMOUNT = 1_000;
export const MAX_SUBMISSION_AMOUNT = 1_000_000_000;
export const DESCRIPTION_MIN_LENGTH = 10;
export const DESCRIPTION_MAX_LENGTH = 1_000;

let idSequence = 0;

export function createUniqueId(prefix: string): string {
  idSequence = (idSequence + 1) % 100_000;
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${idSequence}-${rand}`;
}

export function validateAmount(amount: number): string | null {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return 'Nominal pengajuan harus berupa angka yang valid.';
  }
  if (amount <= 0) {
    return 'Nominal pengajuan harus lebih besar dari Rp0.';
  }
  if (amount < MIN_SUBMISSION_AMOUNT) {
    return 'Nominal minimal pengajuan adalah Rp1.000.';
  }
  if (amount > MAX_SUBMISSION_AMOUNT) {
    return 'Nominal melebihi batas maksimum simulasi (Rp1.000.000.000).';
  }
  return null;
}

export function validateSubmissionInput(input: CreateSubmissionInput): RoutingValidationResult {
  const errors: Record<string, string> = {};

  if (!input.title || input.title.trim().length < 4) {
    errors.title = 'Judul pengajuan minimal 4 karakter.';
  } else if (input.title.trim().length > 140) {
    errors.title = 'Judul pengajuan maksimal 140 karakter.';
  }

  if (!input.type) {
    errors.type = 'Pilih jenis pengajuan.';
  }

  const amountErr = validateAmount(input.amount);
  if (amountErr) {
    errors.amount = amountErr;
  }

  if (!input.unitId) {
    errors.unitId = 'Pilih unit atau divisi pengaju.';
  }

  if (!input.description || input.description.trim().length < DESCRIPTION_MIN_LENGTH) {
    errors.description = `Deskripsi kebutuhan minimal ${DESCRIPTION_MIN_LENGTH} karakter agar mudah ditinjau penyetuju.`;
  } else if (input.description.trim().length > DESCRIPTION_MAX_LENGTH) {
    errors.description = `Deskripsi kebutuhan maksimal ${DESCRIPTION_MAX_LENGTH} karakter.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function resolveApprovalRule(
  amount: number,
  rules: ApprovalRule[] = DEFAULT_APPROVAL_RULES,
): ApprovalRule {
  const err = validateAmount(amount);
  if (err) {
    throw new Error(err);
  }

  const matched = rules.find((rule) => {
    const aboveMin = amount >= rule.minAmount;
    const belowMax = rule.maxAmount === null ? true : amount < rule.maxAmount;
    return aboveMin && belowMax;
  });

  if (!matched) {
    throw new Error(`Tidak ditemukan aturan jalur persetujuan untuk nominal Rp${amount}.`);
  }

  return matched;
}

export function generateApprovalRoute(
  amount: number,
  options?: { asDraft?: boolean; rules?: ApprovalRule[]; idPrefix?: string },
): { rule: ApprovalRule; steps: SubmissionApproval[] } {
  const rules = options?.rules ?? DEFAULT_APPROVAL_RULES;
  const asDraft = options?.asDraft ?? false;
  const idPrefix = options?.idPrefix ?? `step-${Date.now()}`;
  const rule = resolveApprovalRule(amount, rules);

  const steps: SubmissionApproval[] = rule.steps.map((step, index) => ({
    id: `${idPrefix}-${step.order}`,
    stepOrder: step.order,
    level: step.level,
    roleLabel: step.label,
    subtitle: step.subtitle,
    approverId: step.defaultApproverId,
    approverName: step.defaultApproverName,
    status: asDraft ? 'Waiting' : index === 0 ? 'Current' : 'Waiting',
  }));

  return { rule, steps };
}

export function createSubmissionRecord(params: {
  input: CreateSubmissionInput;
  applicant: User;
  units: Unit[];
  existingSubmissions: Submission[];
  rules?: ApprovalRule[];
  nowIso?: string;
}): { submission: Submission; auditLog: AuditLog } {
  const { input, applicant, units, existingSubmissions, rules = DEFAULT_APPROVAL_RULES } = params;
  const validation = validateSubmissionInput(input);
  if (!validation.valid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Data pengajuan tidak valid.');
  }

  const unit = units.find((u) => u.id === input.unitId);
  if (!unit) {
    throw new Error('Unit atau divisi tidak ditemukan.');
  }

  const nowIso = params.nowIso ?? new Date().toISOString();
  const id = createUniqueId('sub');
  const submissionNumber = generateSubmissionNumber(
    existingSubmissions.map((s) => s.submissionNumber),
  );
  const saveAsDraft = Boolean(input.saveAsDraft);
  const { rule, steps } = generateApprovalRoute(input.amount, {
    asDraft: saveAsDraft,
    rules,
    idPrefix: id,
  });

  const initialStatus: SubmissionStatus = saveAsDraft ? 'Draft' : 'Pending';

  const submission: Submission = {
    id,
    submissionNumber,
    applicantId: applicant.id,
    applicantName: applicant.name,
    applicantInitials: applicant.avatarInitials,
    title: input.title.trim(),
    type: input.type,
    amount: Math.round(input.amount),
    unitId: unit.id,
    unitName: unit.name,
    description: input.description.trim(),
    status: initialStatus,
    ruleId: rule.id,
    ruleName: rule.name,
    approvalRoute: steps,
    currentStepOrder: saveAsDraft ? null : 1,
    attachments: input.attachments ?? [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const auditLog: AuditLog = {
    id: createUniqueId('log'),
    submissionId: submission.id,
    submissionNumber: submission.submissionNumber,
    submissionTitle: submission.title,
    actorId: applicant.id,
    actorName: applicant.name,
    actorRole: 'Pemohon',
    action: saveAsDraft ? 'CREATED' : 'SUBMITTED',
    oldStatus: null,
    newStatus: initialStatus,
    note: saveAsDraft
      ? 'Pengajuan disimpan sebagai draf.'
      : `Pengajuan dibuat dan diteruskan ke ${steps[0]?.roleLabel ?? 'Penyetuju'} (${rule.name}).`,
    timestamp: nowIso,
  };

  return { submission, auditLog };
}

export function updateDraftRecord(params: {
  submission: Submission;
  input: CreateSubmissionInput;
  actor: User;
  units: Unit[];
  rules?: ApprovalRule[];
  nowIso?: string;
}): { submission: Submission; auditLog: AuditLog } {
  const { submission, input, actor, units, rules = DEFAULT_APPROVAL_RULES } = params;
  if (submission.status !== 'Draft') {
    throw new Error('Hanya pengajuan berstatus Draft yang dapat diedit.');
  }
  if (submission.applicantId !== actor.id) {
    throw new Error('Akses ditolak: hanya pemilik pengajuan yang dapat mengedit draf ini.');
  }

  const validation = validateSubmissionInput(input);
  if (!validation.valid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Data pengajuan tidak valid.');
  }

  const unit = units.find((u) => u.id === input.unitId);
  if (!unit) {
    throw new Error('Unit atau divisi tidak ditemukan.');
  }

  const nextTitle = input.title.trim();
  const nextAmount = Math.round(input.amount);
  const nextDescription = input.description.trim();
  const nextAttachments = input.attachments ?? submission.attachments;
  const nowIso = params.nowIso ?? new Date().toISOString();

  const { rule, steps } = generateApprovalRoute(nextAmount, {
    asDraft: true,
    rules,
    idPrefix: submission.id,
  });

  const changedFields: string[] = [];
  if (submission.title !== nextTitle) changedFields.push('judul');
  if (submission.type !== input.type) changedFields.push('jenis');
  if (submission.amount !== nextAmount) changedFields.push('nominal');
  if (submission.unitId !== unit.id) changedFields.push('unit');
  if (submission.description !== nextDescription) changedFields.push('deskripsi');
  if (submission.attachments.length !== nextAttachments.length) changedFields.push('lampiran');

  const updated: Submission = {
    ...submission,
    title: nextTitle,
    type: input.type,
    amount: nextAmount,
    unitId: unit.id,
    unitName: unit.name,
    description: nextDescription,
    status: 'Draft',
    ruleId: rule.id,
    ruleName: rule.name,
    approvalRoute: steps,
    currentStepOrder: null,
    attachments: nextAttachments,
    updatedAt: nowIso,
  };

  const auditLog: AuditLog = {
    id: createUniqueId('log'),
    submissionId: updated.id,
    submissionNumber: updated.submissionNumber,
    submissionTitle: updated.title,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: 'Pemohon',
    action: 'DRAFT_UPDATED',
    oldStatus: 'Draft',
    newStatus: 'Draft',
    note:
      changedFields.length > 0
        ? `Draf diperbarui (${changedFields.join(', ')}). Belum dikirim ke jalur persetujuan.`
        : 'Draf disimpan ulang tanpa perubahan nilai.',
    timestamp: nowIso,
  };

  return { submission: updated, auditLog };
}

export function submitDraftSubmission(params: {
  submission: Submission;
  actor: User;
  nowIso?: string;
}): { submission: Submission; auditLog: AuditLog } {
  const { submission, actor } = params;
  if (submission.status !== 'Draft') {
    throw new Error('Hanya pengajuan berstatus Draft yang dapat dikirim.');
  }

  const nowIso = params.nowIso ?? new Date().toISOString();
  const updatedRoute: SubmissionApproval[] = submission.approvalRoute.map((step, idx) => ({
    ...step,
    status: idx === 0 ? 'Current' : 'Waiting',
  }));

  const updated: Submission = {
    ...submission,
    status: 'Pending',
    approvalRoute: updatedRoute,
    currentStepOrder: 1,
    updatedAt: nowIso,
  };

  const auditLog: AuditLog = {
    id: createUniqueId('log'),
    submissionId: submission.id,
    submissionNumber: submission.submissionNumber,
    submissionTitle: submission.title,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: 'Pemohon',
    action: 'SUBMITTED',
    oldStatus: 'Draft',
    newStatus: 'Pending',
    note: `Draf dikirim ke jalur persetujuan. Menunggu ${updatedRoute[0]?.roleLabel}.`,
    timestamp: nowIso,
  };

  return { submission: updated, auditLog };
}

export function getCurrentApproverStep(submission: Submission): SubmissionApproval | null {
  if (submission.currentStepOrder === null) return null;
  return (
    submission.approvalRoute.find(
      (s) => s.stepOrder === submission.currentStepOrder && s.status === 'Current',
    ) ?? null
  );
}

export type EffectiveDelegationStatus = 'ACTIVE' | 'SCHEDULED' | 'EXPIRED' | 'REVOKED';

export function getEffectiveDelegationStatus(
  delegation: DemoDelegation,
  nowMs: number = Date.now(),
): EffectiveDelegationStatus {
  if (delegation.status === 'REVOKED') return 'REVOKED';
  if (delegation.status === 'EXPIRED') return 'EXPIRED';
  const fromMs = Date.parse(delegation.validFrom);
  const untilMs = Date.parse(delegation.validUntil);
  if (!Number.isFinite(fromMs) || !Number.isFinite(untilMs)) return 'EXPIRED';
  if (nowMs < fromMs) return 'SCHEDULED';
  if (nowMs >= untilMs) return 'EXPIRED';
  return 'ACTIVE';
}

export function findMatchingActiveDelegation(
  submission: Submission,
  approver: User,
  delegations: DemoDelegation[] = [],
  nowMs: number = Date.now(),
): DemoDelegation | null {
  if (submission.status !== 'Pending' && submission.status !== 'In Review') {
    return null;
  }
  if (approver.role !== 'approver' || !approver.approverLevel) return null;
  if (submission.applicantId === approver.id) return null; // Anti-self-approval
  const currentStep = getCurrentApproverStep(submission);
  if (!currentStep) return null;

  return (
    delegations.find((d) => {
      if (getEffectiveDelegationStatus(d, nowMs) !== 'ACTIVE') return false;
      if (d.delegateId !== approver.id) return false;
      if (d.delegatorId !== currentStep.approverId) return false;
      if (d.approverLevel !== currentStep.level) return false;
      if (d.unitId !== submission.unitId) return false;
      return true;
    }) ?? null
  );
}

export function canApproverActOnSubmission(
  submission: Submission,
  approver: User,
  delegations: DemoDelegation[] = [],
  nowMs: number = Date.now(),
): boolean {
  if (submission.status !== 'Pending' && submission.status !== 'In Review') {
    return false;
  }
  const currentStep = getCurrentApproverStep(submission);
  if (!currentStep) return false;
  if (approver.role !== 'approver' || !approver.approverLevel) return false;
  if (submission.applicantId === approver.id) return false; // Anti-self-approval
  if (currentStep.level === approver.approverLevel) return true;
  return Boolean(findMatchingActiveDelegation(submission, approver, delegations, nowMs));
}

function assertCanProcessDecision(
  submission: Submission,
  approver: User,
  delegations: DemoDelegation[] = [],
  nowMs: number = Date.now(),
): { currentStep: SubmissionApproval; activeDelegation: DemoDelegation | null } {
  if (
    submission.status === 'Approved' ||
    submission.status === 'Rejected' ||
    submission.status === 'Cancelled'
  ) {
    throw new Error(
      `Pengajuan ${submission.submissionNumber} sudah selesai dengan status ${submission.status} dan tidak dapat diproses ulang.`,
    );
  }
  if (submission.status === 'Draft') {
    throw new Error('Pengajuan masih berstatus Draft dan belum dikirim untuk persetujuan.');
  }

  const currentStep = getCurrentApproverStep(submission);
  if (!currentStep) {
    throw new Error('Tidak ada tahap persetujuan aktif pada pengajuan ini.');
  }

  if (currentStep.status !== 'Current') {
    throw new Error('Tahap persetujuan ini sudah diproses sebelumnya (persetujuan ganda ditolak).');
  }

  if (submission.applicantId === approver.id) {
    throw new Error('Anti-self-approval: pemohon tidak diizinkan menyetujui atau menolak pengajuannya sendiri.');
  }

  if (approver.role !== 'approver' || !approver.approverLevel) {
    throw new Error(
      `Akses ditolak: Tahap saat ini adalah giliran ${currentStep.roleLabel}, bukan ${approver.title}.`,
    );
  }

  if (approver.approverLevel === currentStep.level) {
    return { currentStep, activeDelegation: null };
  }

  const matchingDelegation = findMatchingActiveDelegation(submission, approver, delegations, nowMs);
  if (matchingDelegation) {
    return { currentStep, activeDelegation: matchingDelegation };
  }

  throw new Error(
    `Akses ditolak: Tahap saat ini adalah giliran ${currentStep.roleLabel} (${currentStep.approverName}), bukan ${approver.title}.`,
  );
}

export function processStepApproval(params: {
  submission: Submission;
  approver: User;
  note?: string;
  nowIso?: string;
  delegations?: DemoDelegation[];
  nowMs?: number;
}): { submission: Submission; auditLog: AuditLog; isFinalApproval: boolean } {
  const { submission, approver, note = '', delegations = [], nowMs } = params;
  const nowIso = params.nowIso ?? new Date().toISOString();
  const effectiveNowMs = nowMs ?? Date.parse(nowIso);
  const { currentStep, activeDelegation } = assertCanProcessDecision(
    submission,
    approver,
    delegations,
    Number.isFinite(effectiveNowMs) ? effectiveNowMs : Date.now(),
  );
  const trimmedNote = note.trim();
  const delegationTag = activeDelegation
    ? ` [Delegasi dari ${activeDelegation.delegatorName} (${activeDelegation.approverLevel})]`
    : '';
  const actorRoleText = activeDelegation
    ? `${currentStep.roleLabel} (Delegasi dari ${activeDelegation.delegatorName})`
    : currentStep.roleLabel;

  const nextStepOrder = currentStep.stepOrder + 1;
  const hasNextStep = submission.approvalRoute.some((s) => s.stepOrder === nextStepOrder);
  const isFinalApproval = !hasNextStep;

  const updatedRoute: SubmissionApproval[] = submission.approvalRoute.map((step) => {
    if (step.stepOrder === currentStep.stepOrder) {
      return {
        ...step,
        status: 'Approved',
        approverId: approver.id,
        approverName: activeDelegation
          ? `${approver.name} (a.n. ${activeDelegation.delegatorName})`
          : approver.name,
        decidedAt: nowIso,
        note: `${trimmedNote || 'Disetujui sesuai ketentuan.'}${delegationTag}`,
      };
    }
    if (!isFinalApproval && step.stepOrder === nextStepOrder) {
      return {
        ...step,
        status: 'Current',
      };
    }
    return step;
  });

  const oldStatus = submission.status;
  const newStatus: SubmissionStatus = isFinalApproval ? 'Approved' : 'In Review';

  const updatedSubmission: Submission = {
    ...submission,
    status: newStatus,
    approvalRoute: updatedRoute,
    currentStepOrder: isFinalApproval ? null : nextStepOrder,
    updatedAt: nowIso,
  };

  const nextStepLabel = updatedRoute.find((s) => s.stepOrder === nextStepOrder)?.roleLabel;
  const baseAuditNote =
    trimmedNote ||
    (isFinalApproval
      ? `Disetujui penuh pada tahap akhir oleh ${currentStep.roleLabel}.`
      : `Disetujui oleh ${currentStep.roleLabel}. Dilanjutkan ke ${nextStepLabel}.`);

  const auditLog: AuditLog = {
    id: createUniqueId('log'),
    submissionId: submission.id,
    submissionNumber: submission.submissionNumber,
    submissionTitle: submission.title,
    actorId: approver.id,
    actorName: approver.name,
    actorRole: actorRoleText,
    action: isFinalApproval ? 'APPROVED_FINAL' : 'APPROVED_STEP',
    oldStatus,
    newStatus,
    note: `${baseAuditNote}${delegationTag}`,
    timestamp: nowIso,
  };

  return { submission: updatedSubmission, auditLog, isFinalApproval };
}

export function processStepRejection(params: {
  submission: Submission;
  approver: User;
  reason: string;
  nowIso?: string;
  delegations?: DemoDelegation[];
  nowMs?: number;
}): { submission: Submission; auditLog: AuditLog } {
  const { submission, approver, reason, delegations = [], nowMs } = params;
  const trimmedReason = reason.trim();
  if (trimmedReason.length < 5) {
    throw new Error('Alasan penolakan wajib diisi minimal 5 karakter.');
  }

  const nowIso = params.nowIso ?? new Date().toISOString();
  const effectiveNowMs = nowMs ?? Date.parse(nowIso);
  const { currentStep, activeDelegation } = assertCanProcessDecision(
    submission,
    approver,
    delegations,
    Number.isFinite(effectiveNowMs) ? effectiveNowMs : Date.now(),
  );
  const delegationTag = activeDelegation
    ? ` [Delegasi dari ${activeDelegation.delegatorName} (${activeDelegation.approverLevel})]`
    : '';
  const actorRoleText = activeDelegation
    ? `${currentStep.roleLabel} (Delegasi dari ${activeDelegation.delegatorName})`
    : currentStep.roleLabel;

  const updatedRoute: SubmissionApproval[] = submission.approvalRoute.map((step) => {
    if (step.stepOrder === currentStep.stepOrder) {
      return {
        ...step,
        status: 'Rejected',
        approverId: approver.id,
        approverName: activeDelegation
          ? `${approver.name} (a.n. ${activeDelegation.delegatorName})`
          : approver.name,
        decidedAt: nowIso,
        note: `${trimmedReason}${delegationTag}`,
      };
    }
    if (step.stepOrder > currentStep.stepOrder) {
      return {
        ...step,
        status: 'Skipped',
      };
    }
    return step;
  });

  const oldStatus = submission.status;
  const updatedSubmission: Submission = {
    ...submission,
    status: 'Rejected',
    approvalRoute: updatedRoute,
    currentStepOrder: null,
    updatedAt: nowIso,
  };

  const auditLog: AuditLog = {
    id: createUniqueId('log'),
    submissionId: submission.id,
    submissionNumber: submission.submissionNumber,
    submissionTitle: submission.title,
    actorId: approver.id,
    actorName: approver.name,
    actorRole: actorRoleText,
    action: 'REJECTED',
    oldStatus,
    newStatus: 'Rejected',
    note: `${trimmedReason}${delegationTag}`,
    timestamp: nowIso,
  };

  return { submission: updatedSubmission, auditLog };
}

/**
 * Applies an approved rule change request to the live Demo rules array while keeping
 * adjacent tier boundaries contiguous (no accidental gaps or overlaps).
 * Existing submissions keep their own snapshotted approvalRoute untouched.
 */
function formatRuleDescription(minAmount: number, maxAmount: number | null, stepCount: number): string {
  const fmt = (val: number) => `Rp${new Intl.NumberFormat('id-ID').format(val)}`;
  const stepLabel = `${stepCount} tahap persetujuan`;
  if (maxAmount === null) {
    return `Nominal ${fmt(minAmount)} ke atas melalui ${stepLabel}.`;
  }
  if (minAmount === 0) {
    return `Nominal di bawah ${fmt(maxAmount)} melalui ${stepLabel}.`;
  }
  return `Nominal ${fmt(minAmount)} hingga di bawah ${fmt(maxAmount)} melalui ${stepLabel}.`;
}

export function applyApprovedRuleChange(
  rules: ApprovalRule[],
  approvedRequest: DemoRuleChangeRequest,
  nowIso: string = new Date().toISOString(),
): ApprovalRule[] {
  const targetIdx = rules.findIndex((r) => r.id === approvedRequest.ruleId);
  if (targetIdx === -1) return rules;

  const previous = rules[targetIdx];
  const nextMinForTarget = approvedRequest.proposedMinAmount;
  const nextMaxForTarget =
    previous.maxAmount === null ? null : approvedRequest.proposedMaxAmount;

  const nextRules = rules.map((r, idx) => {
    if (idx === targetIdx) {
      return {
        ...r,
        minAmount: nextMinForTarget,
        maxAmount: nextMaxForTarget,
        description: formatRuleDescription(nextMinForTarget, nextMaxForTarget, r.steps.length),
        version: approvedRequest.proposedVersion,
        updatedAt: nowIso,
      };
    }
    // Keep the immediately preceding tier's upper cap aligned when lower bound shifts
    if (
      idx === targetIdx - 1 &&
      r.maxAmount !== null &&
      r.maxAmount === previous.minAmount &&
      nextMinForTarget !== previous.minAmount &&
      nextMinForTarget > r.minAmount
    ) {
      return {
        ...r,
        maxAmount: nextMinForTarget,
        description: formatRuleDescription(r.minAmount, nextMinForTarget, r.steps.length),
        version: (r.version ?? 1) + 1,
        updatedAt: nowIso,
      };
    }
    // Keep the immediately following tier boundary aligned when expanding OR shrinking a finite upper cap
    if (
      idx === targetIdx + 1 &&
      previous.maxAmount !== null &&
      r.minAmount === previous.maxAmount &&
      nextMaxForTarget !== null &&
      nextMaxForTarget !== r.minAmount &&
      (r.maxAmount === null || nextMaxForTarget < r.maxAmount)
    ) {
      return {
        ...r,
        minAmount: nextMaxForTarget,
        description: formatRuleDescription(nextMaxForTarget, r.maxAmount, r.steps.length),
        version: (r.version ?? 1) + 1,
        updatedAt: nowIso,
      };
    }
    return r;
  });

  return nextRules;
}

export function cancelSubmissionRecord(params: {
  submission: Submission;
  actor: User;
  reason?: string;
  nowIso?: string;
}): { submission: Submission; auditLog: AuditLog } {
  const { submission, actor, reason = 'Dibatalkan oleh pemohon.' } = params;
  if (submission.status !== 'Draft' && submission.status !== 'Pending') {
    throw new Error('Hanya pengajuan berstatus Draft atau Pending yang dapat dibatalkan.');
  }

  const nowIso = params.nowIso ?? new Date().toISOString();
  const oldStatus = submission.status;

  const updatedRoute: SubmissionApproval[] = submission.approvalRoute.map((step) => ({
    ...step,
    status: step.status === 'Approved' ? 'Approved' : 'Skipped',
  }));

  const updatedSubmission: Submission = {
    ...submission,
    status: 'Cancelled',
    approvalRoute: updatedRoute,
    currentStepOrder: null,
    updatedAt: nowIso,
  };

  const auditLog: AuditLog = {
    id: createUniqueId('log'),
    submissionId: submission.id,
    submissionNumber: submission.submissionNumber,
    submissionTitle: submission.title,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: 'Pemohon',
    action: 'CANCELLED',
    oldStatus,
    newStatus: 'Cancelled',
    note: reason.trim() || 'Dibatalkan oleh pemohon.',
    timestamp: nowIso,
  };

  return { submission: updatedSubmission, auditLog };
}

export interface DashboardMetrics {
  total: number;
  inProgress: number;
  approved: number;
  rejected: number;
  draft: number;
  cancelled: number;
  approvalRate: number;
  totalApprovedAmount: number;
}

export function computeDashboardStats(submissions: Submission[]): DashboardMetrics {
  const total = submissions.length;
  const inProgress = submissions.filter(
    (s) => s.status === 'Pending' || s.status === 'In Review',
  ).length;
  const approvedList = submissions.filter((s) => s.status === 'Approved');
  const approved = approvedList.length;
  const rejected = submissions.filter((s) => s.status === 'Rejected').length;
  const draft = submissions.filter((s) => s.status === 'Draft').length;
  const cancelled = submissions.filter((s) => s.status === 'Cancelled').length;
  const decided = approved + rejected;
  const approvalRate = decided > 0 ? Math.round((approved / decided) * 100) : 0;
  const totalApprovedAmount = approvedList.reduce((acc, s) => acc + s.amount, 0);

  return {
    total,
    inProgress,
    approved,
    rejected,
    draft,
    cancelled,
    approvalRate,
    totalApprovedAmount,
  };
}
