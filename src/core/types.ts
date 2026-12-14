export type DemoRoleId = 'applicant' | 'approver' | 'jury';

export type ApproverLevel = 'kepala_unit' | 'manajer' | 'direktur';

export type SubmissionStatus =
  | 'Draft'
  | 'Pending'
  | 'In Review'
  | 'Approved'
  | 'Rejected'
  | 'Cancelled';

export type ApprovalStepStatus = 'Waiting' | 'Current' | 'Approved' | 'Rejected' | 'Skipped';

export type SubmissionType =
  | 'Pengadaan Barang'
  | 'Pengadaan Perangkat'
  | 'Kegiatan & Acara'
  | 'Perjalanan Dinas'
  | 'Operasional & ATK'
  | 'Lisensi & Layanan';

export interface RoleDefinition {
  id: DemoRoleId;
  label: string;
  shortLabel: string;
  description: string;
  permissions: string[];
}

export interface Unit {
  id: string;
  code: string;
  name: string;
  headName: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  title: string;
  unitId: string;
  unitName: string;
  role: DemoRoleId;
  approverLevel?: ApproverLevel;
  avatarInitials: string;
  avatarBg: string;
}

export interface ApprovalRuleStep {
  order: number;
  level: ApproverLevel;
  label: string;
  subtitle: string;
  defaultApproverId: string;
  defaultApproverName: string;
}

export interface ApprovalRule {
  id: string;
  name: string;
  description: string;
  minAmount: number;
  maxAmount: number | null; // null means unbounded upper limit; maxAmount is exclusive when non-null
  steps: ApprovalRuleStep[];
  isDemoAssumption: boolean;
}

export interface SubmissionApproval {
  id: string;
  stepOrder: number;
  level: ApproverLevel;
  roleLabel: string;
  subtitle: string;
  approverId: string;
  approverName: string;
  status: ApprovalStepStatus;
  decidedAt?: string;
  note?: string;
}

export interface Attachment {
  id: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  uploadedAt: string;
}

export interface AuditLog {
  id: string;
  submissionId: string;
  submissionNumber: string;
  submissionTitle: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action:
    | 'CREATED'
    | 'SUBMITTED'
    | 'APPROVED_STEP'
    | 'APPROVED_FINAL'
    | 'REJECTED'
    | 'CANCELLED';
  oldStatus: SubmissionStatus | null;
  newStatus: SubmissionStatus;
  note: string;
  timestamp: string;
}

export interface Submission {
  id: string;
  submissionNumber: string;
  applicantId: string;
  applicantName: string;
  applicantInitials: string;
  title: string;
  type: SubmissionType;
  amount: number;
  unitId: string;
  unitName: string;
  description: string;
  status: SubmissionStatus;
  ruleId: string;
  ruleName: string;
  approvalRoute: SubmissionApproval[];
  currentStepOrder: number | null; // 1-indexed step order currently awaiting decision, or null when finished/draft/cancelled
  attachments: Attachment[];
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  submissionId?: string;
  timestamp: string;
  read: boolean;
  tone: 'info' | 'success' | 'warning' | 'danger';
}

export interface PersistedWorkspaceState {
  schemaVersion: number;
  submissions: Submission[];
  auditLogs: AuditLog[];
  notifications: NotificationItem[];
  activePersonaId: string;
  lastUpdatedAt: string;
}

export interface CreateSubmissionInput {
  title: string;
  type: SubmissionType;
  amount: number;
  unitId: string;
  description: string;
  attachments?: Attachment[];
  saveAsDraft?: boolean;
}

export interface RoutingValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}
