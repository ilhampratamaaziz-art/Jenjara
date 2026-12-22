import React, { useMemo, useState } from 'react';
import { AlertCircle, Ban, Plus, UserCheck } from 'lucide-react';
import { canCreateDemoDelegationByUser } from '../core/accessControl';
import {
  getEffectiveDelegationStatus,
  type EffectiveDelegationStatus,
} from '../core/routingEngine';
import { DEMO_PERSONAS, UNITS } from '../core/seedData';
import type { ApproverLevel, DemoDelegation } from '../core/types';
import { PageTransition, StaggerItem } from '../motion';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { GlassCard } from '../components/ui/GlassCard';
import { Modal } from '../components/ui/Modal';

const LEVEL_LABELS: Record<ApproverLevel, string> = {
  kepala_unit: 'Kepala Unit',
  manajer: 'Manajer',
  direktur: 'Direktur',
};

function statusBadge(status: EffectiveDelegationStatus) {
  if (status === 'ACTIVE') return 'bg-[#16271D] text-success-deep border-[#2C563E]';
  if (status === 'SCHEDULED') return 'bg-powder text-primary-deep border-primary/45';
  if (status === 'REVOKED') return 'bg-[#2A1717] text-danger-deep border-[#5C2B2A]';
  return 'bg-surface-soft text-ink-muted border-border-strong';
}

function statusLabel(status: EffectiveDelegationStatus) {
  if (status === 'ACTIVE') return 'Aktif';
  if (status === 'SCHEDULED') return 'Terjadwal';
  if (status === 'REVOKED') return 'Dicabut';
  return 'Kedaluwarsa';
}

