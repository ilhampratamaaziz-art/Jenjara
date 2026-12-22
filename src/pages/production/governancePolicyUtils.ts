import type { RoleAssignmentRecord } from '../../core/auth/auth.types';
import type { Json } from '../../types/database.types';
import type {
  ApprovalRuleRecord,
  ApprovalRuleStepRecord,
} from '../../services/rule-governance.service';
import { ServiceError } from '../../services/serviceUtils';

export type GovernanceApproverLevel =
  | 'kepala_unit'
  | 'manajer'
  | 'direktur'
  | 'executive_authority';

export const GOVERNANCE_APPROVER_LEVELS: Array<{
  value: GovernanceApproverLevel;
  label: string;
}> = [
  { value: 'kepala_unit', label: 'Kepala Unit' },
  { value: 'manajer', label: 'Manajer' },
  { value: 'direktur', label: 'Direktur' },
  { value: 'executive_authority', label: 'Executive Authority' },
];

const VALID_APPROVER_LEVELS = new Set<string>(
  GOVERNANCE_APPROVER_LEVELS.map((l) => l.value),
);

const RULE_CODE_REGEX = /^[A-Z0-9_-]{3,40}$/;
const DECIMAL_REGEX = /^[0-9]+(\.[0-9]{1,2})?$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface GovernanceCapabilities {
  isPolicyAdmin: boolean;
  isMaker: boolean;
  isChecker: boolean;
  isAuditor: boolean;
  canViewGovernance: boolean;
}

export interface ProposedRuleStepPayload {
  step_order: number;
  approver_level: GovernanceApproverLevel;
  role_label: string;
  subtitle: string;
  default_approver_id: string | null;
}

export interface ProposedRulePayload {
  name: string;
  description: string;
  min_amount: number;
  max_amount: number | null;
  steps: ProposedRuleStepPayload[];
}

export interface MakerStepDraft {
  approverLevel: GovernanceApproverLevel;
  roleLabel: string;
  subtitle: string;
  defaultApproverId: string;
}

export interface MakerProposalDraft {
  targetRuleCode: string;
  proposedVersion: number;
  name: string;
  description: string;
  minAmountInput: string;
  maxAmountInput: string;
  noMaxAmount: boolean;
  effectiveFromLocal: string;
  changeReason: string;
  steps: MakerStepDraft[];
}

export interface MakerValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  payload?: ProposedRulePayload;
  effectiveFromIso?: string;
}

export function getGovernanceCapabilities(
  roleAssignments: RoleAssignmentRecord[],
): GovernanceCapabilities {
  const active = roleAssignments.filter((r) => r.isActive && !r.revokedAt);
  const isPolicyAdmin = active.some((r) => r.role === 'business_policy_admin');
  const isMaker = active.some(
    (r) => r.role === 'business_policy_admin' && r.policyCapability === 'MAKER',
  );
  const isChecker = active.some(
    (r) => r.role === 'business_policy_admin' && r.policyCapability === 'CHECKER',
  );
  const isAuditor = active.some((r) => r.role === 'compliance_auditor');

  return {
    isPolicyAdmin,
    isMaker,
    isChecker,
    isAuditor,
    canViewGovernance: isPolicyAdmin || isAuditor,
  };
}

export function formatApproverLevelLabel(level: string): string {
  const found = GOVERNANCE_APPROVER_LEVELS.find((l) => l.value === level);
  return found ? found.label : level.replace(/_/g, ' ');
}

