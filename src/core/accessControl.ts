import { resolveAuthRuntimeConfig } from './authConfig';
import type { ApproverLevel, Submission, User } from './types';

/**
 * Role produksi resmi JENJARA (tidak mencakup Auditor/Peninjau read-only).
 */
export type ProductionRole = 'applicant' | ApproverLevel;

/**
 * Role efektif dalam sistem, termasuk role demo read-only ('jury').
 */
export type EffectiveAccessRole = ProductionRole | 'jury';

export type PermissionKey =
  | 'submission:create'
  | 'submission:view_own'
  | 'submission:view_all_unit'
  | 'submission:cancel_own'
  | 'approval:step_1'
  | 'approval:step_2'
  | 'approval:step_3'
  | 'simulator:use'
  | 'audit:view'
  | 'account:manage';

export type PolicyValue = boolean | 'policy_dependent';

export interface RolePermissionSpec {
  role: EffectiveAccessRole;
  label: string;
  isProductionRole: boolean;
  readOnly: boolean;
  description: string;
  permissions: Record<PermissionKey, PolicyValue>;
}

export const PRODUCTION_ROLES: ProductionRole[] = [
  'applicant',
  'kepala_unit',
  'manajer',
  'direktur',
];

export const ROLE_PERMISSION_SPECS: Record<EffectiveAccessRole, RolePermissionSpec> = {
  applicant: {
    role: 'applicant',
    label: 'Pemohon (Applicant)',
    isProductionRole: true,
    readOnly: false,
    description: 'Membuat pengajuan, memantau progres persetujuan, dan membatalkan draf/pending.',
    permissions: {
      'submission:create': true,
      'submission:view_own': true,
      'submission:view_all_unit': false,
      'submission:cancel_own': true,
      'approval:step_1': false,
      'approval:step_2': false,
      'approval:step_3': false,
      'simulator:use': true,
      'audit:view': true,
      'account:manage': false,
    },
  },
  kepala_unit: {
    role: 'kepala_unit',
    label: 'Kepala Unit',
    isProductionRole: true,
    readOnly: false,
    description: 'Penyetuju Tingkat 1 untuk memproses tahap pertama pengajuan unit.',
    permissions: {
      'submission:create': 'policy_dependent',
      'submission:view_own': true,
      'submission:view_all_unit': true,
      'submission:cancel_own': 'policy_dependent',
      'approval:step_1': true,
      'approval:step_2': false,
      'approval:step_3': false,
      'simulator:use': true,
      'audit:view': true,
      'account:manage': false,
    },
  },
  manajer: {
    role: 'manajer',
    label: 'Manajer',
    isProductionRole: true,
    readOnly: false,
    description: 'Penyetuju Tingkat 2 untuk pengajuan bernilai menengah dan strategis.',
    permissions: {
      'submission:create': 'policy_dependent',
      'submission:view_own': true,
      'submission:view_all_unit': true,
      'submission:cancel_own': 'policy_dependent',
      'approval:step_1': false,
      'approval:step_2': true,
      'approval:step_3': false,
      'simulator:use': true,
      'audit:view': true,
      'account:manage': false,
    },
  },
  direktur: {
    role: 'direktur',
    label: 'Direktur',
    isProductionRole: true,
    readOnly: false,
    description: 'Penyetuju Tingkat 3 (Persetujuan Akhir) untuk pengajuan bernilai tinggi.',
    permissions: {
      'submission:create': 'policy_dependent',
      'submission:view_own': true,
      'submission:view_all_unit': true,
      'submission:cancel_own': 'policy_dependent',
      'approval:step_1': false,
      'approval:step_2': false,
      'approval:step_3': true,
      'simulator:use': true,
      'audit:view': true,
      'account:manage': false,
    },
  },
  jury: {
    role: 'jury',
    label: 'Auditor / Peninjau (Read-Only)',
    isProductionRole: false,
    readOnly: true,
    description:
      'Akses baca penuh untuk meninjau alur kerja, tata kelola, simulator, dan audit trail.',
    permissions: {
      'submission:create': false,
      'submission:view_own': false,
      'submission:view_all_unit': true,
      'submission:cancel_own': false,
      'approval:step_1': false,
      'approval:step_2': false,
      'approval:step_3': false,
      'simulator:use': true,
      'audit:view': true,
      'account:manage': false,
    },
  },
};

