import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Plus, ShieldCheck, XCircle } from 'lucide-react';
import { canDecideRuleChangeByUser, canProposeRuleChangeByUser } from '../core/accessControl';
import { formatDateTimeID, formatRupiah } from '../core/formatters';
import type { DemoRuleChangeRequest } from '../core/types';
import { PageTransition, StaggerItem } from '../motion';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { GlassCard } from '../components/ui/GlassCard';
import { Modal } from '../components/ui/Modal';

function statusBadge(status: DemoRuleChangeRequest['status']) {
  if (status === 'APPROVED') return 'bg-[#16271D] text-success-deep border-[#2C563E]';
  if (status === 'REJECTED') return 'bg-[#2A1717] text-danger-deep border-[#5C2B2A]';
  return 'bg-[#2B2316] text-warning-deep border-[#5E4B2C]';
}

function statusLabel(status: DemoRuleChangeRequest['status']) {
  if (status === 'APPROVED') return 'Disetujui';
  if (status === 'REJECTED') return 'Ditolak';
  return 'Menunggu Checker';
}

export function GovernancePage() {
  const rules = useWorkspaceStore((s) => s.rules);
  const requests = useWorkspaceStore((s) => s.ruleChangeRequests);
  const activeUser = useWorkspaceStore((s) => s.getActiveUser());
  const createRequest = useWorkspaceStore((s) => s.createDemoRuleChangeRequest);
  const decideRequest = useWorkspaceStore((s) => s.decideDemoRuleChangeRequest);

  const [createOpen, setCreateOpen] = useState(false);
  const [decisionTarget, setDecisionTarget] = useState<DemoRuleChangeRequest | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [ruleId, setRuleId] = useState(rules[0]?.id ?? 'rule-tier-1');
  const [minAmount, setMinAmount] = useState('1000000');
  const [maxAmount, setMaxAmount] = useState('7500000');
  const [summary, setSummary] = useState('');
  const [reason, setReason] = useState('');

  const canPropose = canProposeRuleChangeByUser(activeUser);

  const handlePropose = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      createRequest({
        ruleId,
        proposedMinAmount: Number.parseInt(minAmount.replace(/[^\d]/g, ''), 10) || 0,
        proposedMaxAmount: Number.parseInt(maxAmount.replace(/[^\d]/g, ''), 10) || 0,
        summary,
        reason,
      });
      setSummary('');
      setReason('');
      setCreateOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengusulkan perubahan.');
    }
  };

  const handleDecision = (decision: 'APPROVED' | 'REJECTED') => {
    if (!decisionTarget) return;
    setError(null);
    try {
      decideRequest(decisionTarget.id, decision, decisionNote);
      setDecisionNote('');
      setDecisionTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses keputusan.');
    }
  };

  return (
    <PageTransition className="space-y-5">
      <StaggerItem className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em] leading-tight">
            Tata Kelola Aturan
          </h1>
          <p className="text-sm text-ink-muted mt-1 leading-relaxed">
            Perubahan aturan menggunakan prinsip Maker-Checker. Pembuat usulan tidak dapat menyetujui usulannya sendiri.
          </p>
        </div>
        <Button
          variant="primary"
          disabled={!canPropose}
          leftIcon={<Plus className="w-4 h-4" />}
          onClick={() => {
            setError(null);
            setCreateOpen(true);
          }}
          className="shrink-0"
        >
          Usulkan Perubahan
        </Button>
      </StaggerItem>

      <StaggerItem>
        <GlassCard variant="elevated" padding="sm" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-ink">
              Aturan Jalur Persetujuan Aktif
            </h2>
            <span className="text-[11px] text-ink-muted">
              Maker &amp; Checker: <strong className="text-ink">Kepala Unit, Manajer, Direktur</strong> (pembuat ≠ penyetuju)
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {rules.map((r) => (
              <div
                key={r.id}
                className="rounded-xl bg-surface-soft border border-border-soft px-3.5 py-2.5 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-ink truncate">{r.name}</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-powder text-primary-deep text-[10px] font-bold shrink-0">
                    v{r.version ?? 1}
                  </span>
                </div>
                <div className="font-bold text-primary-deep tabular-nums">
                  {r.maxAmount === null
                    ? `≥ ${formatRupiah(r.minAmount)}`
                    : `${formatRupiah(r.minAmount)} – < ${formatRupiah(r.maxAmount)}`}
                </div>
                <div className="text-[11px] text-ink-subtle">
                  {r.steps.map((st) => st.label).join(' → ')}
                  {r.updatedAt ? ` • Diperbarui ${formatDateTimeID(r.updatedAt)}` : ''}
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      </StaggerItem>

      {!canPropose && (
        <StaggerItem>
          <div className="rounded-xl bg-surface-soft border border-border-strong px-4 py-3 text-xs text-ink-muted">
            {activeUser.role === 'jury'
              ? 'Mode Auditor (Read-Only): Anda dapat meninjau aturan aktif dan riwayat usulan perubahan, tetapi tidak dapat mengajukan atau memutuskan perubahan aturan.'
              : 'Peran Pemohon tidak memiliki kewenangan Maker untuk mengusulkan perubahan aturan. Beralih ke Kepala Unit, Manajer, atau Direktur untuk membuat usulan.'}
          </div>
        </StaggerItem>
      )}

      <StaggerItem>
        {requests.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="w-7 h-7" />}
            title="Belum ada usulan perubahan"
            description="Ajukan revisi aturan untuk ditinjau Checker."
          />
        ) : (
          <div className="space-y-3">
            {requests.map((req) => {
              const isMaker = req.makerId === activeUser.id;
              const canReview =
                req.status === 'PENDING' && canDecideRuleChangeByUser(activeUser, req.makerId);
              return (
                <GlassCard key={req.id} variant="elevated" padding="md" className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display text-sm font-bold text-ink">
                          {req.ruleName}
                        </span>
                        <span className="text-[11px] font-semibold text-primary-deep bg-powder px-2 py-0.5 rounded-full">
                          v{req.currentVersion} → v{req.proposedVersion}
                        </span>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadge(req.status)}`}
                        >
                          {statusLabel(req.status)}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-ink">{req.summary}</p>
                      <p className="text-xs text-ink-muted">{req.reason}</p>
                      <div className="text-xs text-ink-subtle pt-0.5">
                        Rentang usulan: {formatRupiah(req.proposedMinAmount)} –{' '}
                        {formatRupiah(req.proposedMaxAmount)} • Maker: {req.makerName} (
                        {req.makerRole})
                      </div>
                      {req.checkerName && (
                        <div className="text-xs text-ink-muted">
                          Checker: <strong className="text-ink">{req.checkerName}</strong> •{' '}
                          {req.decisionNote} ({req.decidedAt ? formatDateTimeID(req.decidedAt) : ''})
                        </div>
                      )}
                    </div>

                    <div className="shrink-0">
                      {canReview ? (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            setError(null);
                            setDecisionNote('');
                            setDecisionTarget(req);
                          }}
                        >
                          Tinjau
                        </Button>
                      ) : req.status === 'PENDING' && isMaker ? (
                        <span className="text-xs font-medium text-warning-deep">
                          Maker tidak dapat menyetujui sendiri
                        </span>
                      ) : null}
                    </div>
                  </div>
                </GlassCard>
              );
            })}
          </div>
        )}
      </StaggerItem>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Usulkan Perubahan Aturan"
        description="Akan masuk status Menunggu Checker sebelum berlaku."
      >
        <form onSubmit={handlePropose} className="space-y-4">
          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-[#2A1717] border border-[#5C2B2A] p-3 text-xs text-danger-deep">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="rcr-rule" className="block text-xs font-semibold text-ink mb-1.5">
              Aturan Target
            </label>
            <select
              id="rcr-rule"
              value={ruleId}
              onChange={(e) => setRuleId(e.target.value)}
              className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink"
            >
              {rules.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="rcr-min" className="block text-xs font-semibold text-ink mb-1.5">
                Batas Bawah (IDR)
              </label>
              <input
                id="rcr-min"
                type="text"
                inputMode="numeric"
                value={minAmount}
                onChange={(e) => setMinAmount(e.target.value)}
                className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="rcr-max" className="block text-xs font-semibold text-ink mb-1.5">
                Batas Atas (IDR)
              </label>
              <input
                id="rcr-max"
                type="text"
                inputMode="numeric"
                value={maxAmount}
                onChange={(e) => setMaxAmount(e.target.value)}
                className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink"
              />
            </div>
          </div>

          <div>
            <label htmlFor="rcr-summary" className="block text-xs font-semibold text-ink mb-1.5">
              Ringkasan Perubahan
            </label>
            <input
              id="rcr-summary"
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Contoh: Naikkan batas jalur 2 tingkat ke Rp7,5 juta"
              className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink"
            />
          </div>

          <div>
            <label htmlFor="rcr-reason" className="block text-xs font-semibold text-ink mb-1.5">
              Alasan Kebijakan
            </label>
            <textarea
              id="rcr-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Minimal 10 karakter..."
              className="glass-input w-full p-3 rounded-xl text-sm text-ink"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary">
              Ajukan Usulan
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(decisionTarget)}
        onClose={() => setDecisionTarget(null)}
        title="Tinjau Usulan Perubahan"
        description={
          decisionTarget
            ? `${decisionTarget.ruleName} (v${decisionTarget.currentVersion} → v${decisionTarget.proposedVersion}) oleh ${decisionTarget.makerName}`
            : undefined
        }
      >
        <div className="space-y-4">
          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-[#2A1717] border border-[#5C2B2A] p-3 text-xs text-danger-deep">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="rcr-note" className="block text-xs font-semibold text-ink mb-1.5">
              Catatan Checker
            </label>
            <textarea
              id="rcr-note"
              rows={3}
              value={decisionNote}
              onChange={(e) => setDecisionNote(e.target.value)}
              placeholder="Wajib minimal 5 karakter jika menolak..."
              className="glass-input w-full p-3 rounded-xl text-sm text-ink"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="danger"
              leftIcon={<XCircle className="w-4 h-4" />}
              onClick={() => handleDecision('REJECTED')}
            >
              Tolak
            </Button>
            <Button
              variant="success"
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
              onClick={() => handleDecision('APPROVED')}
            >
              Setujui
            </Button>
          </div>
        </div>
      </Modal>
    </PageTransition>
  );
}
