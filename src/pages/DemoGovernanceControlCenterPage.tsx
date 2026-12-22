import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  FileDiff,
  History,
  Info,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { canDecideRuleChangeByUser, canProposeRuleChangeByUser } from '../core/accessControl';
import { formatDateTimeID, formatRupiah } from '../core/formatters';
import type { ApprovalRule, DemoRuleChangeRequest } from '../core/types';
import { PageTransition, StaggerItem } from '../motion';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { GlassCard } from '../components/ui/GlassCard';
import { Modal } from '../components/ui/Modal';

type DemoGovTab = 'policies' | 'maker' | 'checker' | 'history';

const MAKER_PERSONA_ID = 'usr-ku-01'; // Dr. Andi Saputra (Kepala Unit)
const CHECKER_PERSONA_ID = 'usr-dir-01'; // Ir. Hendra Wijaya (Direktur)

function formatRuleRange(minAmount: number, maxAmount: number | null): string {
  if (maxAmount === null) return `>= ${formatRupiah(minAmount)} (Tanpa batas atas)`;
  return `${formatRupiah(minAmount)} – < ${formatRupiah(maxAmount)}`;
}

function getRequestStatusMeta(status: DemoRuleChangeRequest['status']) {
  if (status === 'APPROVED') {
    return {
      label: 'Disetujui',
      className: 'bg-[#17281F] text-success-deep border-[#2E5440]',
    };
  }
  if (status === 'REJECTED') {
    return {
      label: 'Ditolak',
      className: 'bg-[#2A1717] text-danger-deep border-[#5C2B2A]',
    };
  }
  return {
    label: 'Menunggu Checker',
    className: 'bg-[#2B2316] text-warning-deep border-[#5E4B2C]',
  };
}

function getRuleCategoryLabel(rule: ApprovalRule): string {
  if (rule.steps.length === 1) return 'Operasional Kecil';
  if (rule.steps.length === 2) return 'Belanja Menengah';
  return 'Strategis / Bernilai Tinggi';
}