export function resolveEffectiveRole(user: User): EffectiveAccessRole {
  if (user.role === 'jury') return 'jury';
  if (user.role === 'approver' && user.approverLevel) {
    return user.approverLevel;
  }
  return 'applicant';
}

export function isProductionRole(role: EffectiveAccessRole): role is ProductionRole {
  return ROLE_PERMISSION_SPECS[role].isProductionRole;
}

/**
 * Evaluates permission deterministically for client UI & domain guards.
 * In demo mode, 'policy_dependent' resolves to true for approvers testing creation;
 * in production mode, server-side policy + RLS must remain the source of truth.
 */
export function hasPermission(user: User, permission: PermissionKey): boolean {
  const effectiveRole = resolveEffectiveRole(user);
  const config = resolveAuthRuntimeConfig();

  if (config.mode === 'production' && !isProductionRole(effectiveRole)) {
    return false;
  }

  const val = ROLE_PERMISSION_SPECS[effectiveRole].permissions[permission];
  if (val === 'policy_dependent') {
    return config.mode === 'demo';
  }
  return val;
}

export function canCreateSubmission(user: User): boolean {
  return hasPermission(user, 'submission:create');
}

export function canEditDraftByUser(user: User, submission: Submission): boolean {
  if (!canCreateSubmission(user)) return false;
  if (submission.status !== 'Draft') return false;
  return submission.applicantId === user.id;
}

export function canCreateDemoDelegationByUser(user: User): boolean {
  return user.role === 'approver' && Boolean(user.approverLevel);
}

export function canProposeRuleChangeByUser(user: User): boolean {
  return user.role === 'approver' && Boolean(user.approverLevel);
}

export function canDecideRuleChangeByUser(user: User, makerId: string): boolean {
  return user.role === 'approver' && Boolean(user.approverLevel) && user.id !== makerId;
}

export function canCancelSubmissionByUser(user: User, submission: Submission): boolean {
  if (!hasPermission(user, 'submission:cancel_own')) return false;
  if (submission.status !== 'Draft' && submission.status !== 'Pending') return false;
  return submission.applicantId === user.id;
}

export function canAccessRoute(user: User, pathname: string): boolean {
  const effectiveRole = resolveEffectiveRole(user);
  const config = resolveAuthRuntimeConfig();

  if (config.mode === 'production' && !isProductionRole(effectiveRole)) {
    return false;
  }

  if (pathname.startsWith('/pengajuan-saya/baru')) {
    return canCreateSubmission(user);
  }
  if (pathname.startsWith('/approval-inbox')) {
    // Approvers always access inbox; in demo mode applicant/jury may view read-only
    return effectiveRole !== 'applicant' || config.mode === 'demo';
  }
  return true;
}

/* =========================================================
   SUPABASE AUTH PREPARATION CONTRACT (NO LIVE CREDENTIALS)
   ========================================================= */

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthSession {
  userId: string;
  email: string;
  fullName: string;
  unitId: string;
  role: ProductionRole;
  accessTokenExpiresAt: string;
}

export interface LoginValidationResult {
  valid: boolean;
  errors: {
    email?: string;
    password?: string;
  };
}

export function validateLoginCredentials(credentials: LoginCredentials): LoginValidationResult {
  const errors: LoginValidationResult['errors'] = {};
  const email = credentials.email.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Masukkan alamat email perusahaan yang valid.';
  }
  if (!credentials.password || credentials.password.length < 8) {
    errors.password = 'Kata sandi minimal 8 karakter.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface AuthAdapter {
  getSession(): Promise<AuthSession | null>;
  signInWithPassword(credentials: LoginCredentials): Promise<AuthSession>;
  signOut(): Promise<void>;
}

/**
 * Placeholder adapter untuk Supabase Auth sebelum kredensial proyek dan schema database dikonfigurasi.
 * Tidak menyimpan service_role key dan menolak login sampai VITE_SUPABASE_URL + ANON_KEY tersedia.
 */
export function createSupabaseAuthPlaceholder(): AuthAdapter {
  const throwNotConfigured = () => {
    throw new Error(
      'Supabase Auth belum dikonfigurasi. Tambahkan VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, dan migrasi RBAC server terlebih dahulu.',
    );
  };

  return {
    async getSession() {
      return null;
    },
    async signInWithPassword() {
      return throwNotConfigured();
    },
    async signOut() {
      return;
    },
  };
}
