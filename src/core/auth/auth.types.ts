import type { Session } from '@supabase/supabase-js';

export type ServerRole =
  | 'applicant'
  | 'kepala_unit'
  | 'manajer'
  | 'direktur'
  | 'executive_authority'
  | 'tech_admin'
  | 'business_policy_admin'
  | 'compliance_auditor';

export type PolicyCapability = 'MAKER' | 'CHECKER';

/**
 * Non-email projection of `public.profiles`.
 * Database column-level ACL grants `authenticated` SELECT ONLY on these 7 columns.
 * `email`, `created_at`, and `updated_at` are NOT selectable by `authenticated`;
 * email must come strictly from the Supabase Auth session (`session.user.email`).
 */
export interface ProfileRecord {
  id: string;
  fullName: string;
  jobTitle: string;
  unitId: string | null;
  avatarInitials: string;
  avatarBg: string;
  isActive: boolean;
}

export interface RoleAssignmentRecord {
  id: string;
  userId: string;
  role: ServerRole;
  policyCapability: PolicyCapability | null;
  unitId: string | null;
  isActive: boolean;
  assignedBy: string | null;
  createdAt: string;
  revokedAt: string | null;
}

export interface UnitRecord {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthenticatedContext {
  userId: string;
  /** Sourced strictly from Supabase Auth session (`session.user.email`). */
  email: string | null;
  profile: ProfileRecord | null;
  roleAssignments: RoleAssignmentRecord[];
  unit: UnitRecord | null;
}

export type AuthErrorCode =
  | 'NOT_CONFIGURED'
  | 'INVALID_CREDENTIALS'
  | 'SESSION_EXPIRED'
  | 'PROFILE_LOAD_FAILED'
  | 'SIGN_OUT_FAILED'
  | 'UNKNOWN';

export interface AuthError {
  code: AuthErrorCode;
  message: string;
}

export type AuthStatus = 'loading' | 'unauthenticated' | 'authenticated' | 'error';

export interface AuthState {
  status: AuthStatus;
  session: Session | null;
  context: AuthenticatedContext | null;
  error: AuthError | null;
  isConfigured: boolean;
}

export interface AuthContextValue extends AuthState {
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshContext: () => Promise<void>;
  clearError: () => void;
}