export function toFutureDateTimeLocalInput(hoursAhead = 24): string {
  const target = new Date(Date.now() + hoursAhead * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}T${pad(target.getHours())}:${pad(target.getMinutes())}`;
}

export function createDraftFromRule(
  rule: ApprovalRuleRecord & { steps: ApprovalRuleStepRecord[] },
): MakerProposalDraft {
  const sortedSteps = [...rule.steps].sort((a, b) => a.stepOrder - b.stepOrder);
  return {
    targetRuleCode: rule.ruleCode,
    proposedVersion: rule.version + 1,
    name: rule.name,
    description: rule.description,
    minAmountInput: String(rule.minAmount),
    maxAmountInput: rule.maxAmount === null ? '' : String(rule.maxAmount),
    noMaxAmount: rule.maxAmount === null,
    effectiveFromLocal: toFutureDateTimeLocalInput(24),
    changeReason: '',
    steps:
      sortedSteps.length > 0
        ? sortedSteps.map((s) => ({
            approverLevel: VALID_APPROVER_LEVELS.has(s.approverLevel)
              ? (s.approverLevel as GovernanceApproverLevel)
              : 'kepala_unit',
            roleLabel: s.roleLabel,
            subtitle: s.subtitle,
            defaultApproverId: s.defaultApproverId ?? '',
          }))
        : [
            {
              approverLevel: 'kepala_unit',
              roleLabel: 'Kepala Unit',
              subtitle: 'Tinjauan tahap awal',
              defaultApproverId: '',
            },
          ],
  };
}

/**
 * Validates Maker proposal strictly against `public.jenjara_create_rule_change_request`.
 */
export function validateMakerProposal(draft: MakerProposalDraft): MakerValidationResult {
  const errors: Record<string, string> = {};
  const ruleCode = draft.targetRuleCode.trim();
  const name = draft.name.trim();
  const description = draft.description.trim();
  const changeReason = draft.changeReason.trim();
  const minRaw = draft.minAmountInput.trim();
  const maxRaw = draft.maxAmountInput.trim();

  if (!RULE_CODE_REGEX.test(ruleCode)) {
    errors.targetRuleCode = 'Kode aturan wajib 3–40 karakter (huruf besar, angka, _ atau -).';
  }
  if (!Number.isInteger(draft.proposedVersion) || draft.proposedVersion < 1) {
    errors.proposedVersion = 'Versi usulan harus bilangan bulat >= 1.';
  }
  if (name.length < 3 || name.length > 120) {
    errors.name = 'Nama aturan harus 3–120 karakter.';
  }
  if (description.length < 5 || description.length > 1000) {
    errors.description = 'Deskripsi aturan harus 5–1000 karakter.';
  }

  let minAmount = 0;
  if (!DECIMAL_REGEX.test(minRaw)) {
    errors.minAmount = 'Batas bawah harus angka non-negatif (maksimal 2 desimal).';
  } else {
    minAmount = Number(minRaw);
    if (!Number.isFinite(minAmount) || minAmount < 0) {
      errors.minAmount = 'Batas bawah tidak boleh negatif.';
    }
  }

  let maxAmount: number | null = null;
  if (!draft.noMaxAmount) {
    if (!DECIMAL_REGEX.test(maxRaw)) {
      errors.maxAmount = 'Batas atas harus angka valid (maksimal 2 desimal) atau pilih tanpa batas atas.';
    } else {
      maxAmount = Number(maxRaw);
      if (!Number.isFinite(maxAmount) || maxAmount <= minAmount) {
        errors.maxAmount = 'Batas atas harus lebih besar dari batas bawah.';
      }
    }
  }

  let effectiveFromIso: string | undefined;
  if (!draft.effectiveFromLocal) {
    errors.effectiveFrom = 'Tanggal efektif wajib diisi.';
  } else {
    const parsedMs = Date.parse(draft.effectiveFromLocal);
    if (!Number.isFinite(parsedMs)) {
      errors.effectiveFrom = 'Format tanggal efektif tidak valid.';
    } else if (parsedMs <= Date.now()) {
      errors.effectiveFrom = 'Tanggal efektif harus berada di masa mendatang.';
    } else {
      effectiveFromIso = new Date(parsedMs).toISOString();
    }
  }

  if (changeReason.length < 10 || changeReason.length > 1000) {
    errors.changeReason = 'Justifikasi perubahan wajib 10–1000 karakter.';
  }

  if (draft.steps.length < 1 || draft.steps.length > 8) {
    errors.steps = 'Tahapan persetujuan harus berjumlah 1 hingga 8 langkah.';
  }

  const normalizedSteps: ProposedRuleStepPayload[] = [];
  draft.steps.forEach((step, idx) => {
    const label = step.roleLabel.trim();
    const subtitle = step.subtitle.trim();
    const defaultId = step.defaultApproverId.trim();

    if (!VALID_APPROVER_LEVELS.has(step.approverLevel)) {
      errors[`step_${idx}_level`] = 'Level penyetuju tidak valid.';
    }
    if (label.length < 2) {
      errors[`step_${idx}_label`] = 'Label peran minimal 2 karakter.';
    }
    if (subtitle.length < 2) {
      errors[`step_${idx}_subtitle`] = 'Subjudul tahap minimal 2 karakter.';
    }
    if (defaultId !== '' && !UUID_REGEX.test(defaultId)) {
      errors[`step_${idx}_default`] = 'Default Approver ID harus UUID valid atau kosong.';
    }

    normalizedSteps.push({
      step_order: idx + 1,
      approver_level: step.approverLevel,
      role_label: label,
      subtitle,
      default_approver_id: defaultId === '' ? null : defaultId,
    });
  });

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    effectiveFromIso,
    payload: {
      name,
      description,
      min_amount: minAmount,
      max_amount: maxAmount,
      steps: normalizedSteps,
    },
  };
}

/**
 * Safely parses `proposed_payload` JSON returned by `rule_change_requests`.
 */
export function parseProposedPayload(raw: Json): ProposedRulePayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, Json | undefined>;
  const name = typeof obj.name === 'string' ? obj.name : null;
  const description = typeof obj.description === 'string' ? obj.description : null;
  const minRaw = obj.min_amount;
  const minAmount =
    typeof minRaw === 'number'
      ? minRaw
      : typeof minRaw === 'string' && DECIMAL_REGEX.test(minRaw)
        ? Number(minRaw)
        : NaN;

  const maxRaw = obj.max_amount;
  let maxAmount: number | null = null;
  if (maxRaw !== undefined && maxRaw !== null) {
    const parsedMax =
      typeof maxRaw === 'number'
        ? maxRaw
        : typeof maxRaw === 'string' && DECIMAL_REGEX.test(maxRaw)
          ? Number(maxRaw)
          : NaN;
    if (!Number.isFinite(parsedMax)) return null;
    maxAmount = parsedMax;
  }

  if (!name || !description || !Number.isFinite(minAmount) || !Array.isArray(obj.steps)) {
    return null;
  }

  const steps: ProposedRuleStepPayload[] = [];
  for (const item of obj.steps) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const s = item as Record<string, Json | undefined>;
    if (
      typeof s.approver_level === 'string' &&
      typeof s.role_label === 'string' &&
      typeof s.subtitle === 'string'
    ) {
      steps.push({
        step_order: typeof s.step_order === 'number' ? s.step_order : steps.length + 1,
        approver_level: (VALID_APPROVER_LEVELS.has(s.approver_level)
          ? s.approver_level
          : 'kepala_unit') as GovernanceApproverLevel,
        role_label: s.role_label,
        subtitle: s.subtitle,
        default_approver_id: typeof s.default_approver_id === 'string' ? s.default_approver_id : null,
      });
    }
  }

  return {
    name,
    description,
    min_amount: minAmount,
    max_amount: maxAmount,
    steps: steps.sort((a, b) => a.step_order - b.step_order),
  };
}

export function formatRuleChangeError(err: unknown, fallback: string): string {
  if (err instanceof ServiceError) {
    if (err.pgCode === '23505') {
      return 'Sudah ada usulan berstatus Menunggu Checker untuk kode aturan ini.';
    }
    if (err.pgCode === '23514') {
      return 'Versi usulan harus tepat satu tingkat di atas versi tertinggi pada server. Muat ulang halaman lalu coba kembali.';
    }
    if (err.pgCode === '42501') {
      return 'Akses ditolak oleh server: pastikan peran dan kapabilitas MAKER/CHECKER aktif serta bukan menyetujui usulan sendiri.';
    }
    if (err.pgCode === '22023') {
      return 'Payload perubahan tidak memenuhi validasi server (periksa nominal, tanggal efektif masa mendatang, dan urutan tahap).';
    }
    return err.message;
  }
  return err instanceof Error ? err.message : fallback;
}
