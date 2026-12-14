import { create } from 'zustand';
import { canCancelSubmissionByUser, canCreateSubmission } from '../core/accessControl';
import { canUseDemoRoleSwitcher } from '../core/authConfig';
import { localStoragePersistence, SCHEMA_VERSION } from '../core/persistence';
import {
  cancelSubmissionRecord,
  createSubmissionRecord,
  createUniqueId,
  DEFAULT_APPROVAL_RULES,
  processStepApproval,
  processStepRejection,
  submitDraftSubmission,
} from '../core/routingEngine';
import { DEMO_PERSONAS, UNITS } from '../core/seedData';
import type {
  ApprovalRule,
  AuditLog,
  CreateSubmissionInput,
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
  toggleSidebarCollapsed: () => void;
  setMobileMenuOpen: (open: boolean) => void;
  setSearchModalOpen: (open: boolean) => void;
  setSettingsModalOpen: (open: boolean) => void;

  // Core workflow actions (delegate strictly to centralized routingEngine)
  createSubmission: (input: CreateSubmissionInput) => Submission;
  submitDraft: (submissionId: string) => Submission;
  approveSubmission: (submissionId: string, note?: string) => Submission;
  rejectSubmission: (submissionId: string, reason: string) => Submission;
  cancelSubmission: (submissionId: string, reason?: string) => Submission;

  // Notifications & Toasts
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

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
}) {
  localStoragePersistence.save({
    schemaVersion: SCHEMA_VERSION,
    submissions: state.submissions,
    auditLogs: state.auditLogs,
    notifications: state.notifications,
    activePersonaId: state.activePersonaId,
    lastUpdatedAt: new Date().toISOString(),
  });
}

export const useWorkspaceStore = create<WorkspaceStore>((set, get) => ({
  submissions: initialState.submissions,
  auditLogs: initialState.auditLogs,
  notifications: initialState.notifications,
  rules: DEFAULT_APPROVAL_RULES,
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
      throw new Error('Mode Juri bersifat read-only. Beralih ke peran Pemohon untuk membuat pengajuan.');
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
    });

    get().pushToast({
      title: input.saveAsDraft ? 'Draf berhasil disimpan' : 'Pengajuan berhasil dikirim',
      description: `${submission.submissionNumber} — ${submission.ruleName}`,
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
    const id = createUniqueId('toast');
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }].slice(-4) }));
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

  resetDemoData: () => {
    const fresh = localStoragePersistence.reset();
    set({
      submissions: fresh.submissions,
      auditLogs: fresh.auditLogs,
      notifications: fresh.notifications,
      activePersonaId: fresh.activePersonaId,
    });
    get().pushToast({
      title: 'Data demo berhasil direset',
      description: 'Seluruh pengajuan, riwayat, dan notifikasi kembali ke kondisi awal.',
      tone: 'info',
    });
  },
}));