/** Formats ISO date strings by calendar date (UTC) so end dates never shift +1 day in WIB (UTC+7). */
function formatDelegationDateID(iso: string): string {
  const datePart = iso.slice(0, 10);
  const parsed = new Date(`${datePart}T12:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return datePart;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export function DelegationsPage() {
  const delegations = useWorkspaceStore((s) => s.delegations);
  const activeUser = useWorkspaceStore((s) => s.getActiveUser());
  const createDelegation = useWorkspaceStore((s) => s.createDemoDelegation);
  const revokeDelegation = useWorkspaceStore((s) => s.revokeDemoDelegation);

  const [createOpen, setCreateOpen] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<DemoDelegation | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const approverOptions = useMemo(
    () => DEMO_PERSONAS.filter((p) => p.role === 'approver' && p.id !== activeUser.id),
    [activeUser.id],
  );

  const todayStr = new Date().toISOString().slice(0, 10);
  const defaultEndStr = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [delegateId, setDelegateId] = useState(approverOptions[0]?.id ?? 'usr-mgr-01');
  const [approverLevel, setApproverLevel] = useState<ApproverLevel>(
    activeUser.approverLevel ?? 'kepala_unit',
  );
  const [unitId, setUnitId] = useState(activeUser.unitId || UNITS[0].id);
  const [validFrom, setValidFrom] = useState(todayStr);
  const [validUntil, setValidUntil] = useState(defaultEndStr);
  const [reason, setReason] = useState('');

  const canCreate = canCreateDemoDelegationByUser(activeUser);
  const isDirektur = activeUser.role === 'approver' && activeUser.approverLevel === 'direktur';

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      createDelegation({
        delegateId,
        approverLevel,
        unitId,
        validFrom: `${validFrom}T00:00:00.000Z`,
        validUntil: `${validUntil}T23:59:59.000Z`,
        reason,
      });
      setReason('');
      setCreateOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal membuat delegasi.');
    }
  };

  const handleRevoke = () => {
    if (!revokeTarget) return;
    setFormError(null);
    try {
      revokeDelegation(revokeTarget.id, revokeReason);
      setRevokeReason('');
      setRevokeTarget(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mencabut delegasi.');
    }
  };

  return (
    <PageTransition className="space-y-5">
      <StaggerItem className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em] leading-tight">
            Delegasi Kewenangan
          </h1>
          <p className="text-sm text-ink-muted mt-1 leading-relaxed">
            Pengalihan sementara wewenang persetujuan maksimal 90 hari.
          </p>
        </div>
        <Button
          variant={canCreate ? 'primary' : 'secondary'}
          disabled={!canCreate}
          title={!canCreate ? 'Hanya peran Approver yang dapat membuat delegasi' : undefined}
          leftIcon={<Plus className="w-4 h-4" />}
          onClick={() => {
            setFormError(null);
            setDelegateId(approverOptions[0]?.id ?? 'usr-mgr-01');
            setApproverLevel(activeUser.approverLevel ?? 'kepala_unit');
            setUnitId(activeUser.unitId || UNITS[0].id);
            setCreateOpen(true);
          }}
          className={
            canCreate
              ? 'shrink-0'
              : 'shrink-0 bg-surface-soft text-ink-subtle border-border-soft opacity-60 cursor-not-allowed shadow-none'
          }
        >
          Buat Delegasi
        </Button>
      </StaggerItem>

      {!canCreate && (
        <StaggerItem>
          <div className="rounded-xl bg-surface-soft border border-border-strong px-4 py-3 text-xs text-ink-muted">
            {activeUser.role === 'jury'
              ? 'Mode Auditor (Read-Only): Anda dapat memantau seluruh delegasi wewenang, tetapi tidak dapat membuat atau mencabut delegasi.'
              : 'Peran Pemohon tidak memiliki kewenangan persetujuan untuk didelegasikan. Beralih ke Kepala Unit, Manajer, atau Direktur untuk membuat atau mencabut delegasi.'}
          </div>
        </StaggerItem>
      )}

      <StaggerItem>
        {delegations.length === 0 ? (
          <EmptyState
            icon={<UserCheck className="w-7 h-7" />}
            title="Belum ada delegasi"
            description="Buat delegasi untuk mengalihkan kewenangan sementara."
          />
        ) : (
          <GlassCard variant="elevated" padding="none" className="overflow-hidden">
            {/* Mobile-friendly card list */}
            <div className="md:hidden divide-y divide-border-soft">
              {delegations.map((dlg) => {
                const effectiveStatus = getEffectiveDelegationStatus(dlg);
                const canRevoke =
                  (effectiveStatus === 'ACTIVE' || effectiveStatus === 'SCHEDULED') &&
                  (dlg.delegatorId === activeUser.id || isDirektur);
                return (
                  <div key={`m-${dlg.id}`} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-ink leading-snug">
                          {dlg.delegatorName} → {dlg.delegateName}
                        </div>
                        <div className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                          {dlg.reason}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${statusBadge(effectiveStatus)}`}
                      >
                        {statusLabel(effectiveStatus)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg bg-surface-soft border border-border-soft px-2.5 py-1.5">
                        <div className="text-[10px] text-ink-subtle">Lingkup</div>
                        <div className="font-medium text-ink mt-0.5">{LEVEL_LABELS[dlg.approverLevel]}</div>
                        <div className="text-[11px] text-ink-muted truncate">{dlg.unitName}</div>
                      </div>
                      <div className="rounded-lg bg-surface-soft border border-border-soft px-2.5 py-1.5">
                        <div className="text-[10px] text-ink-subtle">Periode</div>
                        <div className="font-medium text-ink mt-0.5 leading-snug">
                          {formatDelegationDateID(dlg.validFrom)} – {formatDelegationDateID(dlg.validUntil)}
                        </div>
                      </div>
                    </div>
                    {dlg.revokeReason && (
                      <div className="text-[11px] text-danger-deep">
                        Dicabut oleh {dlg.revokedByName}: {dlg.revokeReason}
                      </div>
                    )}
                    {canRevoke && (
                      <div className="pt-0.5">
                        <Button
                          variant="danger"
                          size="sm"
                          leftIcon={<Ban className="w-3.5 h-3.5" />}
                          onClick={() => {
                            setFormError(null);
                            setRevokeReason('');
                            setRevokeTarget(dlg);
                          }}
                        >
                          Cabut Delegasi
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop & tablet table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-surface-soft border-b border-border-soft text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
                    <th className="py-3.5 px-5">Pemberi → Penerima</th>
                    <th className="py-3.5 px-4">Lingkup</th>
                    <th className="py-3.5 px-4">Periode</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-soft">
                  {delegations.map((dlg) => {
                    const effectiveStatus = getEffectiveDelegationStatus(dlg);
                    const canRevoke =
                      (effectiveStatus === 'ACTIVE' || effectiveStatus === 'SCHEDULED') &&
                      (dlg.delegatorId === activeUser.id || isDirektur);
                    return (
                      <tr key={dlg.id} className="hover:bg-surface-hover transition-colors">
                        <td className="py-4 px-5">
                          <div className="font-semibold text-ink">
                            {dlg.delegatorName} → {dlg.delegateName}
                          </div>
                          <div className="text-xs text-ink-muted mt-0.5">{dlg.reason}</div>
                          {dlg.revokeReason && (
                            <div className="text-[11px] text-danger-deep mt-0.5">
                              Dicabut oleh {dlg.revokedByName}: {dlg.revokeReason}
                            </div>
                          )}
                        </td>
                        <td className="py-4 px-4 text-xs text-ink">
                          <div className="font-semibold">{LEVEL_LABELS[dlg.approverLevel]}</div>
                          <div className="text-ink-muted">{dlg.unitName}</div>
                        </td>
                        <td className="py-4 px-4 text-xs text-ink-muted whitespace-nowrap">
                          {formatDelegationDateID(dlg.validFrom)} – {formatDelegationDateID(dlg.validUntil)}
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadge(effectiveStatus)}`}
                          >
                            {statusLabel(effectiveStatus)}
                          </span>
                        </td>
                        <td className="py-4 px-5 text-right whitespace-nowrap">
                          {canRevoke ? (
                            <Button
                              variant="danger"
                              size="sm"
                              leftIcon={<Ban className="w-3.5 h-3.5" />}
                              onClick={() => {
                                setFormError(null);
                                setRevokeReason('');
                                setRevokeTarget(dlg);
                              }}
                            >
                              Cabut
                            </Button>
                          ) : (
                            <span className="text-xs text-ink-subtle">—</span>
                          )}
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

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Buat Delegasi Kewenangan"
        description="Maksimal 90 hari dan tidak boleh tumpang tindih."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-[#2A1717] border border-[#5C2B2A] p-3 text-xs text-danger-deep">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label htmlFor="dlg-delegate" className="block text-xs font-semibold text-ink mb-1.5">
              Penerima Delegasi
            </label>
            <select
              id="dlg-delegate"
              value={delegateId}
              onChange={(e) => setDelegateId(e.target.value)}
              className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink"
            >
              {approverOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.title})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="dlg-level" className="block text-xs font-semibold text-ink mb-1.5">
                Jenjang (sesuai peran Anda)
              </label>
              <select
                id="dlg-level"
                value={approverLevel}
                disabled
                aria-readonly="true"
                onChange={(e) => setApproverLevel(e.target.value as ApproverLevel)}
                className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink opacity-80"
              >
                <option value="kepala_unit">Kepala Unit</option>
                <option value="manajer">Manajer</option>
                <option value="direktur">Direktur</option>
              </select>
            </div>
            <div>
              <label htmlFor="dlg-unit" className="block text-xs font-semibold text-ink mb-1.5">
                Unit
              </label>
              <select
                id="dlg-unit"
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
                className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink"
              >
                {UNITS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="dlg-from" className="block text-xs font-semibold text-ink mb-1.5">
                Berlaku Mulai
              </label>
              <input
                id="dlg-from"
                type="date"
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
                className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="dlg-until" className="block text-xs font-semibold text-ink mb-1.5">
                Berakhir
              </label>
              <input
                id="dlg-until"
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="glass-input w-full h-10 px-3 rounded-xl text-sm text-ink"
              />
            </div>
          </div>

          <div>
            <label htmlFor="dlg-reason" className="block text-xs font-semibold text-ink mb-1.5">
              Alasan
            </label>
            <textarea
              id="dlg-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Cuti tahunan atau dinas luar kota..."
              className="glass-input w-full p-3 rounded-xl text-sm text-ink"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary">
              Simpan Delegasi
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        title="Cabut Delegasi"
        description={
          revokeTarget
            ? `Hentikan delegasi dari ${revokeTarget.delegatorName} ke ${revokeTarget.delegateName}.`
            : undefined
        }
      >
        <div className="space-y-4">
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-[#2A1717] border border-[#5C2B2A] p-3 text-xs text-danger-deep">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}
          <div>
            <label htmlFor="dlg-revoke-reason" className="block text-xs font-semibold text-ink mb-1.5">
              Alasan Pencabutan
            </label>
            <textarea
              id="dlg-revoke-reason"
              rows={3}
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="Minimal 5 karakter..."
              className="glass-input w-full p-3 rounded-xl text-sm text-ink"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRevokeTarget(null)}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleRevoke}>
              Konfirmasi Cabut
            </Button>
          </div>
        </div>
      </Modal>
    </PageTransition>
  );
}
