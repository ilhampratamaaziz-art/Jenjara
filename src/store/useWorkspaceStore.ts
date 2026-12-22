import { create } from 'zustand';
import {
  canCancelSubmissionByUser,
  canCreateDemoDelegationByUser,
  canCreateSubmission,
  canDecideRuleChangeByUser,
  canEditDraftByUser,
  canProposeRuleChangeByUser,
} from '../core/accessControl';
import { canUseDemoRoleSwitcher } from '../core/authConfig';
import { localStoragePersistence, SCHEMA_VERSION } from '../core/persistence';
import {
  applyApprovedRuleChange,
  cancelSubmissionRecord,
  createSubmissionRecord,
  createUniqueId,
  DEFAULT_APPROVAL_RULES,
  processStepApproval,
  processStepRejection,
  submitDraftSubmission,
  updateDraftRecord,
} from '../core/routingEngine';
import { SEED_DEMO_DELEGATIONS, SEED_DEMO_RULE_CHANGES } from '../core/governanceSeedData';
import { DEFAULT_PERSONA_ID, DEMO_PERSONAS, UNITS } from '../core/seedData';
import type {
  ApprovalRule,
  ApproverLevel,
  AuditLog,
  CreateSubmissionInput,
  DemoDelegation,
  DemoRuleChangeRequest,
  NotificationItem,
  PersistedWorkspaceState,
  Submission,
  User,
} from '../core/types';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
}

interface WorkspaceStore {
  submissions: Submission[];
  auditLogs: AuditLog[];
  notifications: NotificationItem[];
  rules: ApprovalRule[];
  delegations: DemoDelegation[];
  ruleChangeRequests: DemoRuleChangeRequest[];
  activePersonaId: string;
  toasts: ToastMessage[];
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  searchModalOpen: boolean;
  settingsModalOpen: boolean;

  // Derived getter helper
  getActiveUser: () => User;

  // Actions
  setActivePersona: (personaId: string) => void;
  resetDemoEntryPersona: () => void;
  toggleSidebarCollapsed: () => void;
  setMobileMenuOpen: (open: boolean) => void;
  setSearchModalOpen: (open: boolean) => void;
  setSettingsModalOpen: (open: boolean) => void;

  // Core workflow actions (delegate strictly to centralized routingEngine)
  createSubmission: (input: CreateSubmissionInput) => Submission;
  updateDraft: (submissionId: string, input: CreateSubmissionInput) => Submission;
  submitDraft: (submissionId: string) => Submission;
  approveSubmission: (submissionId: string, note?: string) => Submission;
  rejectSubmission: (submissionId: string, reason: string) => Submission;
  cancelSubmission: (submissionId: string, reason?: string) => Submission;

  // Notifications & Toasts
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Demo Delegation & Maker-Checker Governance actions
  createDemoDelegation: (input: {
    delegateId: string;
    approverLevel: ApproverLevel;
    unitId: string;
    validFrom: string;
    validUntil: string;
    reason: string;
  }) => DemoDelegation;
  revokeDemoDelegation: (delegationId: string, reason: string) => DemoDelegation;
  createDemoRuleChangeRequest: (input: {
    ruleId: string;
    proposedMinAmount: number;
    proposedMaxAmount: number;
    summary: string;
    reason: string;
  }) => DemoRuleChangeRequest;
  decideDemoRuleChangeRequest: (
    requestId: string,
    decision: 'APPROVED' | 'REJECTED',
    note: string,
  ) => DemoRuleChangeRequest;

  // Demo utilities
  resetDemoData: () => void;
}

const initialState: PersistedWorkspaceState = localStoragePersistence.load();
const SIDEBAR_COLLAPSED_KEY = 'jenjara_sidebar_collapsed_v1';
const toastTimerMap = new Map<string, number>();

