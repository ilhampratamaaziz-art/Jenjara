import React, { useMemo, useState } from 'react';
import { AlertCircle, Ban, Plus, UserCheck } from 'lucide-react';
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

function statusBadge(status: DemoDelegation['status']) {
  if (status === 'ACTIVE') return 'bg-[#E5F9EE] text-[#1F7A4A] border-[#BBEFD2]';
  if (status === 'REVOKED') return 'bg-[#FFECEF] text-danger-deep border-[#FFC4CE]';
  return 'bg-[#F1F5F9] text-ink-muted border-[#CBD5E1]';
}

function statusLabel(status: DemoDelegation['status']) {
  if (status === 'ACTIVE') return 'Aktif';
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

  const canCreate = activeUser.role === 'approver';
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
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#25354C] tracking-[-0.02em] leading-tight">
            Delegasi Kewenangan
          </h1>
          <p className="text-sm text-ink-muted mt-1 leading-relaxed">
            Pengalihan sementara wewenang persetujuan maksimal 90 hari.
          </p>
        </div>
        <Button
          variant="primary"
          disabled={!canCreate}
          leftIcon={<Plus className="w-4 h-4" />}
          onClick={() => {
            setFormError(null);
            setDelegateId(approverOptions[0]?.id ?? 'usr-mgr-01');
            setApproverLevel(activeUser.approverLevel ?? 'kepala_unit');
            setUnitId(activeUser.unitId || UNITS[0].id);
            setCreateOpen(true);
          }}
          className="shrink-0"
        >
          Buat Delegasi
        </Button>
      </StaggerItem>

      {!canCreate && (
        <StaggerItem>
          <div className="rounded-xl bg-[#F4F9FF] border border-[#D4E6FA] px-4 py-3 text-xs text-[#4A617B]">
            Beralih ke peran <strong>Kepala Unit</strong>, <strong>Manajer</strong>, atau{' '}
            <strong>Direktur</strong> untuk membuat atau mencabut delegasi.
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
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F4F9FF]/80 border-b border-[#E1EEFC] text-[11px] font-bold uppercase tracking-wider text-[#6F829B]">
                    <th className="py-3.5 px-5">Pemberi → Penerima</th>
                    <th className="py-3.5 px-4">Lingkup</th>
                    <th className="py-3.5 px-4">Periode</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBF3FC]">
                  {delegations.map((dlg) => {
                    const canRevoke =
                      dlg.status === 'ACTIVE' && (dlg.delegatorId === activeUser.id || isDirektur);
                    return (
                      <tr key={dlg.id} className="hover:bg-[#F3F9FF]/75 transition-colors">
                        <td className="py-4 px-5">
                          <div className="font-semibold text-[#25354C]">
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
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadge(dlg.status)}`}
                          >
                            {statusLabel(dlg.status)}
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
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-[#FFF3F5] border border-[#FFC4CE] p-3 text-xs text-danger-deep">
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
              className="glass-input w-full h-10 px-3 rounded-xl text-sm text-[#25354C]"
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
                Jenjang
              </label>
              <select
                id="dlg-level"
                value={approverLevel}
                onChange={(e) => setApproverLevel(e.target.value as ApproverLevel)}
                className="glass-input w-full h-10 px-3 rounded-xl text-sm text-[#25354C]"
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
                className="glass-input w-full h-10 px-3 rounded-xl text-sm text-[#25354C]"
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
                className="glass-input w-full h-10 px-3 rounded-xl text-sm text-[#25354C]"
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
                className="glass-input w-full h-10 px-3 rounded-xl text-sm text-[#25354C]"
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
              className="glass-input w-full p-3 rounded-xl text-sm text-[#25354C]"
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
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-[#FFF3F5] border border-[#FFC4CE] p-3 text-xs text-danger-deep">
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
              className="glass-input w-full p-3 rounded-xl text-sm text-[#25354C]"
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
