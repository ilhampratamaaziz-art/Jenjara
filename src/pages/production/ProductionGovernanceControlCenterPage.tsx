import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileDiff,
  History,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../core/auth/useAuth';
import { formatDateTimeID, formatRupiah } from '../../core/formatters';
import { supabaseClient } from '../../core/supabase';
import { PageTransition, StaggerItem } from '../../motion';
import { getDirectoryProfiles } from '../../services/profiles.service';
import {
  createRuleChangeRequest,
  decideRuleChangeRequest,
  listPublishedApprovalRulesWithSteps,
  listRuleChangeRequests,
  type ApprovalRuleRecord,
  type ApprovalRuleStepRecord,
  type RuleChangeRequestRecord,
} from '../../services/rule-governance.service';
import type { TypedSupabaseClient } from '../../services/serviceUtils';
import type { Json } from '../../types/database.types';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { GlassCard } from '../../components/ui/GlassCard';
import { Modal } from '../../components/ui/Modal';
import {
  createDraftFromRule,
  formatApproverLevelLabel,
  formatRuleChangeError,
  getGovernanceCapabilities,
  GOVERNANCE_APPROVER_LEVELS,
  parseProposedPayload,
  validateMakerProposal,
  type GovernanceApproverLevel,
  type MakerProposalDraft,
  type ProposedRulePayload,
} from './governancePolicyUtils';

type CenterTab = 'overview' | 'maker' | 'checker' | 'history';
type PublishedRuleWithSteps = ApprovalRuleRecord & { steps: ApprovalRuleStepRecord[] };

const STATUS_BADGE_MAP: Record<string, { label: string; className: string }> = {
  PENDING_CHECKER: {
    label: 'Menunggu Checker',
    className: 'bg-[#2B2316] text-warning-deep border-[#5E4B2C]',
  },
  APPROVED: {
    label: 'Disetujui',
    className: 'bg-[#17281F] text-success-deep border-[#2E5440]',
  },
  REJECTED: {
    label: 'Ditolak',
    className: 'bg-[#2A1717] text-danger-deep border-[#5C2B2A]',
  },
  CANCELLED: {
    label: 'Dibatalkan',
    className: 'bg-surface-soft text-ink-muted border-border-strong',
  },
};

function getStatusBadge(status: string) {
  return (
    STATUS_BADGE_MAP[status] ?? {
      label: status,
      className: 'bg-surface-soft text-ink-muted border-border-soft',
    }
  );
}

function formatRange(minAmount: number, maxAmount: number | null): string {
  if (maxAmount === null) return `>= ${formatRupiah(minAmount)} (Tanpa batas atas)`;
  return `${formatRupiah(minAmount)} – ${formatRupiah(maxAmount)}`;
}

function resolveActorLabel(userId: string | null, directory: Record<string, string>): string {
  if (!userId) return '-';
  return directory[userId] ?? userId;
}