function getInitialSidebarCollapsed(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    const saved = window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
    if (saved === 'true') return true;
    if (saved === 'false') return false;
    // Tablet default collapsed (768px - 1179px), desktop expanded
    return window.innerWidth >= 768 && window.innerWidth < 1180;
  } catch {
    return false;
  }
}

function persistSlice(state: {
  submissions: Submission[];
  auditLogs: AuditLog[];
  notifications: NotificationItem[];
  activePersonaId: string;
  delegations: DemoDelegation[];
  ruleChangeRequests: DemoRuleChangeRequest[];
  rules: ApprovalRule[];
}) {
  localStoragePersistence.save({
    schemaVersion: SCHEMA_VERSION,
    submissions: state.submissions,
    auditLogs: state.auditLogs,
    notifications: state.notifications,
    activePersonaId: state.activePersonaId,
    delegations: state.delegations,
    ruleChangeRequests: state.ruleChangeRequests,
    rules: state.rules,
    lastUpdatedAt: new Date().toISOString(),
  });
}

export const useWorkspaceStore = create<WorkspaceStore>((set, get) => ({
  submissions: initialState.submissions,
  auditLogs: initialState.auditLogs,
  notifications: initialState.notifications,
  rules: initialState.rules ?? DEFAULT_APPROVAL_RULES,
  delegations: initialState.delegations ?? SEED_DEMO_DELEGATIONS,
  ruleChangeRequests: initialState.ruleChangeRequests ?? SEED_DEMO_RULE_CHANGES,
  activePersonaId: initialState.activePersonaId,
  toasts: [],
  sidebarCollapsed: getInitialSidebarCollapsed(),
  mobileMenuOpen: false,
  searchModalOpen: false,
  settingsModalOpen: false,

  getActiveUser: () => {
    const { activePersonaId } = get();
    return DEMO_PERSONAS.find((p) => p.id === activePersonaId) ?? DEMO_PERSONAS[0];
  },

  setActivePersona: (personaId) => {
    if (!canUseDemoRoleSwitcher()) return;
    const target = DEMO_PERSONAS.find((p) => p.id === personaId);
    if (!target) return;
    set({ activePersonaId: personaId });
    const s = get();
    persistSlice(s);
    get().pushToast({
      title: `Mode Demo: ${target.name}`,
      description: `Aktif sebagai ${target.title}`,
      tone: 'info',
    });
  },

  resetDemoEntryPersona: () => {
    set({ activePersonaId: DEFAULT_PERSONA_ID });
    persistSlice(get());
  },

  toggleSidebarCollapsed: () =>
    set((s) => {
      const next = !s.sidebarCollapsed;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // Ignore storage restrictions
      }
      return { sidebarCollapsed: next };
    }),
  setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
  setSearchModalOpen: (open) => set({ searchModalOpen: open }),
  setSettingsModalOpen: (open) => set({ settingsModalOpen: open }),

  createSubmission: (input) => {
    const state = get();
    const activeUser = state.getActiveUser();
    if (!canCreateSubmission(activeUser)) {
      throw new Error('Peran Auditor bersifat read-only. Beralih ke peran Pemohon untuk membuat pengajuan.');
    }
    const applicant = activeUser;

    const { submission, auditLog } = createSubmissionRecord({
      input,
      applicant,
      units: UNITS,
      existingSubmissions: state.submissions,
      rules: state.rules,
    });

    const newNotification: NotificationItem = {
      id: createUniqueId('notif'),
      title: input.saveAsDraft
        ? `Draf ${submission.submissionNumber} disimpan`
        : `Pengajuan baru ${submission.submissionNumber} dibuat`,
      message: input.saveAsDraft
        ? `${submission.title} tersimpan sebagai draf.`
        : `${submission.title} diteruskan ke ${submission.approvalRoute[0]?.roleLabel}.`,
      submissionId: submission.id,
      timestamp: submission.createdAt,
      read: false,
      tone: 'info',
    };

    const nextSubmissions = [submission, ...state.submissions];
    const nextLogs = [auditLog, ...state.auditLogs];
    const nextNotifications = [newNotification, ...state.notifications].slice(0, 25);

    set({
      submissions: nextSubmissions,
      auditLogs: nextLogs,
      notifications: nextNotifications,
    });
    persistSlice({
      submissions: nextSubmissions,
      auditLogs: nextLogs,
      notifications: nextNotifications,
      activePersonaId: state.activePersonaId,
      delegations: state.delegations,
      ruleChangeRequests: state.ruleChangeRequests,
      rules: state.rules,
    });

    get().pushToast({
      title: input.saveAsDraft ? 'Draf berhasil disimpan' : 'Pengajuan berhasil dikirim',
      description: `${submission.submissionNumber} — ${submission.ruleName}`,
      tone: 'success',
    });

    return submission;
  },

  updateDraft: (submissionId, input) => {
    const state = get();
    const target = state.submissions.find((s) => s.id === submissionId);
    if (!target) throw new Error('Pengajuan tidak ditemukan.');
    const actor = state.getActiveUser();
    if (!canEditDraftByUser(actor, target)) {
      throw new Error('Akses ditolak: hanya pemilik draf yang berhak mengedit pengajuan ini.');
    }

    const { submission, auditLog } = updateDraftRecord({
      submission: target,
      input,
      actor,
      units: UNITS,
      rules: state.rules,
    });

    const nextSubmissions = state.submissions.map((s) => (s.id === submissionId ? submission : s));
    const nextLogs = [auditLog, ...state.auditLogs];

    set({
      submissions: nextSubmissions,
      auditLogs: nextLogs,
    });
    persistSlice({
      submissions: nextSubmissions,
      auditLogs: nextLogs,
      notifications: state.notifications,
      activePersonaId: state.activePersonaId,
      delegations: state.delegations,
      ruleChangeRequests: state.ruleChangeRequests,
      rules: state.rules,
    });

    get().pushToast({
      title: 'Perubahan draf disimpan',
      description: `${submission.submissionNumber} diperbarui dan tetap berstatus Draf.`,
      tone: 'success',
    });

    return submission;
  },

  submitDraft: (submissionId) => {
    const state = get();
    const target = state.submissions.find((s) => s.id === submissionId);
    if (!target) throw new Error('Pengajuan tidak ditemukan.');
    const actor = state.getActiveUser();
    if (!canCreateSubmission(actor) || target.applicantId !== actor.id) {
      throw new Error('Hanya pemilik pengajuan yang dapat mengirim draf ini.');
    }
    const { submission, auditLog } = submitDraftSubmission({ submission: target, actor });

    const nextSubmissions = state.submissions.map((s) => (s.id === submissionId ? submission : s));
    const nextLogs = [auditLog, ...state.auditLogs];
    const nextNotifications: NotificationItem[] = [
      {
        id: createUniqueId('notif'),
        title: `Draf ${submission.submissionNumber} dikirim`,
        message: `Menunggu persetujuan ${submission.approvalRoute[0]?.roleLabel}.`,
        submissionId: submission.id,
        timestamp: submission.updatedAt,
        read: false,
        tone: 'info' as const,
      },
      ...state.notifications,
    ].slice(0, 25);

    set({
      submissions: nextSubmissions,
      auditLogs: nextLogs,
      notifications: nextNotifications,
    });
    persistSlice({
      submissions: nextSubmissions,
      auditLogs: nextLogs,
      notifications: nextNotifications,
      activePersonaId: state.activePersonaId,
      delegations: state.delegations,
      ruleChangeRequests: state.ruleChangeRequests,
      rules: state.rules,
    });

    get().pushToast({
      title: 'Draf berhasil dikirim',
      description: `${submission.submissionNumber} kini aktif di jalur persetujuan.`,
      tone: 'success',
    });

    return submission;
  },

  approveSubmission: (submissionId, note) => {
    const state = get();
    const target = state.submissions.find((s) => s.id === submissionId);
    if (!target) throw new Error('Pengajuan tidak ditemukan.');
    const approver = state.getActiveUser();

    const { submission, auditLog, isFinalApproval } = processStepApproval({
      submission: target,
      approver,
      note,
      delegations: state.delegations,
    });

    const nextStep = submission.approvalRoute.find((st) => st.status === 'Current');
    const newNotif: NotificationItem = {
      id: createUniqueId('notif'),
      title: isFinalApproval
        ? `${submission.submissionNumber} disetujui penuh`
        : `${submission.submissionNumber} lanjut ke ${nextStep?.roleLabel}`,
      message: isFinalApproval
        ? `${approver.name} menyelesaikan tahap akhir persetujuan.`
        : `${approver.name} menyetujui tahap ini. Kini menunggu ${nextStep?.roleLabel}.`,
      submissionId: submission.id,
      timestamp: submission.updatedAt,
      read: false,
      tone: 'success',
    };

    const nextSubmissions = state.submissions.map((s) => (s.id === submissionId ? submission : s));
    const nextLogs = [auditLog, ...state.auditLogs];
    const nextNotifications = [newNotif, ...state.notifications].slice(0, 25);

    set({
      submissions: nextSubmissions,
      auditLogs: nextLogs,
      notifications: nextNotifications,
    });
    persistSlice({
      submissions: nextSubmissions,
      auditLogs: nextLogs,
      notifications: nextNotifications,
      activePersonaId: state.activePersonaId,
      delegations: state.delegations,
      ruleChangeRequests: state.ruleChangeRequests,
      rules: state.rules,
    });

    get().pushToast({
      title: isFinalApproval ? 'Persetujuan akhir selesai' : 'Tahap berhasil disetujui',
      description: isFinalApproval
        ? `${submission.submissionNumber} kini berstatus Disetujui.`
        : `${submission.submissionNumber} diteruskan ke ${nextStep?.roleLabel}.`,
      tone: 'success',
    });

    return submission;
  },

  rejectSubmission: (submissionId, reason) => {
    const state = get();
    const target = state.submissions.find((s) => s.id === submissionId);
    if (!target) throw new Error('Pengajuan tidak ditemukan.');
    const approver = state.getActiveUser();

    const { submission, auditLog } = processStepRejection({
      submission: target,
      approver,
      reason,
      delegations: state.delegations,
    });

    const newNotif: NotificationItem = {
      id: createUniqueId('notif'),
      title: `${submission.submissionNumber} ditolak`,
      message: `${approver.name}: "${reason.trim()}"`,
      submissionId: submission.id,
      timestamp: submission.updatedAt,
      read: false,
      tone: 'danger',
    };

    const nextSubmissions = state.submissions.map((s) => (s.id === submissionId ? submission : s));
    const nextLogs = [auditLog, ...state.auditLogs];
    const nextNotifications = [newNotif, ...state.notifications].slice(0, 25);

    set({
      submissions: nextSubmissions,
      auditLogs: nextLogs,
      notifications: nextNotifications,
    });
    persistSlice({
      submissions: nextSubmissions,
      auditLogs: nextLogs,
      notifications: nextNotifications,
      activePersonaId: state.activePersonaId,
      delegations: state.delegations,
      ruleChangeRequests: state.ruleChangeRequests,
      rules: state.rules,
    });

    get().pushToast({
      title: 'Pengajuan ditolak',
      description: `Workflow ${submission.submissionNumber} dihentikan dan tercatat di audit log.`,
      tone: 'danger',
    });

    return submission;
  },

  cancelSubmission: (submissionId, reason) => {
    const state = get();
    const target = state.submissions.find((s) => s.id === submissionId);
    if (!target) throw new Error('Pengajuan tidak ditemukan.');
    const actor = state.getActiveUser();
    if (!canCancelSubmissionByUser(actor, target)) {
      throw new Error('Akses ditolak: hanya pemilik pengajuan yang berhak membatalkan.');
    }

    const { submission, auditLog } = cancelSubmissionRecord({
      submission: target,
      actor,
      reason,
    });

    const nextSubmissions = state.submissions.map((s) => (s.id === submissionId ? submission : s));
    const nextLogs = [auditLog, ...state.auditLogs];

    set({
      submissions: nextSubmissions,
      auditLogs: nextLogs,
    });
    persistSlice({
      submissions: nextSubmissions,
      auditLogs: nextLogs,
      notifications: state.notifications,
      activePersonaId: state.activePersonaId,
      delegations: state.delegations,
      ruleChangeRequests: state.ruleChangeRequests,
      rules: state.rules,
    });

    get().pushToast({
      title: 'Pengajuan dibatalkan',
      description: `${submission.submissionNumber} berstatus Dibatalkan.`,
      tone: 'warning',
    });

    return submission;
  },

  markAllNotificationsRead: () => {
    const state = get();
    const nextNotifications = state.notifications.map((n) => ({ ...n, read: true }));
    set({ notifications: nextNotifications });
    persistSlice({ ...state, notifications: nextNotifications });
  },

  markNotificationRead: (id) => {
    const state = get();
    const nextNotifications = state.notifications.map((n) =>
      n.id === id ? { ...n, read: true } : n,
    );
    set({ notifications: nextNotifications });
    persistSlice({ ...state, notifications: nextNotifications });
  },

  pushToast: (toast) => {
    const MAX_ACTIVE_TOASTS = 2;
    const isModeDemoToast = toast.title.startsWith('Mode Demo:');
    const id = createUniqueId('toast');
    const currentToasts = get().toasts;

    const clearTimer = (toastId: string) => {
      const pendingTimer = toastTimerMap.get(toastId);
      if (pendingTimer !== undefined) {
        window.clearTimeout(pendingTimer);
        toastTimerMap.delete(toastId);
      }
    };

    const deduped = isModeDemoToast
      ? currentToasts.filter((t) => {
          const isDuplicate = t.title.startsWith('Mode Demo:');
          if (isDuplicate) clearTimer(t.id);
          return !isDuplicate;
        })
      : currentToasts;

    const combined = [...deduped, { ...toast, id }];
    const evicted = combined.slice(0, Math.max(0, combined.length - MAX_ACTIVE_TOASTS));
    for (const old of evicted) {
      clearTimer(old.id);
    }

    set({ toasts: combined.slice(-MAX_ACTIVE_TOASTS) });
    const timerId = window.setTimeout(() => {
      toastTimerMap.delete(id);
      get().dismissToast(id);
    }, 4200);
    toastTimerMap.set(id, timerId);
  },

  dismissToast: (id) => {
    const pendingTimer = toastTimerMap.get(id);
    if (pendingTimer !== undefined) {
      window.clearTimeout(pendingTimer);
      toastTimerMap.delete(id);
    }
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },

  createDemoDelegation: (input) => {
    const state = get();
    const actor = state.getActiveUser();
    if (!canCreateDemoDelegationByUser(actor)) {
      throw new Error('Hanya peran Approver yang dapat membuat delegasi kewenangan.');
    }
    if (input.approverLevel !== actor.approverLevel) {
      throw new Error('Anda hanya dapat mendelegasikan jenjang kewenangan yang Anda miliki.');
    }
    const delegate = DEMO_PERSONAS.find((p) => p.id === input.delegateId);
    if (!delegate || delegate.id === actor.id || delegate.role !== 'approver') {
      throw new Error('Pilih penerima delegasi Approver yang berbeda.');
    }
    const unit = UNITS.find((u) => u.id === input.unitId);
    if (!unit) {
      throw new Error('Unit tidak valid.');
    }
    const fromTime = new Date(input.validFrom).getTime();
    const untilTime = new Date(input.validUntil).getTime();
    if (Number.isNaN(fromTime) || Number.isNaN(untilTime) || untilTime <= fromTime) {
      throw new Error('Tanggal berakhir harus setelah tanggal mulai.');
    }
    const maxMs = 90 * 24 * 60 * 60 * 1000;
    if (untilTime - fromTime > maxMs) {
      throw new Error('Masa berlaku delegasi maksimal 90 hari.');
    }
    if (input.reason.trim().length < 5) {
      throw new Error('Alasan delegasi minimal 5 karakter.');
    }
    const hasOverlap = state.delegations.some((d) => {
      if (d.status !== 'ACTIVE') return false;
      if (d.delegatorId !== actor.id || d.approverLevel !== input.approverLevel || d.unitId !== unit.id) {
        return false;
      }
      const dStart = new Date(d.validFrom).getTime();
      const dEnd = new Date(d.validUntil).getTime();
      return fromTime <= dEnd && untilTime >= dStart;
    });
    if (hasOverlap) {
      throw new Error('Sudah ada delegasi aktif yang tumpang tindih pada lingkup ini.');
    }

    const nowIso = new Date().toISOString();
    const created: DemoDelegation = {
      id: createUniqueId('dlg'),
      delegatorId: actor.id,
      delegatorName: actor.name,
      delegateId: delegate.id,
      delegateName: delegate.name,
      approverLevel: input.approverLevel,
      unitId: unit.id,
      unitName: unit.name,
      validFrom: new Date(fromTime).toISOString(),
      validUntil: new Date(untilTime).toISOString(),
      reason: input.reason.trim(),
      status: 'ACTIVE',
      createdAt: nowIso,
    };

    const auditLog: AuditLog = {
      id: createUniqueId('aud'),
      submissionId: created.id,
      submissionNumber: 'DELEGASI',
      submissionTitle: `${actor.name} → ${delegate.name} (${unit.name})`,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.title,
      action: 'DELEGATION_CREATED',
      oldStatus: null,
      newStatus: 'Approved',
      note: created.reason,
      timestamp: nowIso,
    };

    const nextDelegations = [created, ...state.delegations];
    const nextLogs = [auditLog, ...state.auditLogs];
    set({ delegations: nextDelegations, auditLogs: nextLogs });
    persistSlice({ ...state, delegations: nextDelegations, auditLogs: nextLogs });
    get().pushToast({
      title: 'Delegasi dibuat',
      description: `Kewenangan diteruskan ke ${delegate.name}.`,
      tone: 'success',
    });
    return created;
  },

  revokeDemoDelegation: (delegationId, reason) => {
    const state = get();
    const actor = state.getActiveUser();
    const target = state.delegations.find((d) => d.id === delegationId);
    if (!target || target.status !== 'ACTIVE') {
      throw new Error('Delegasi aktif tidak ditemukan.');
    }
    const isDirektur = actor.role === 'approver' && actor.approverLevel === 'direktur';
    if (target.delegatorId !== actor.id && !isDirektur) {
      throw new Error('Hanya pemberi delegasi atau Direktur yang dapat mencabut delegasi.');
    }
    if (reason.trim().length < 5) {
      throw new Error('Alasan pencabutan minimal 5 karakter.');
    }

    const nowIso = new Date().toISOString();
    const updated: DemoDelegation = {
      ...target,
      status: 'REVOKED',
      revokedAt: nowIso,
      revokedByName: actor.name,
      revokeReason: reason.trim(),
    };

    const auditLog: AuditLog = {
      id: createUniqueId('aud'),
      submissionId: updated.id,
      submissionNumber: 'DELEGASI',
      submissionTitle: `${updated.delegatorName} → ${updated.delegateName}`,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.title,
      action: 'DELEGATION_REVOKED',
      oldStatus: 'Approved',
      newStatus: 'Cancelled',
      note: reason.trim(),
      timestamp: nowIso,
    };

    const nextDelegations = state.delegations.map((d) => (d.id === delegationId ? updated : d));
    const nextLogs = [auditLog, ...state.auditLogs];
    set({ delegations: nextDelegations, auditLogs: nextLogs });
    persistSlice({ ...state, delegations: nextDelegations, auditLogs: nextLogs });
    get().pushToast({
      title: 'Delegasi dicabut',
      description: `Akses delegasi ${updated.delegateName} dihentikan.`,
      tone: 'warning',
    });
    return updated;
  },

  createDemoRuleChangeRequest: (input) => {
    const state = get();
    const actor = state.getActiveUser();
    if (!canProposeRuleChangeByUser(actor)) {
      throw new Error('Hanya peran Maker (Kepala Unit, Manajer, atau Direktur) yang dapat mengusulkan perubahan aturan.');
    }
    const ruleIdx = state.rules.findIndex((r) => r.id === input.ruleId);
    const rule = ruleIdx >= 0 ? state.rules[ruleIdx] : undefined;
    if (!rule) {
      throw new Error('Aturan persetujuan tidak ditemukan.');
    }
    if (input.proposedMinAmount < 0 || input.proposedMaxAmount <= input.proposedMinAmount) {
      throw new Error('Batas atas nominal harus lebih besar dari batas bawah.');
    }
    const prevRule = ruleIdx > 0 ? state.rules[ruleIdx - 1] : undefined;
    if (prevRule && input.proposedMinAmount <= prevRule.minAmount) {
      throw new Error('Batas bawah tidak boleh tumpang tindih dengan jenjang aturan sebelumnya.');
    }
    const nextRule = ruleIdx + 1 < state.rules.length ? state.rules[ruleIdx + 1] : undefined;
    if (nextRule && nextRule.maxAmount !== null && input.proposedMaxAmount >= nextRule.maxAmount) {
      throw new Error('Batas atas tidak boleh melebihi batas atas jenjang aturan berikutnya.');
    }
    if (input.summary.trim().length < 5) {
      throw new Error('Ringkasan perubahan minimal 5 karakter.');
    }
    if (input.reason.trim().length < 10) {
      throw new Error('Alasan perubahan minimal 10 karakter.');
    }

    const existingForRule = state.ruleChangeRequests.filter((r) => r.ruleId === rule.id);
    const highestVersion = existingForRule.reduce(
      (max, r) => Math.max(max, r.status === 'APPROVED' ? r.proposedVersion : r.currentVersion),
      rule.version ?? 1,
    );
    const nowIso = new Date().toISOString();
    const created: DemoRuleChangeRequest = {
      id: createUniqueId('rcr'),
      ruleId: rule.id,
      ruleName: rule.name,
      currentVersion: highestVersion,
      proposedVersion: highestVersion + 1,
      proposedMinAmount: input.proposedMinAmount,
      proposedMaxAmount: input.proposedMaxAmount,
      summary: input.summary.trim(),
      reason: input.reason.trim(),
      makerId: actor.id,
      makerName: actor.name,
      makerRole: actor.title,
      status: 'PENDING',
      createdAt: nowIso,
    };

    const auditLog: AuditLog = {
      id: createUniqueId('aud'),
      submissionId: created.id,
      submissionNumber: `RULE v${created.proposedVersion}`,
      submissionTitle: created.ruleName,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.title,
      action: 'RULE_PROPOSED',
      oldStatus: null,
      newStatus: 'Pending',
      note: created.summary,
      timestamp: nowIso,
    };

    const nextRequests = [created, ...state.ruleChangeRequests];
    const nextLogs = [auditLog, ...state.auditLogs];
    set({ ruleChangeRequests: nextRequests, auditLogs: nextLogs });
    persistSlice({ ...state, ruleChangeRequests: nextRequests, auditLogs: nextLogs });
    get().pushToast({
      title: 'Usulan aturan diajukan',
      description: `Menunggu tinjauan Checker selain ${actor.name}.`,
      tone: 'info',
    });
    return created;
  },

  decideDemoRuleChangeRequest: (requestId, decision, note) => {
    const state = get();
    const actor = state.getActiveUser();
    const target = state.ruleChangeRequests.find((r) => r.id === requestId);
    if (!target || target.status !== 'PENDING') {
      throw new Error('Permintaan perubahan aturan yang menunggu tinjauan tidak ditemukan.');
    }
    if (!canDecideRuleChangeByUser(actor, target.makerId)) {
      if (actor.role !== 'approver') {
        throw new Error('Hanya peran Approver (Checker) yang dapat memutuskan perubahan aturan.');
      }
      throw new Error('Prinsip Maker-Checker: pembuat usulan tidak boleh menyetujui atau menolak usulannya sendiri.');
    }
    if (decision === 'REJECTED' && note.trim().length < 5) {
      throw new Error('Alasan penolakan wajib diisi minimal 5 karakter.');
    }

    const nowIso = new Date().toISOString();
    const updated: DemoRuleChangeRequest = {
      ...target,
      status: decision,
      checkerId: actor.id,
      checkerName: actor.name,
      decisionNote: note.trim() || 'Disetujui sesuai hasil tinjauan Checker.',
      decidedAt: nowIso,
    };

    const nextRules =
      decision === 'APPROVED'
        ? applyApprovedRuleChange(state.rules, updated, nowIso)
        : state.rules;

    const auditLog: AuditLog = {
      id: createUniqueId('aud'),
      submissionId: updated.id,
      submissionNumber: `RULE v${updated.proposedVersion}`,
      submissionTitle: updated.ruleName,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.title,
      action: decision === 'APPROVED' ? 'RULE_APPROVED' : 'RULE_REJECTED',
      oldStatus: 'Pending',
      newStatus: decision === 'APPROVED' ? 'Approved' : 'Rejected',
      note:
        decision === 'APPROVED'
          ? `${updated.decisionNote} (Diterapkan ke aturan aktif v${updated.proposedVersion}: Rp${updated.proposedMinAmount.toLocaleString('id-ID')} – Rp${updated.proposedMaxAmount.toLocaleString('id-ID')}).`
          : updated.decisionNote ?? '',
      timestamp: nowIso,
    };

    const nextRequests = state.ruleChangeRequests.map((r) => (r.id === requestId ? updated : r));
    const nextLogs = [auditLog, ...state.auditLogs];
    set({ ruleChangeRequests: nextRequests, rules: nextRules, auditLogs: nextLogs });
    persistSlice({ ...state, ruleChangeRequests: nextRequests, rules: nextRules, auditLogs: nextLogs });
    get().pushToast({
      title: decision === 'APPROVED' ? 'Perubahan aturan disetujui & diterapkan' : 'Perubahan aturan ditolak',
      description: `${updated.ruleName} (v${updated.proposedVersion})`,
      tone: decision === 'APPROVED' ? 'success' : 'danger',
    });
    return updated;
  },

  resetDemoData: () => {
    const fresh = localStoragePersistence.reset();
    set({
      submissions: fresh.submissions,
      auditLogs: fresh.auditLogs,
      notifications: fresh.notifications,
      rules: DEFAULT_APPROVAL_RULES,
      delegations: SEED_DEMO_DELEGATIONS,
      ruleChangeRequests: SEED_DEMO_RULE_CHANGES,
      activePersonaId: fresh.activePersonaId,
    });
    get().pushToast({
      title: 'Data demo berhasil direset',
      description: 'Seluruh pengajuan, delegasi, aturan, riwayat, dan notifikasi kembali ke kondisi awal.',
      tone: 'info',
    });
  },
}));