function PolicyComparisonCard({
  originalRule,
  proposedMin,
  proposedMax,
  summary,
}: {
  originalRule: ApprovalRule | undefined;
  proposedMin: number;
  proposedMax: number;
  summary: string;
}) {
  const minChanged = originalRule ? originalRule.minAmount !== proposedMin : true;
  const maxChanged = originalRule ? (originalRule.maxAmount ?? null) !== proposedMax : true;

  return (
    <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-stretch gap-2.5">
      <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5 text-xs space-y-1.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
          Kebijakan Saat Ini {originalRule ? `(v${originalRule.version ?? 1})` : ''}
        </div>
        {originalRule ? (
          <>
            <div className="font-semibold text-ink">{originalRule.name}</div>
            <div className="text-ink-muted tabular-nums">
              Nominal: <strong className="text-ink">{formatRuleRange(originalRule.minAmount, originalRule.maxAmount)}</strong>
            </div>
            <div className="text-[11px] text-ink-subtle">
              Jalur: {originalRule.steps.map((s) => s.label).join(' → ')}
            </div>
          </>
        ) : (
          <div className="text-ink-muted">Aturan tidak ditemukan.</div>
        )}
      </div>

      <div className="hidden md:flex items-center justify-center">
        <ArrowRight className="w-4 h-4 text-primary-deep" aria-hidden="true" />
      </div>

      <div className="rounded-xl bg-[#211E17] border border-primary/45 p-3.5 text-xs space-y-1.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-primary-deep">
          Usulan Perubahan {minChanged || maxChanged ? '• Berubah' : ''}
        </div>
        <div className="font-semibold text-ink">{summary || originalRule?.name || '-'}</div>
        <div className="text-ink-muted tabular-nums">
          Nominal:{' '}
          <strong className="text-primary-deep">
            {formatRuleRange(proposedMin, proposedMax)}
          </strong>
        </div>
        {originalRule && (
          <div className="text-[11px] text-ink-subtle">
            Jalur: {originalRule.steps.map((s) => s.label).join(' → ')}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Demo Mode Governance Control Center.
 * 100% frontend simulation backed by `useWorkspaceStore` (Zustand + localStorage).
 * ZERO Supabase, ZERO RPC, ZERO database, ZERO backend calls.
 */
export function DemoGovernanceControlCenterPage() {
  const rules = useWorkspaceStore((s) => s.rules);
  const requests = useWorkspaceStore((s) => s.ruleChangeRequests);
  const auditLogs = useWorkspaceStore((s) => s.auditLogs);
  const activeUser = useWorkspaceStore((s) => s.getActiveUser());
  const setActivePersona = useWorkspaceStore((s) => s.setActivePersona);
  const createRequest = useWorkspaceStore((s) => s.createDemoRuleChangeRequest);
  const decideRequest = useWorkspaceStore((s) => s.decideDemoRuleChangeRequest);

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const tab: DemoGovTab =
    rawTab === 'maker' || rawTab === 'checker' || rawTab === 'history' ? rawTab : 'policies';
  const setTab = (next: DemoGovTab) => {
    const params = new URLSearchParams(searchParams);
    if (next === 'policies') params.delete('tab');
    else params.set('tab', next);
    setSearchParams(params, { replace: true });
  };
  const [selectedPolicy, setSelectedPolicy] = useState<ApprovalRule | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  // Maker form state
  const [ruleId, setRuleId] = useState(rules[1]?.id ?? rules[0]?.id ?? 'rule-tier-2');
  const [minInput, setMinInput] = useState(String(rules[1]?.minAmount ?? 1_000_000));
  const [maxInput, setMaxInput] = useState(String(rules[1]?.maxAmount ?? 7_500_000));
  const [summary, setSummary] = useState('');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Checker decision modal state
  const [decisionTarget, setDecisionTarget] = useState<{
    req: DemoRuleChangeRequest;
    decision: 'APPROVED' | 'REJECTED';
  } | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [decisionError, setDecisionError] = useState<string | null>(null);

  const canPropose = canProposeRuleChangeByUser(activeUser);
  const isMakerQuick = activeUser.id === MAKER_PERSONA_ID;
  const isCheckerQuick = activeUser.id === CHECKER_PERSONA_ID;

  const rulesById = useMemo(() => {
    const map: Record<string, ApprovalRule> = {};
    for (const r of rules) map[r.id] = r;
    return map;
  }, [rules]);

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === 'PENDING'),
    [requests],
  );

  const decidedRequests = useMemo(
    () => requests.filter((r) => r.status !== 'PENDING'),
    [requests],
  );

  const governanceAuditLogs = useMemo(
    () =>
      auditLogs.filter((l) =>
        ['RULE_PROPOSED', 'RULE_APPROVED', 'RULE_REJECTED'].includes(l.action),
      ),
    [auditLogs],
  );

  const filteredRequests = useMemo(
    () =>
      historyFilter === 'ALL'
        ? requests
        : requests.filter((r) => r.status === historyFilter),
    [requests, historyFilter],
  );

  const parsedMin = Number.parseInt(minInput.replace(/[^\d]/g, ''), 10) || 0;
  const parsedMax = Number.parseInt(maxInput.replace(/[^\d]/g, ''), 10) || 0;
  const selectedMakerRule = rulesById[ruleId];

  const handleSelectRule = (nextRuleId: string) => {
    setRuleId(nextRuleId);
    setFormError(null);
    const target = rulesById[nextRuleId];
    if (target) {
      setMinInput(String(target.minAmount));
      setMaxInput(target.maxAmount === null ? String(target.minAmount + 5_000_000) : String(target.maxAmount));
    }
  };

  const handleOpenProposeFromPolicy = (rule: ApprovalRule) => {
    handleSelectRule(rule.id);
    setSelectedPolicy(null);
    setTab('maker');
  };

  const handleSubmitProposal = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFeedback(null);
    try {
      const created = createRequest({
        ruleId,
        proposedMinAmount: parsedMin,
        proposedMaxAmount: parsedMax,
        summary,
        reason,
      });
      setSummary('');
      setReason('');
      setFeedback({
        tone: 'success',
        message: `Usulan perubahan "${created.summary}" (${created.ruleName} v${created.currentVersion} → v${created.proposedVersion}) berhasil diajukan oleh ${activeUser.name} dan menunggu tinjauan Checker.`,
      });
      setTab('checker');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mengajukan perubahan kebijakan.');
    }
  };

  const handleConfirmDecision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionTarget) return;
    setDecisionError(null);
    setFeedback(null);
    try {
      const updated = decideRequest(
        decisionTarget.req.id,
        decisionTarget.decision,
        decisionNote,
      );
      setDecisionTarget(null);
      setDecisionNote('');
      setFeedback({
        tone: 'success',
        message:
          updated.status === 'APPROVED'
            ? `Usulan "${updated.summary}" disetujui oleh ${activeUser.name}. Aturan aktif dan Simulator Jalur langsung diperbarui.`
            : `Usulan "${updated.summary}" ditolak oleh ${activeUser.name} dengan alasan tercatat di riwayat.`,
      });
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : 'Gagal memproses keputusan.');
    }
  };

  return (
    <PageTransition className="space-y-5">
      {/* 1. Header + Simulation Disclaimer + Inline Maker/Checker Quick Switch */}
      <StaggerItem className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em] leading-tight">
              Governance Control Center
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#2B2316] text-primary-deep border border-primary/45">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              Simulasi Demo Mode
            </span>
          </div>
          <p className="text-sm text-ink-muted leading-relaxed">
            Tata Kelola Aturan jalur persetujuan dengan alur Maker-Checker interaktif. Data &amp; keputusan tersimpan lokal di browser.
          </p>
        </div>

        {/* Interactive Maker / Checker Role Switcher */}
        <div
          className="rounded-2xl bg-surface-soft border border-border-soft p-1.5 inline-flex flex-wrap items-center gap-1.5 self-start lg:self-auto"
          role="group"
          aria-label="Ganti peran simulasi Maker atau Checker"
        >
          {!isMakerQuick && !isCheckerQuick ? (
            <span
              data-testid="gov-active-role-indicator"
              className="px-2.5 py-1 rounded-lg bg-surface border border-border-soft text-[11px] font-medium text-ink-muted"
            >
              Aktif: <strong className="text-ink">{activeUser.title}</strong>
            </span>
          ) : (
            <span className="px-2 text-[11px] font-semibold text-ink-subtle">Peran uji:</span>
          )}
          <button
            type="button"
            aria-pressed={isMakerQuick}
            onClick={() => setActivePersona(MAKER_PERSONA_ID)}
            className={`min-h-9 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              isMakerQuick
                ? 'bg-primary text-canvas border-primary'
                : 'bg-surface text-ink-muted border-border-soft hover:text-ink hover:border-primary/45'
            }`}
          >
            Maker (Andi)
          </button>
          <button
            type="button"
            aria-pressed={isCheckerQuick}
            onClick={() => setActivePersona(CHECKER_PERSONA_ID)}
            className={`min-h-9 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              isCheckerQuick
                ? 'bg-primary text-canvas border-primary'
                : 'bg-surface text-ink-muted border-border-soft hover:text-ink hover:border-primary/45'
            }`}
          >
            Checker (Hendra)
          </button>
        </div>
      </StaggerItem>

      {/* Simulation Notice */}
      <StaggerItem>
        <div className="rounded-xl bg-surface-soft border border-border-strong/70 px-4 py-2.5 flex items-start gap-2.5 text-xs text-ink-muted">
          <Info className="w-4 h-4 text-primary-deep shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong className="text-ink">Mode Simulasi Frontend:</strong> identitas pengguna (<strong className="text-ink">{activeUser.name}</strong> — {activeUser.title}), pengajuan perubahan, persetujuan Maker-Checker, dan riwayat audit hanya berjalan di sisi klien (localStorage) untuk demonstrasi. Pemisahan ini bukan otorisasi backend produksi.
          </span>
        </div>
      </StaggerItem>

      {/* Feedback Banner */}
      {feedback && (
        <StaggerItem>
          <div
            role={feedback.tone === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-2.5 rounded-2xl border p-4 text-xs sm:text-sm ${
              feedback.tone === 'success'
                ? 'bg-[#17281F] border-[#2E5440] text-success-deep'
                : 'bg-[#2A1717] border-[#5C2B2A] text-danger-deep'
            }`}
          >
            {feedback.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{feedback.message}</span>
          </div>
        </StaggerItem>
      )}

      {/* 2. Tabs */}
      <StaggerItem>
        <div
          role="tablist"
          aria-label="Menu Governance Control Center"
          className="grid grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-1.5 rounded-2xl bg-surface-soft border border-border-soft p-1.5"
        >
          {([
            { id: 'policies' as DemoGovTab, label: `Kebijakan & Aturan (${rules.length})`, icon: ShieldCheck },
            { id: 'maker' as DemoGovTab, label: 'Workspace Maker', icon: FileDiff },
            { id: 'checker' as DemoGovTab, label: `Workspace Checker (${pendingRequests.length})`, icon: ClipboardCheck },
            { id: 'history' as DemoGovTab, label: `Riwayat Governance (${requests.length})`, icon: History },
          ] as const).map((t, idx, list) => {
            const active = tab === t.id;
            const Icon = t.icon;
            const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
              let nextIdx = -1;
              if (e.key === 'ArrowRight') nextIdx = (idx + 1) % list.length;
              else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + list.length) % list.length;
              else if (e.key === 'Home') nextIdx = 0;
              else if (e.key === 'End') nextIdx = list.length - 1;
              if (nextIdx >= 0) {
                e.preventDefault();
                setTab(list[nextIdx].id);
                const parent = e.currentTarget.parentElement;
                const buttons = parent?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
                buttons?.[nextIdx]?.focus();
              }
            };
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onKeyDown={handleKeyDown}
                onClick={() => setTab(t.id)}
                className={`min-h-11 sm:min-h-10 px-2.5 sm:px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center sm:justify-start gap-1.5 leading-tight text-center sm:text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-primary text-canvas shadow-xs'
                    : 'text-ink-muted hover:text-ink hover:bg-surface-hover'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 wrap-break-word">{t.label}</span>
              </button>
            );
          })}
        </div>
      </StaggerItem>

      {/* TAB 1: Policy Management */}
      {tab === 'policies' && (
        <StaggerItem className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {rules.map((rule) => {
              const hasPending = pendingRequests.some((r) => r.ruleId === rule.id);
              return (
                <GlassCard
                  key={rule.id}
                  variant="elevated"
                  padding="md"
                  className="flex flex-col justify-between gap-4 hover:border-primary/45 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-surface-soft text-ink-muted border border-border-soft">
                        {getRuleCategoryLabel(rule)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-powder text-primary-deep border border-primary/40">
                          v{rule.version ?? 1}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#17281F] text-success-deep border border-[#2E5440]">
                          Aktif
                        </span>
                      </div>
                    </div>

                    <div>
                      <h2 className="font-display text-base font-bold text-ink leading-snug">
                        {rule.name}
                      </h2>
                      <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                        {rule.description}
                      </p>
                    </div>

                    <div className="rounded-xl bg-surface-soft border border-border-soft px-3 py-2 text-xs space-y-1">
                      <div className="text-[10px] uppercase tracking-wider font-semibold text-ink-subtle">
                        Ambang Nominal
                      </div>
                      <div className="font-bold text-primary-deep tabular-nums">
                        {formatRuleRange(rule.minAmount, rule.maxAmount)}
                      </div>
                    </div>

                    <div className="text-[11px] text-ink-muted space-y-1">
                      <div>
                        Jalur: <strong className="text-ink">{rule.steps.map((s) => s.label).join(' → ')}</strong>
                      </div>
                      <div className="text-ink-subtle">
                        Diperbarui: {rule.updatedAt ? formatDateTimeID(rule.updatedAt) : 'Konfigurasi awal simulasi'}
                      </div>
                    </div>

                    {hasPending && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#2B2316] text-warning-deep border border-[#5E4B2C]">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        Ada usulan menunggu Checker
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border-soft">
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Eye className="w-3.5 h-3.5" />}
                      onClick={() => setSelectedPolicy(rule)}
                      className="flex-1 min-h-9"
                    >
                      Detail
                    </Button>
                    {canPropose && (
                      <Button
                        variant="primary"
                        size="sm"
                        leftIcon={<Plus className="w-3.5 h-3.5" />}
                        onClick={() => handleOpenProposeFromPolicy(rule)}
                        className="flex-1 min-h-9"
                      >
                        Ubah
                      </Button>
                    )}
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </StaggerItem>
      )}

      {/* TAB 2: Maker Workflow */}
      {tab === 'maker' && (
        <StaggerItem className="space-y-4">
          {!canPropose ? (
            <GlassCard variant="elevated" padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-warning/60 bg-[#2B2316]">
              <div className="flex items-start gap-2.5 text-xs text-ink">
                <Lock className="w-4 h-4 text-warning-deep shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <strong className="text-warning-deep">Akses Maker Terbatas (Simulasi):</strong>{' '}
                  Peran saat ini ({activeUser.title}) tidak dapat mengusulkan perubahan aturan. Beralih ke Maker untuk mencoba alur pengajuan.
                </div>
              </div>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<UserCheck className="w-4 h-4" />}
                onClick={() => setActivePersona(MAKER_PERSONA_ID)}
                className="shrink-0"
              >
                Beralih ke Maker
              </Button>
            </GlassCard>
          ) : (
            <GlassCard variant="elevated" padding="lg" className="space-y-5">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-ink">
                  Ajukan Perubahan Kebijakan (Maker)
                </h2>
                <p className="text-xs sm:text-sm text-ink-muted">
                  Bertugas sebagai <strong className="text-ink">{activeUser.name}</strong> ({activeUser.title}). Usulan Anda berstatus <strong className="text-warning-deep">Menunggu Checker</strong> sampai ditinjau approver lain.
                </p>
              </div>

              <form onSubmit={handleSubmitProposal} className="space-y-4">
                {formError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl bg-[#2A1717] border border-[#5C2B2A] p-3 text-xs text-danger-deep"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label htmlFor="demo-gcc-rule" className="block text-xs font-semibold text-ink mb-1.5">
                      Pilih Kebijakan Target
                    </label>
                    <select
                      id="demo-gcc-rule"
                      value={ruleId}
                      onChange={(e) => handleSelectRule(e.target.value)}
                      className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink"
                    >
                      {rules.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} (v{r.version ?? 1})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="demo-gcc-version" className="block text-xs font-semibold text-ink mb-1.5">
                      Versi Baru (Otomatis)
                    </label>
                    <input
                      id="demo-gcc-version"
                      type="text"
                      readOnly
                      value={`v${(selectedMakerRule?.version ?? 1) + 1}`}
                      className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink-muted tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="demo-gcc-min" className="block text-xs font-semibold text-ink mb-1.5">
                      Batas Bawah Nominal (IDR)
                    </label>
                    <input
                      id="demo-gcc-min"
                      type="text"
                      inputMode="numeric"
                      value={minInput}
                      onChange={(e) => setMinInput(e.target.value)}
                      className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="demo-gcc-max" className="block text-xs font-semibold text-ink mb-1.5">
                      Batas Atas Nominal (IDR)
                    </label>
                    <input
                      id="demo-gcc-max"
                      type="text"
                      inputMode="numeric"
                      value={maxInput}
                      onChange={(e) => setMaxInput(e.target.value)}
                      className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="demo-gcc-summary" className="block text-xs font-semibold text-ink mb-1.5">
                    Ringkasan Perubahan (min. 5 karakter)
                  </label>
                  <input
                    id="demo-gcc-summary"
                    type="text"
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="Contoh: Naikkan batas atas jalur 2 tingkat ke Rp7 juta"
                    className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink"
                  />
                </div>

                <div>
                  <label htmlFor="demo-gcc-reason" className="block text-xs font-semibold text-ink mb-1.5">
                    Alasan &amp; Justifikasi Kebijakan (min. 10 karakter)
                  </label>
                  <textarea
                    id="demo-gcc-reason"
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Jelaskan dasar kebutuhan perubahan kebijakan ini..."
                    className="glass-input w-full p-3 rounded-xl text-sm text-ink"
                  />
                </div>

                <div className="space-y-2 pt-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                    Pratinjau Perbandingan Langsung
                  </div>
                  <PolicyComparisonCard
                    originalRule={selectedMakerRule}
                    proposedMin={parsedMin}
                    proposedMax={parsedMax}
                    summary={summary}
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="submit" variant="primary" leftIcon={<FileDiff className="w-4 h-4" />}>
                    Ajukan ke Checker
                  </Button>
                </div>
              </form>
            </GlassCard>
          )}

          {/* Recent Maker submissions */}
          <GlassCard variant="elevated" padding="md" className="space-y-3">
            <h3 className="font-display text-sm font-bold text-ink">
              Daftar Pengajuan Perubahan ({requests.length})
            </h3>
            {requests.length === 0 ? (
              <p className="text-xs text-ink-muted">Belum ada usulan perubahan aturan.</p>
            ) : (
              <div className="space-y-2">
                {requests.map((req) => {
                  const meta = getRequestStatusMeta(req.status);
                  return (
                    <div
                      key={req.id}
                      className="rounded-xl bg-surface-soft border border-border-soft px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-ink truncate">
                          {req.summary}
                        </div>
                        <div className="text-[11px] text-ink-muted mt-0.5">
                          {req.ruleName} (v{req.currentVersion} → v{req.proposedVersion}) • Maker: {req.makerName}
                        </div>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 self-start sm:self-center ${meta.className}`}>
                        {meta.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>
        </StaggerItem>
      )}

      {/* TAB 3: Checker Workflow */}
      {tab === 'checker' && (
        <StaggerItem className="space-y-4">
          {pendingRequests.length === 0 ? (
            <EmptyState
              icon={<ClipboardCheck className="w-7 h-7" />}
              title="Tidak ada permintaan perubahan menunggu"
              description="Seluruh usulan perubahan kebijakan telah selesai diputuskan oleh Checker."
            />
          ) : (
            <div className="space-y-4">
              {pendingRequests.map((req) => {
                const isSelfMaker = req.makerId === activeUser.id;
                const canDecide = canDecideRuleChangeByUser(activeUser, req.makerId);
                const originalRule = rulesById[req.ruleId];

                return (
                  <GlassCard key={req.id} variant="elevated" padding="md" className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-base font-bold text-ink">
                            {req.ruleName}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-powder text-primary-deep border border-primary/40">
                            v{req.currentVersion} → v{req.proposedVersion}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#2B2316] text-warning-deep border border-[#5E4B2C]">
                            Menunggu Checker
                          </span>
                        </div>
                        <p className="text-sm font-medium text-ink">{req.summary}</p>
                        <p className="text-xs text-ink-muted">{req.reason}</p>
                        <div className="text-[11px] text-ink-subtle pt-0.5">
                          Maker: <strong className="text-ink">{req.makerName}</strong> ({req.makerRole}) • Diajukan {formatDateTimeID(req.createdAt)}
                        </div>
                      </div>

                      {canDecide ? (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <Button
                            variant="danger"
                            size="sm"
                            leftIcon={<XCircle className="w-4 h-4" />}
                            onClick={() => {
                              setDecisionNote('');
                              setDecisionError(null);
                              setDecisionTarget({ req, decision: 'REJECTED' });
                            }}
                            className="min-h-10 sm:min-h-9"
                          >
                            Tolak
                          </Button>
                          <Button
                            variant="success"
                            size="sm"
                            leftIcon={<CheckCircle2 className="w-4 h-4" />}
                            onClick={() => {
                              setDecisionNote('');
                              setDecisionError(null);
                              setDecisionTarget({ req, decision: 'APPROVED' });
                            }}
                            className="min-h-10 sm:min-h-9"
                          >
                            Setujui
                          </Button>
                        </div>
                      ) : isSelfMaker ? (
                        <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
                          <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#2B2316] border border-[#5E4B2C] px-3 py-1.5 text-xs font-semibold text-warning-deep">
                            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            Maker tidak dapat menyetujui usulan sendiri
                          </span>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setActivePersona(CHECKER_PERSONA_ID)}
                          >
                            Beralih ke Checker (Hendra)
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setActivePersona(CHECKER_PERSONA_ID)}
                          className="shrink-0"
                        >
                          Beralih ke Checker
                        </Button>
                      )}
                    </div>

                    <PolicyComparisonCard
                      originalRule={originalRule}
                      proposedMin={req.proposedMinAmount}
                      proposedMax={req.proposedMaxAmount}
                      summary={req.summary}
                    />
                  </GlassCard>
                );
              })}
            </div>
          )}

          {decidedRequests.length > 0 && (
            <GlassCard variant="elevated" padding="md" className="space-y-3">
              <h3 className="font-display text-sm font-bold text-ink">
                Riwayat Keputusan Checker ({decidedRequests.length})
              </h3>
              <div className="space-y-2">
                {decidedRequests.map((req) => {
                  const meta = getRequestStatusMeta(req.status);
                  return (
                    <div
                      key={req.id}
                      className="rounded-xl bg-surface-soft border border-border-soft px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-semibold text-ink">
                          {req.ruleName} (v{req.currentVersion} → v{req.proposedVersion}) — {req.summary}
                        </div>
                        <div className="text-[11px] text-ink-muted">
                          Checker: <strong className="text-ink">{req.checkerName ?? '-'}</strong> •{' '}
                          {req.decisionNote ?? '-'} ({req.decidedAt ? formatDateTimeID(req.decidedAt) : '-'})
                        </div>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 self-start sm:self-center ${meta.className}`}>
                        {meta.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </GlassCard>
          )}
        </StaggerItem>
      )}

      {/* TAB 4: Governance History */}
      {tab === 'history' && (
        <StaggerItem className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { value: 'ALL' as const, label: 'Semua' },
              { value: 'PENDING' as const, label: 'Menunggu Checker' },
              { value: 'APPROVED' as const, label: 'Disetujui' },
              { value: 'REJECTED' as const, label: 'Ditolak' },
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

          {filteredRequests.length === 0 ? (
            <EmptyState
              icon={<History className="w-7 h-7" />}
              title="Belum ada riwayat pada filter ini"
              description="Coba pilih filter status lain atau ajukan perubahan baru di Workspace Maker."
            />
          ) : (
            <GlassCard variant="elevated" padding="none" className="overflow-hidden">
              <div
                tabIndex={0}
                role="region"
                aria-label="Tabel riwayat perubahan tata kelola"
                className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-soft border-b border-border-soft text-xs font-medium text-ink-subtle">
                      <th className="py-3 px-4">Kebijakan &amp; Versi</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Maker</th>
                      <th className="py-3 px-4">Checker</th>
                      <th className="py-3 px-4">Waktu</th>
                      <th className="py-3 px-4">Catatan Keputusan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-soft text-xs">
                    {filteredRequests.map((req) => {
                      const meta = getRequestStatusMeta(req.status);
                      return (
                        <tr key={req.id} className="hover:bg-surface-hover transition-colors">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-ink">{req.ruleName}</div>
                            <div className="text-[11px] text-primary-deep">
                              v{req.currentVersion} → v{req.proposedVersion}
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${meta.className}`}>
                              {meta.label}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-ink">{req.makerName}</td>
                          <td className="py-3 px-4 text-ink-muted">{req.checkerName ?? '-'}</td>
                          <td className="py-3 px-4 whitespace-nowrap text-ink-muted tabular-nums">
                            <div>Dibuat: {formatDateTimeID(req.createdAt)}</div>
                            {req.decidedAt && (
                              <div className="text-[11px] text-ink-subtle">
                                Diputuskan: {formatDateTimeID(req.decidedAt)}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-ink-muted max-w-64">
                            {req.decisionNote ?? '-'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          )}

          {governanceAuditLogs.length > 0 && (
            <GlassCard variant="elevated" padding="md" className="space-y-3">
              <h3 className="font-display text-sm font-bold text-ink">
                Jejak Aktivitas Governance ({governanceAuditLogs.length})
              </h3>
              <ol className="space-y-2">
                {governanceAuditLogs.slice(0, 10).map((log) => (
                  <li
                    key={log.id}
                    className="rounded-xl bg-surface-soft border border-border-soft px-3.5 py-2.5 text-xs flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-semibold text-ink">
                        {log.action.replace(/_/g, ' ')} — {log.actorName}
                      </div>
                      <p className="text-ink-muted leading-relaxed">{log.note}</p>
                    </div>
                    <span className="text-[11px] text-ink-subtle whitespace-nowrap tabular-nums">
                      {formatDateTimeID(log.timestamp)}
                    </span>
                  </li>
                ))}
              </ol>
            </GlassCard>
          )}
        </StaggerItem>
      )}

      {/* Policy Detail Modal */}
      <Modal
        open={Boolean(selectedPolicy)}
        onClose={() => setSelectedPolicy(null)}
        title={selectedPolicy?.name ?? 'Detail Kebijakan'}
        description={selectedPolicy ? `Kode: ${selectedPolicy.id} • Versi v${selectedPolicy.version ?? 1}` : undefined}
      >
        {selectedPolicy && (
          <div className="space-y-4 text-xs">
            <p className="text-sm text-ink-muted leading-relaxed">{selectedPolicy.description}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl bg-surface-soft border border-border-soft p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                  Kategori
                </div>
                <div className="font-semibold text-ink mt-0.5">
                  {getRuleCategoryLabel(selectedPolicy)}
                </div>
              </div>
              <div className="rounded-xl bg-surface-soft border border-border-soft p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                  Ambang Nominal
                </div>
                <div className="font-bold text-primary-deep mt-0.5 tabular-nums">
                  {formatRuleRange(selectedPolicy.minAmount, selectedPolicy.maxAmount)}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                Urutan Tahapan Persetujuan
              </div>
              <ol className="space-y-2">
                {selectedPolicy.steps.map((st) => (
                  <li
                    key={st.order}
                    className="rounded-xl bg-surface-soft border border-border-soft px-3 py-2 flex items-center gap-2.5"
                  >
                    <span className="w-6 h-6 rounded-full bg-powder text-primary-deep border border-primary/40 text-[11px] font-bold flex items-center justify-center shrink-0">
                      {st.order}
                    </span>
                    <div>
                      <div className="font-semibold text-ink">{st.label}</div>
                      <div className="text-[11px] text-ink-muted">
                        {st.subtitle} • {st.defaultApproverName}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="text-[11px] text-ink-subtle">
              Perubahan terakhir:{' '}
              {selectedPolicy.updatedAt
                ? formatDateTimeID(selectedPolicy.updatedAt)
                : 'Konfigurasi awal simulasi'}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border-soft">
              <Button variant="secondary" onClick={() => setSelectedPolicy(null)}>
                Tutup
              </Button>
              {canPropose && (
                <Button
                  variant="primary"
                  onClick={() => handleOpenProposeFromPolicy(selectedPolicy)}
                >
                  Ajukan Perubahan
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Checker Decision Modal */}
      <Modal
        open={Boolean(decisionTarget)}
        onClose={() => setDecisionTarget(null)}
        title={
          decisionTarget?.decision === 'APPROVED'
            ? 'Setujui Perubahan Kebijakan'
            : 'Tolak Perubahan Kebijakan'
        }
        description={
          decisionTarget
            ? `${decisionTarget.req.ruleName} (v${decisionTarget.req.currentVersion} → v${decisionTarget.req.proposedVersion})`
            : undefined
        }
      >
        <form onSubmit={handleConfirmDecision} className="space-y-4">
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
            <label htmlFor="demo-gcc-decision-note" className="block text-xs font-semibold text-ink mb-1.5">
              {decisionTarget?.decision === 'REJECTED'
                ? 'Alasan Penolakan Checker (Wajib, minimal 5 karakter)'
                : 'Catatan Persetujuan Checker (Opsional)'}
            </label>
            <textarea
              id="demo-gcc-decision-note"
              rows={3}
              value={decisionNote}
              onChange={(e) => setDecisionNote(e.target.value)}
              placeholder={
                decisionTarget?.decision === 'APPROVED'
                  ? 'Contoh: Disetujui sesuai penyesuaian kebijakan operasional.'
                  : 'Contoh: Ditolak karena batas nominal perlu dikaji ulang.'
              }
              className="glass-input w-full p-3 rounded-xl text-sm text-ink"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={() => setDecisionTarget(null)}>
              Batal
            </Button>
            <Button
              type="submit"
              variant={decisionTarget?.decision === 'APPROVED' ? 'success' : 'danger'}
            >
              {decisionTarget?.decision === 'APPROVED'
                ? 'Konfirmasi Setujui'
                : 'Konfirmasi Tolak'}
            </Button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
}