function RuleDiffComparison({
  originalRule,
  proposed,
  effectiveFrom,
}: {
  originalRule: PublishedRuleWithSteps | null;
  proposed: ProposedRulePayload;
  effectiveFrom?: string;
}) {
  const maxStepLen = Math.max(originalRule?.steps.length ?? 0, proposed.steps.length);
  const origSteps = [...(originalRule?.steps ?? [])].sort((a, b) => a.stepOrder - b.stepOrder);
  const propSteps = [...proposed.steps].sort((a, b) => a.step_order - b.step_order);

  const amountChanged =
    !originalRule ||
    originalRule.minAmount !== proposed.min_amount ||
    originalRule.maxAmount !== proposed.max_amount;
  const nameChanged = !originalRule || originalRule.name !== proposed.name;
  const descChanged = !originalRule || originalRule.description !== proposed.description;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
            Versi Resmi Saat Ini {originalRule ? `(v${originalRule.version})` : '(Belum ada)'}
          </div>
          {originalRule ? (
            <div className="space-y-1.5 text-xs">
              <div className="font-semibold text-ink">{originalRule.name}</div>
              <p className="text-ink-muted leading-relaxed">{originalRule.description}</p>
              <div className="pt-1 text-ink tabular-nums">
                Nominal: <strong>{formatRange(originalRule.minAmount, originalRule.maxAmount)}</strong>
              </div>
              <div className="text-ink-muted">
                Efektif: {formatDateTimeID(originalRule.effectiveFrom)}
              </div>
            </div>
          ) : (
            <p className="text-xs text-ink-muted">
              Tidak ditemukan versi aktif resmi yang cocok di daftar kebijakan.
            </p>
          )}
        </div>

        <div className="rounded-xl bg-[#211E17] border border-primary/45 p-3.5 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-primary-deep">
            Usulan Baru {nameChanged || descChanged || amountChanged ? '• Ada perubahan' : ''}
          </div>
          <div className="space-y-1.5 text-xs">
            <div className={`font-semibold ${nameChanged ? 'text-primary-deep' : 'text-ink'}`}>
              {proposed.name}
            </div>
            <p className={`leading-relaxed ${descChanged ? 'text-ink' : 'text-ink-muted'}`}>
              {proposed.description}
            </p>
            <div className={`pt-1 tabular-nums ${amountChanged ? 'text-primary-deep' : 'text-ink'}`}>
              Nominal: <strong>{formatRange(proposed.min_amount, proposed.max_amount)}</strong>
            </div>
            {effectiveFrom && (
              <div className="text-ink-muted">
                Efektif: {formatDateTimeID(effectiveFrom)}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border-soft bg-surface-soft p-3.5 space-y-2.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
          Perbandingan Tahapan Persetujuan ({origSteps.length} → {propSteps.length} tahap)
        </div>
        <div className="space-y-2">
          {Array.from({ length: maxStepLen }).map((_, idx) => {
            const orig = origSteps[idx];
            const prop = propSteps[idx];
            const isAdded = !orig && Boolean(prop);
            const isRemoved = Boolean(orig) && !prop;
            const isChanged =
              Boolean(orig && prop) &&
              (orig.approverLevel !== prop.approver_level ||
                orig.roleLabel !== prop.role_label ||
                orig.subtitle !== prop.subtitle ||
                (orig.defaultApproverId ?? null) !== (prop.default_approver_id ?? null));

            return (
              <div
                key={idx}
                className={`grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg p-2.5 border text-xs ${
                  isAdded
                    ? 'bg-[#17281F]/60 border-[#2E5440]'
                    : isRemoved
                      ? 'bg-[#2A1717]/60 border-[#5C2B2A]'
                      : isChanged
                        ? 'bg-[#2B2316]/60 border-[#5E4B2C]'
                        : 'bg-surface border-border-soft'
                }`}
              >
                <div className="min-w-0">
                  {orig ? (
                    <>
                      <div className="font-semibold text-ink">
                        {orig.stepOrder}. {orig.roleLabel}
                      </div>
                      <div className="text-[11px] text-ink-muted">
                        {formatApproverLevelLabel(orig.approverLevel)} • {orig.subtitle}
                      </div>
                    </>
                  ) : (
                    <span className="text-[11px] text-ink-subtle italic">Tidak ada</span>
                  )}
                </div>
                <ArrowRight className="hidden md:block w-3.5 h-3.5 text-ink-subtle shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  {prop ? (
                    <>
                      <div className="font-semibold text-ink">
                        {prop.step_order}. {prop.role_label}
                        {isAdded && (
                          <span className="ml-1.5 text-[10px] font-bold text-success-deep">BARU</span>
                        )}
                        {isChanged && (
                          <span className="ml-1.5 text-[10px] font-bold text-warning-deep">UBAH</span>
                        )}
                      </div>
                      <div className="text-[11px] text-ink-muted">
                        {formatApproverLevelLabel(prop.approver_level)} • {prop.subtitle}
                      </div>
                    </>
                  ) : (
                    <span className="text-[11px] font-bold text-danger-deep">DIHAPUS</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ProductionGovernanceControlCenterPage() {
  const { context } = useAuth();
  const capabilities = useMemo(
    () => getGovernanceCapabilities(context?.roleAssignments ?? []),
    [context?.roleAssignments],
  );

  const [tab, setTab] = useState<CenterTab>('overview');
  const [rules, setRules] = useState<PublishedRuleWithSteps[]>([]);
  const [requests, setRequests] = useState<RuleChangeRequestRecord[]>([]);
  const [directory, setDirectory] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  // Maker workspace state
  const [selectedRuleId, setSelectedRuleId] = useState<string>('');
  const [draft, setDraft] = useState<MakerProposalDraft | null>(null);
  const [makerErrors, setMakerErrors] = useState<Record<string, string>>({});
  const [reviewingProposal, setReviewingProposal] = useState<{
    payload: ProposedRulePayload;
    effectiveFromIso: string;
  } | null>(null);
  const [submittingProposal, setSubmittingProposal] = useState(false);
  const submitLockRef = useRef(false);

  // Checker workspace state
  const [decisionTarget, setDecisionTarget] = useState<{
    request: RuleChangeRequestRecord;
    decision: 'APPROVE' | 'REJECT';
  } | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [deciding, setDeciding] = useState(false);
  const decisionLockRef = useRef(false);

  // History filter
  const [historyFilter, setHistoryFilter] = useState<string>('ALL');

  const client = supabaseClient as TypedSupabaseClient | null;

  const loadData = useCallback(async () => {
    if (!capabilities.canViewGovernance) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const [publishedRules, changeRequests] = await Promise.all([
        listPublishedApprovalRulesWithSteps(client),
        listRuleChangeRequests(client),
      ]);
      setRules(publishedRules);
      setRequests(changeRequests);

      // Best-effort non-email directory resolution for Maker/Checker display names.
      try {
        const profiles = await getDirectoryProfiles(client);
        const map: Record<string, string> = {};
        for (const p of profiles) {
          map[p.id] = p.fullName;
        }
        setDirectory(map);
      } catch {
        setDirectory({});
      }

      if (publishedRules.length > 0 && !selectedRuleId) {
        setSelectedRuleId(publishedRules[0].id);
        setDraft(createDraftFromRule(publishedRules[0]));
      }
    } catch (err) {
      setLoadError(formatRuleChangeError(err, 'Gagal memuat data Governance Control Center.'));
    } finally {
      setLoading(false);
    }
  }, [capabilities.canViewGovernance, client, selectedRuleId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const rulesByCode = useMemo(() => {
    const map: Record<string, PublishedRuleWithSteps> = {};
    for (const r of rules) {
      map[r.ruleCode] = r;
    }
    return map;
  }, [rules]);

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === 'PENDING_CHECKER'),
    [requests],
  );

  const pendingCodes = useMemo(
    () => new Set(pendingRequests.map((r) => r.targetRuleCode)),
    [pendingRequests],
  );

  const filteredHistory = useMemo(
    () =>
      historyFilter === 'ALL'
        ? requests
        : requests.filter((r) => r.status === historyFilter),
    [requests, historyFilter],
  );

  const selectedOriginalRule = useMemo(
    () => rules.find((r) => r.id === selectedRuleId) ?? null,
    [rules, selectedRuleId],
  );

  const handleSelectRuleForMaker = (ruleId: string) => {
    setSelectedRuleId(ruleId);
    setMakerErrors({});
    setReviewingProposal(null);
    setActionBanner(null);
    const target = rules.find((r) => r.id === ruleId);
    if (target) {
      setDraft(createDraftFromRule(target));
    }
  };

  const handleStartProposalFromOverview = (rule: PublishedRuleWithSteps) => {
    setSelectedRuleId(rule.id);
    setDraft(createDraftFromRule(rule));
    setMakerErrors({});
    setReviewingProposal(null);
    setActionBanner(null);
    setTab('maker');
  };

  const handleAddStep = () => {
    if (!draft || draft.steps.length >= 8) return;
    setDraft({
      ...draft,
      steps: [
        ...draft.steps,
        {
          approverLevel: 'manajer',
          roleLabel: 'Manajer',
          subtitle: 'Tinjauan lanjutan',
          defaultApproverId: '',
        },
      ],
    });
  };

  const handleRemoveStep = (idx: number) => {
    if (!draft || draft.steps.length <= 1) return;
    setDraft({
      ...draft,
      steps: draft.steps.filter((_, i) => i !== idx),
    });
  };

  const handleMoveStep = (idx: number, direction: -1 | 1) => {
    if (!draft) return;
    const nextIdx = idx + direction;
    if (nextIdx < 0 || nextIdx >= draft.steps.length) return;
    const copy = [...draft.steps];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    setDraft({ ...draft, steps: copy });
  };

  const handleUpdateStep = (
    idx: number,
    patch: Partial<MakerProposalDraft['steps'][number]>,
  ) => {
    if (!draft) return;
    const copy = draft.steps.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    setDraft({ ...draft, steps: copy });
  };

  const handleReviewProposal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setActionBanner(null);
    const result = validateMakerProposal(draft);
    if (!result.valid || !result.payload || !result.effectiveFromIso) {
      setMakerErrors(result.errors);
      return;
    }
    if (pendingCodes.has(draft.targetRuleCode.trim())) {
      setMakerErrors({
        targetRuleCode:
          'Sudah ada usulan berstatus Menunggu Checker untuk kode aturan ini. Tunggu keputusan Checker terlebih dahulu.',
      });
      return;
    }
    setMakerErrors({});
    setReviewingProposal({
      payload: result.payload,
      effectiveFromIso: result.effectiveFromIso,
    });
  };

  const handleSubmitProposal = async () => {
    if (!draft || !reviewingProposal || submitLockRef.current || submittingProposal) return;
    submitLockRef.current = true;
    setSubmittingProposal(true);
    setActionBanner(null);
    try {
      const requestId = await createRuleChangeRequest(client, {
        targetRuleCode: draft.targetRuleCode.trim(),
        proposedVersion: draft.proposedVersion,
        payload: reviewingProposal.payload as unknown as Json,
        effectiveFrom: reviewingProposal.effectiveFromIso,
        changeReason: draft.changeReason.trim(),
      });
      setActionBanner({
        tone: 'success',
        message: `Usulan perubahan ${draft.targetRuleCode} v${draft.proposedVersion} berhasil dikirim untuk tinjauan Checker (ID: ${requestId}).`,
      });
      setReviewingProposal(null);
      setDraft({ ...draft, changeReason: '' });
      await loadData();
      setTab('history');
    } catch (err) {
      setActionBanner({
        tone: 'error',
        message: formatRuleChangeError(err, 'Gagal mengirim usulan perubahan aturan.'),
      });
    } finally {
      submitLockRef.current = false;
      setSubmittingProposal(false);
    }
  };

  const openDecisionModal = (
    request: RuleChangeRequestRecord,
    decision: 'APPROVE' | 'REJECT',
  ) => {
    setDecisionTarget({ request, decision });
    setDecisionNote('');
    setDecisionError(null);
  };

  const handleConfirmDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionTarget || decisionLockRef.current || deciding) return;
    const trimmedNote = decisionNote.trim();
    if (trimmedNote.length < 5) {
      setDecisionError('Catatan keputusan Checker wajib minimal 5 karakter.');
      return;
    }

    decisionLockRef.current = true;
    setDeciding(true);
    setDecisionError(null);
    setActionBanner(null);
    try {
      await decideRuleChangeRequest(client, {
        requestId: decisionTarget.request.id,
        decision: decisionTarget.decision,
        decisionNote: trimmedNote,
      });
      const actionLabel = decisionTarget.decision === 'APPROVE' ? 'disetujui' : 'ditolak';
      setActionBanner({
        tone: 'success',
        message: `Usulan ${decisionTarget.request.targetRuleCode} v${decisionTarget.request.proposedVersion} berhasil ${actionLabel}.`,
      });
      setDecisionTarget(null);
      setDecisionNote('');
      await loadData();
    } catch (err) {
      setDecisionError(
        formatRuleChangeError(err, 'Gagal memproses keputusan perubahan aturan.'),
      );
    } finally {
      decisionLockRef.current = false;
      setDeciding(false);
    }
  };

  // Explicit access-denied state for unauthorized roles
  if (!capabilities.canViewGovernance) {
    return (
      <PageTransition>
        <GlassCard variant="elevated" padding="lg" className="max-w-2xl mx-auto text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#2A1717] border border-[#5C2B2A] text-danger-deep flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-xl font-bold text-ink">Akses Ditolak</h1>
            <p className="text-sm text-ink-muted leading-relaxed">
              Halaman Governance Control Center hanya dapat diakses oleh pengguna dengan peran{' '}
              <strong className="text-ink">Business Policy Admin</strong> (Maker/Checker) atau{' '}
              <strong className="text-ink">Compliance Auditor</strong> (baca saja). Penegakan
              otorisasi tetap dilakukan secara otoritatif oleh Supabase RLS dan RPC di server.
            </p>
          </div>
        </GlassCard>
      </PageTransition>
    );
  }

  return (
    <PageTransition className="space-y-5">
      {/* 1. Heading & Active Capability Badges */}
      <StaggerItem className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0 space-y-1.5">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em] leading-tight">
            Governance Control Center
          </h1>
          <p className="text-sm text-ink-muted leading-relaxed">
            Pengelolaan kebijakan persetujuan resmi produksi melalui alur Maker-Checker.
          </p>
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {capabilities.isMaker && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#2B2316] text-primary-deep border border-primary/45">
                <FileDiff className="w-3 h-3" aria-hidden="true" />
                Kapabilitas Maker
              </span>
            )}
            {capabilities.isChecker && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#17281F] text-success-deep border border-[#2E5440]">
                <ClipboardCheck className="w-3 h-3" aria-hidden="true" />
                Kapabilitas Checker
              </span>
            )}
            {capabilities.isAuditor && !capabilities.isMaker && !capabilities.isChecker && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-surface-soft text-ink-muted border border-border-strong">
                <Lock className="w-3 h-3" aria-hidden="true" />
                Auditor (Read-Only)
              </span>
            )}
            {capabilities.isPolicyAdmin && !capabilities.isMaker && !capabilities.isChecker && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-surface-soft text-ink-muted border border-border-strong">
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                Policy Admin (Tanpa Kapabilitas Maker/Checker)
              </span>
            )}
          </div>
        </div>

        <Button
          variant="secondary"
          disabled={loading}
          leftIcon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
          onClick={() => void loadData()}
          className="shrink-0"
        >
          Muat Ulang
        </Button>
      </StaggerItem>

      {/* Feedback Banner */}
      {actionBanner && (
        <StaggerItem>
          <div
            role={actionBanner.tone === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-2.5 rounded-2xl border p-4 text-xs sm:text-sm ${
              actionBanner.tone === 'success'
                ? 'bg-[#17281F] border-[#2E5440] text-success-deep'
                : 'bg-[#2A1717] border-[#5C2B2A] text-danger-deep'
            }`}
          >
            {actionBanner.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{actionBanner.message}</span>
          </div>
        </StaggerItem>
      )}

      {loadError && (
        <StaggerItem>
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl bg-[#2A1717] border border-[#5C2B2A] p-4 text-xs sm:text-sm text-danger-deep"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
        </StaggerItem>
      )}

      {/* 2. Tabs */}
      <StaggerItem>
        <div
          role="tablist"
          aria-label="Navigasi Governance Control Center"
          className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-surface-soft border border-border-soft p-1.5"
        >
          {[
            { id: 'overview' as CenterTab, label: `Kebijakan Resmi (${rules.length})`, icon: ShieldCheck, show: true },
            { id: 'maker' as CenterTab, label: 'Workspace Maker', icon: FileDiff, show: capabilities.isMaker },
            {
              id: 'checker' as CenterTab,
              label: `Workspace Checker (${pendingRequests.length})`,
              icon: ClipboardCheck,
              show: capabilities.isChecker,
            },
            { id: 'history' as CenterTab, label: `Riwayat Perubahan (${requests.length})`, icon: History, show: true },
          ]
            .filter((t) => t.show)
            .map((t) => {
              const active = tab === t.id;
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t.id)}
                  className={`min-h-10 px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-primary text-canvas shadow-xs'
                      : 'text-ink-muted hover:text-ink hover:bg-surface-hover'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.label}</span>
                </button>
              );
            })}
        </div>
      </StaggerItem>

      {/* 3. Loading */}
      {loading && (
        <StaggerItem>
          <GlassCard variant="elevated" padding="lg" className="text-center text-sm text-ink-muted">
            Memuat kebijakan resmi dan permintaan perubahan dari server...
          </GlassCard>
        </StaggerItem>
      )}

      {/* TAB A: Approval Policy Overview */}
      {!loading && tab === 'overview' && (
        <StaggerItem>
          {rules.length === 0 ? (
            <EmptyState
              icon={<ShieldCheck className="w-7 h-7" />}
              title="Belum ada kebijakan persetujuan resmi"
              description="Server belum memiliki aturan persetujuan aktif non-demo (is_active = true, is_demo_assumption = false)."
            />
          ) : (
            <div className="space-y-4">
              {rules.map((rule) => {
                const hasPending = pendingCodes.has(rule.ruleCode);
                const sortedSteps = [...rule.steps].sort((a, b) => a.stepOrder - b.stepOrder);
                return (
                  <GlassCard key={rule.id} variant="elevated" padding="md" className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-base font-bold text-ink">
                            {rule.name}
                          </h2>
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-surface-soft text-primary-deep border border-border-strong">
                            {rule.ruleCode}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-powder text-primary-deep border border-primary/40">
                            v{rule.version}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#17281F] text-success-deep border border-[#2E5440]">
                            Resmi • Aktif
                          </span>
                          {hasPending && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#2B2316] text-warning-deep border border-[#5E4B2C]">
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              Ada Usulan Pending
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                          {rule.description}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted pt-0.5 tabular-nums">
                          <span>
                            Rentang nominal:{' '}
                            <strong className="text-ink">
                              {formatRange(rule.minAmount, rule.maxAmount)}
                            </strong>
                          </span>
                          <span>
                            Efektif: <strong className="text-ink">{formatDateTimeID(rule.effectiveFrom)}</strong>
                          </span>
                        </div>
                      </div>

                      {capabilities.isMaker && (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={hasPending}
                          onClick={() => handleStartProposalFromOverview(rule)}
                          className="shrink-0 min-h-10 sm:min-h-9"
                        >
                          {hasPending ? 'Usulan Sedang Ditinjau' : 'Ajukan Versi Baru'}
                        </Button>
                      )}
                    </div>

                    <div className="border-t border-border-soft pt-3.5 space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                        Urutan Tahapan Persetujuan ({sortedSteps.length})
                      </div>
                      {sortedSteps.length === 0 ? (
                        <p className="text-xs text-ink-muted">Belum ada tahapan yang dikonfigurasi.</p>
                      ) : (
                        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {sortedSteps.map((step) => (
                            <li
                              key={step.id}
                              className="rounded-xl bg-surface-soft border border-border-soft px-3.5 py-2.5 text-xs"
                            >
                              <div className="flex items-center gap-2 font-semibold text-ink">
                                <span className="w-5 h-5 rounded-full bg-powder text-primary-deep border border-primary/40 text-[10px] font-bold flex items-center justify-center shrink-0">
                                  {step.stepOrder}
                                </span>
                                <span className="truncate">{step.roleLabel}</span>
                              </div>
                              <div className="text-[11px] text-ink-muted mt-1 pl-7">
                                {formatApproverLevelLabel(step.approverLevel)} — {step.subtitle}
                              </div>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  </GlassCard>
                );
              })}
            </div>
          )}
        </StaggerItem>
      )}

      {/* TAB B: Maker Workspace */}
      {!loading && tab === 'maker' && capabilities.isMaker && (
        <StaggerItem>
          {rules.length === 0 || !draft ? (
            <EmptyState
              icon={<FileDiff className="w-7 h-7" />}
              title="Tidak ada aturan resmi yang dapat diusulkan"
              description="Usulan versi baru membutuhkan aturan resmi aktif sebagai basis di server."
            />
          ) : (
            <GlassCard variant="elevated" padding="lg" className="space-y-5">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-ink">
                  {reviewingProposal ? 'Pratinjau & Konfirmasi Usulan' : 'Buat Usulan Perubahan Aturan'}
                </h2>
                <p className="text-xs sm:text-sm text-ink-muted">
                  Usulan akan dikirim melalui RPC resmi berstatus <strong className="text-ink">PENDING_CHECKER</strong> dan tidak berlaku sampai disetujui oleh Checker independen.
                </p>
              </div>

              {reviewingProposal ? (
                <div className="space-y-4">
                  <RuleDiffComparison
                    originalRule={selectedOriginalRule}
                    proposed={reviewingProposal.payload}
                    effectiveFrom={reviewingProposal.effectiveFromIso}
                  />

                  <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5 text-xs space-y-1">
                    <div className="font-semibold text-ink">
                      Target: <span className="font-mono text-primary-deep">{draft.targetRuleCode}</span> • v{draft.proposedVersion}
                    </div>
                    <div className="text-ink-muted">
                      Justifikasi: <span className="text-ink">{draft.changeReason.trim()}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                    <Button
                      variant="secondary"
                      disabled={submittingProposal}
                      onClick={() => setReviewingProposal(null)}
                    >
                      Kembali Ubah
                    </Button>
                    <Button
                      variant="primary"
                      disabled={submittingProposal}
                      onClick={() => void handleSubmitProposal()}
                    >
                      {submittingProposal ? 'Mengirim Usulan...' : 'Kirim ke Checker'}
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleReviewProposal} className="space-y-5" noValidate>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                      <label htmlFor="gcc-select-rule" className="block text-xs font-semibold text-ink mb-1.5">
                        Pilih Aturan Dasar
                      </label>
                      <select
                        id="gcc-select-rule"
                        value={selectedRuleId}
                        onChange={(e) => handleSelectRuleForMaker(e.target.value)}
                        className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink"
                      >
                        {rules.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.ruleCode} — {r.name} (v{r.version})
                          </option>
                        ))}
                      </select>
                      {makerErrors.targetRuleCode && (
                        <p className="mt-1 text-xs text-danger-deep">{makerErrors.targetRuleCode}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="gcc-proposed-version" className="block text-xs font-semibold text-ink mb-1.5">
                        Versi Usulan
                      </label>
                      <input
                        id="gcc-proposed-version"
                        type="number"
                        readOnly
                        value={draft.proposedVersion}
                        className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink-muted tabular-nums"
                      />
                    </div>
                  </div>

                  {pendingCodes.has(draft.targetRuleCode) && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl bg-[#2B2316] border border-[#5E4B2C] p-3 text-xs text-warning-deep"
                    >
                      <Clock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Kode aturan <strong>{draft.targetRuleCode}</strong> sudah memiliki usulan
                        berstatus Menunggu Checker. Pengajuan baru akan ditolak server hingga usulan tersebut diputuskan.
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="gcc-name" className="block text-xs font-semibold text-ink mb-1.5">
                        Nama Aturan
                      </label>
                      <input
                        id="gcc-name"
                        type="text"
                        value={draft.name}
                        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                        className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink"
                        aria-invalid={Boolean(makerErrors.name)}
                      />
                      {makerErrors.name && (
                        <p className="mt-1 text-xs text-danger-deep">{makerErrors.name}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="gcc-effective" className="block text-xs font-semibold text-ink mb-1.5">
                        Tanggal Efektif (Masa Mendatang)
                      </label>
                      <input
                        id="gcc-effective"
                        type="datetime-local"
                        value={draft.effectiveFromLocal}
                        onChange={(e) => setDraft({ ...draft, effectiveFromLocal: e.target.value })}
                        className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink"
                        aria-invalid={Boolean(makerErrors.effectiveFrom)}
                      />
                      {makerErrors.effectiveFrom && (
                        <p className="mt-1 text-xs text-danger-deep">{makerErrors.effectiveFrom}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="gcc-desc" className="block text-xs font-semibold text-ink mb-1.5">
                      Deskripsi Aturan
                    </label>
                    <textarea
                      id="gcc-desc"
                      rows={2}
                      value={draft.description}
                      onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                      className="glass-input w-full p-3 rounded-xl text-sm text-ink"
                      aria-invalid={Boolean(makerErrors.description)}
                    />
                    {makerErrors.description && (
                      <p className="mt-1 text-xs text-danger-deep">{makerErrors.description}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="gcc-min" className="block text-xs font-semibold text-ink mb-1.5">
                        Batas Bawah Nominal (IDR)
                      </label>
                      <input
                        id="gcc-min"
                        type="text"
                        inputMode="decimal"
                        value={draft.minAmountInput}
                        onChange={(e) => setDraft({ ...draft, minAmountInput: e.target.value })}
                        className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink tabular-nums"
                        aria-invalid={Boolean(makerErrors.minAmount)}
                      />
                      {makerErrors.minAmount && (
                        <p className="mt-1 text-xs text-danger-deep">{makerErrors.minAmount}</p>
                      )}
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="gcc-max" className="text-xs font-semibold text-ink">
                          Batas Atas Nominal (IDR)
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-xs text-ink-muted cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.noMaxAmount}
                            onChange={(e) =>
                              setDraft({ ...draft, noMaxAmount: e.target.checked })
                            }
                            className="accent-[#C5A46D]"
                          />
                          Tanpa batas atas
                        </label>
                      </div>
                      <input
                        id="gcc-max"
                        type="text"
                        inputMode="decimal"
                        disabled={draft.noMaxAmount}
                        value={draft.noMaxAmount ? '' : draft.maxAmountInput}
                        onChange={(e) => setDraft({ ...draft, maxAmountInput: e.target.value })}
                        placeholder={draft.noMaxAmount ? 'Tidak dibatasi' : 'Contoh: 7500000'}
                        className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink tabular-nums disabled:opacity-50"
                        aria-invalid={Boolean(makerErrors.maxAmount)}
                      />
                      {makerErrors.maxAmount && (
                        <p className="mt-1 text-xs text-danger-deep">{makerErrors.maxAmount}</p>
                      )}
                    </div>
                  </div>

                  {/* Approval Steps Editor */}
                  <div className="space-y-3 border-t border-border-soft pt-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-ink">
                          Tahapan Persetujuan ({draft.steps.length}/8)
                        </h3>
                        <p className="text-xs text-ink-muted">
                          Urutan tahap otomatis dinomori berurutan (1..{draft.steps.length}).
                        </p>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={draft.steps.length >= 8}
                        leftIcon={<Plus className="w-3.5 h-3.5" />}
                        onClick={handleAddStep}
                      >
                        Tambah Tahap
                      </Button>
                    </div>
                    {makerErrors.steps && (
                      <p className="text-xs text-danger-deep">{makerErrors.steps}</p>
                    )}

                    <div className="space-y-2.5">
                      {draft.steps.map((step, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl bg-surface-soft border border-border-soft p-3.5 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-primary-deep">
                              Tahap {idx + 1}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveStep(idx, -1)}
                                aria-label={`Pindahkan tahap ${idx + 1} ke atas`}
                                className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-hover disabled:opacity-35 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === draft.steps.length - 1}
                                onClick={() => handleMoveStep(idx, 1)}
                                aria-label={`Pindahkan tahap ${idx + 1} ke bawah`}
                                className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-hover disabled:opacity-35 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={draft.steps.length <= 1}
                                onClick={() => handleRemoveStep(idx)}
                                aria-label={`Hapus tahap ${idx + 1}`}
                                className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg text-danger-deep hover:bg-[#2A1717] disabled:opacity-35 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <label
                                htmlFor={`gcc-step-level-${idx}`}
                                className="block text-[11px] font-semibold text-ink-muted mb-1"
                              >
                                Level Penyetuju
                              </label>
                              <select
                                id={`gcc-step-level-${idx}`}
                                value={step.approverLevel}
                                onChange={(e) =>
                                  handleUpdateStep(idx, {
                                    approverLevel: e.target.value as GovernanceApproverLevel,
                                  })
                                }
                                className="glass-input w-full h-10 px-2.5 rounded-xl text-xs text-ink"
                              >
                                {GOVERNANCE_APPROVER_LEVELS.map((lvl) => (
                                  <option key={lvl.value} value={lvl.value}>
                                    {lvl.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label
                                htmlFor={`gcc-step-label-${idx}`}
                                className="block text-[11px] font-semibold text-ink-muted mb-1"
                              >
                                Label Peran
                              </label>
                              <input
                                id={`gcc-step-label-${idx}`}
                                type="text"
                                value={step.roleLabel}
                                onChange={(e) =>
                                  handleUpdateStep(idx, { roleLabel: e.target.value })
                                }
                                className="glass-input w-full h-10 px-3 rounded-xl text-xs text-ink"
                              />
                              {makerErrors[`step_${idx}_label`] && (
                                <p className="mt-1 text-[11px] text-danger-deep">
                                  {makerErrors[`step_${idx}_label`]}
                                </p>
                              )}
                            </div>
                            <div>
                              <label
                                htmlFor={`gcc-step-subtitle-${idx}`}
                                className="block text-[11px] font-semibold text-ink-muted mb-1"
                              >
                                Subjudul Tahap
                              </label>
                              <input
                                id={`gcc-step-subtitle-${idx}`}
                                type="text"
                                value={step.subtitle}
                                onChange={(e) =>
                                  handleUpdateStep(idx, { subtitle: e.target.value })
                                }
                                className="glass-input w-full h-10 px-3 rounded-xl text-xs text-ink"
                              />
                              {makerErrors[`step_${idx}_subtitle`] && (
                                <p className="mt-1 text-[11px] text-danger-deep">
                                  {makerErrors[`step_${idx}_subtitle`]}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Change Justification */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="gcc-reason" className="text-xs font-semibold text-ink">
                        Justifikasi Perubahan (Wajib)
                      </label>
                      <span className="text-[11px] text-ink-subtle tabular-nums">
                        {draft.changeReason.trim().length}/1000 (min. 10)
                      </span>
                    </div>
                    <textarea
                      id="gcc-reason"
                      rows={3}
                      value={draft.changeReason}
                      onChange={(e) => setDraft({ ...draft, changeReason: e.target.value })}
                      placeholder="Jelaskan dasar kebijakan atau kebutuhan bisnis perubahan aturan ini (minimal 10 karakter)..."
                      className="glass-input w-full p-3 rounded-xl text-sm text-ink"
                      aria-invalid={Boolean(makerErrors.changeReason)}
                    />
                    {makerErrors.changeReason && (
                      <p className="mt-1 text-xs text-danger-deep">{makerErrors.changeReason}</p>
                    )}
                  </div>

                  <div className="flex justify-end pt-1">
                    <Button type="submit" variant="primary">
                      Tinjau Perubahan
                    </Button>
                  </div>
                </form>
              )}
            </GlassCard>
          )}
        </StaggerItem>
      )}

      {/* TAB C: Checker Workspace */}
      {!loading && tab === 'checker' && capabilities.isChecker && (
        <StaggerItem>
          {pendingRequests.length === 0 ? (
            <EmptyState
              icon={<ClipboardCheck className="w-7 h-7" />}
              title="Tidak ada usulan menunggu tinjauan"
              description="Seluruh permintaan perubahan kebijakan berstatus PENDING_CHECKER telah selesai diputuskan."
            />
          ) : (
            <div className="space-y-4">
              {pendingRequests.map((req) => {
                const parsed = parseProposedPayload(req.proposedPayload);
                const originalRule = rulesByCode[req.targetRuleCode] ?? null;
                const isSelfMaker = req.makerId === context?.userId;

                return (
                  <GlassCard key={req.id} variant="elevated" padding="md" className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-primary-deep bg-surface-soft px-2 py-0.5 rounded-md border border-border-strong">
                            {req.targetRuleCode}
                          </span>
                          <span className="text-xs font-semibold text-ink">
                            v{req.proposedVersion}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getStatusBadge(req.status).className}`}
                          >
                            {getStatusBadge(req.status).label}
                          </span>
                        </div>
                        <div className="text-xs text-ink-muted">
                          Maker: <strong className="text-ink">{resolveActorLabel(req.makerId, directory)}</strong> • Diajukan {formatDateTimeID(req.createdAt)}
                        </div>
                        <div className="text-xs text-ink">
                          <strong>Justifikasi Maker:</strong> {req.changeReason}
                        </div>
                      </div>

                      {isSelfMaker ? (
                        <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#2B2316] border border-[#5E4B2C] px-3 py-2 text-xs font-semibold text-warning-deep shrink-0">
                          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Maker tidak dapat menyetujui usulannya sendiri</span>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <Button
                            variant="danger"
                            size="sm"
                            leftIcon={<XCircle className="w-4 h-4" />}
                            onClick={() => openDecisionModal(req, 'REJECT')}
                            className="min-h-10 sm:min-h-9"
                          >
                            Tolak
                          </Button>
                          <Button
                            variant="success"
                            size="sm"
                            leftIcon={<CheckCircle2 className="w-4 h-4" />}
                            onClick={() => openDecisionModal(req, 'APPROVE')}
                            className="min-h-10 sm:min-h-9"
                          >
                            Setujui
                          </Button>
                        </div>
                      )}
                    </div>

                    {parsed ? (
                      <RuleDiffComparison
                        originalRule={originalRule}
                        proposed={parsed}
                        effectiveFrom={req.effectiveFrom}
                      />
                    ) : (
                      <div className="rounded-xl bg-surface-soft border border-border-soft p-3 text-xs text-ink-muted">
                        Payload usulan tidak dapat diuraikan secara visual. Periksa data JSON pada server sebelum mengambil keputusan.
                      </div>
                    )}
                  </GlassCard>
                );
              })}
            </div>
          )}
        </StaggerItem>
      )}

      {/* TAB D: Change History */}
      {!loading && tab === 'history' && (
        <StaggerItem className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { value: 'ALL', label: 'Semua' },
              { value: 'PENDING_CHECKER', label: 'Menunggu Checker' },
              { value: 'APPROVED', label: 'Disetujui' },
              { value: 'REJECTED', label: 'Ditolak' },
              { value: 'CANCELLED', label: 'Dibatalkan' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setHistoryFilter(opt.value)}
                className={`min-h-10 sm:min-h-8 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  historyFilter === opt.value
                    ? 'bg-powder text-primary-deep border-primary/60'
                    : 'bg-surface-soft text-ink-muted border-border-soft hover:text-ink hover:bg-surface-hover'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {filteredHistory.length === 0 ? (
            <EmptyState
              icon={<History className="w-7 h-7" />}
              title="Belum ada riwayat perubahan"
              description="Tidak ditemukan permintaan perubahan aturan pada filter status ini."
            />
          ) : (
            <GlassCard variant="elevated" padding="none" className="overflow-hidden">
              <div
                tabIndex={0}
                role="region"
                aria-label="Tabel riwayat perubahan kebijakan persetujuan"
                className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-soft border-b border-border-soft text-xs font-medium text-ink-subtle">
                      <th className="py-3 px-4">Aturan &amp; Versi</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Maker</th>
                      <th className="py-3 px-4">Checker</th>
                      <th className="py-3 px-4">Waktu Dibuat</th>
                      <th className="py-3 px-4">Waktu Keputusan</th>
                      <th className="py-3 px-4">Catatan Keputusan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-soft text-xs">
                    {filteredHistory.map((req) => {
                      const badge = getStatusBadge(req.status);
                      return (
                        <tr key={req.id} className="hover:bg-surface-hover transition-colors">
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-mono font-bold text-primary-deep">
                              {req.targetRuleCode}
                            </div>
                            <div className="text-[11px] text-ink-muted">v{req.proposedVersion}</div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-ink">
                            {resolveActorLabel(req.makerId, directory)}
                          </td>
                          <td className="py-3 px-4 text-ink-muted">
                            {resolveActorLabel(req.checkerId, directory)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-ink-muted tabular-nums">
                            {formatDateTimeID(req.createdAt)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-ink-muted tabular-nums">
                            {req.decidedAt ? formatDateTimeID(req.decidedAt) : '-'}
                          </td>
                          <td className="py-3 px-4 text-ink-muted max-w-64">
                            {req.decisionNote ? req.decisionNote : '-'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          )}
        </StaggerItem>
      )}

      {/* Checker Decision Modal */}
      <Modal
        open={Boolean(decisionTarget)}
        onClose={() => {
          if (!deciding) setDecisionTarget(null);
        }}
        title={
          decisionTarget?.decision === 'APPROVE'
            ? `Setujui Usulan ${decisionTarget.request.targetRuleCode} v${decisionTarget.request.proposedVersion}`
            : `Tolak Usulan ${decisionTarget?.request.targetRuleCode ?? ''} v${decisionTarget?.request.proposedVersion ?? ''}`
        }
        description="Keputusan ini akan dicatat permanen oleh server dan tidak dapat dibatalkan."
      >
        <form onSubmit={(e) => void handleConfirmDecision(e)} className="space-y-4">
          {decisionError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-[#2A1717] border border-[#5C2B2A] p-3 text-xs text-danger-deep"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{decisionError}</span>
            </div>
          )}

          <div>
            <label htmlFor="gcc-decision-note" className="block text-xs font-semibold text-ink mb-1.5">
              Catatan Keputusan Checker (Wajib, minimal 5 karakter)
            </label>
            <textarea
              id="gcc-decision-note"
              rows={3}
              value={decisionNote}
              onChange={(e) => setDecisionNote(e.target.value)}
              placeholder={
                decisionTarget?.decision === 'APPROVE'
                  ? 'Contoh: Disetujui sesuai kebijakan anggaran dan tata kelola tahun berjalan.'
                  : 'Contoh: Ditolak karena batas nominal tahap kedua perlu peninjauan ulang.'
              }
              className="glass-input w-full p-3 rounded-xl text-sm text-ink"
              aria-invalid={Boolean(decisionError)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              variant="secondary"
              disabled={deciding}
              onClick={() => setDecisionTarget(null)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant={decisionTarget?.decision === 'APPROVE' ? 'success' : 'danger'}
              disabled={deciding}
            >
              {deciding
                ? 'Memproses...'
                : decisionTarget?.decision === 'APPROVE'
                  ? 'Konfirmasi Setujui'
                  : 'Konfirmasi Tolak'}
            </Button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
}
