import { useMemo, useState } from 'react';
import { ClipboardList, Search } from 'lucide-react';
import { formatDateTimeID } from '../core/formatters';
import type { AuditLog } from '../core/types';
import { PageTransition, StaggerItem } from '../motion';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { GlassCard } from '../components/ui/GlassCard';

const ACTION_LABELS: Record<AuditLog['action'], string> = {
  CREATED: 'Draf Dibuat',
  DRAFT_UPDATED: 'Draf Diperbarui',
  SUBMITTED: 'Diajukan',
  APPROVED_STEP: 'Tahap Disetujui',
  APPROVED_FINAL: 'Disetujui Final',
  REJECTED: 'Ditolak',
  CANCELLED: 'Dibatalkan',
  DELEGATION_CREATED: 'Delegasi Dibuat',
  DELEGATION_REVOKED: 'Delegasi Dicabut',
  RULE_PROPOSED: 'Aturan Diusulkan',
  RULE_APPROVED: 'Aturan Disetujui',
  RULE_REJECTED: 'Aturan Ditolak',
};

function actionBadge(action: AuditLog['action']) {
  if (action === 'APPROVED_FINAL' || action === 'APPROVED_STEP' || action === 'RULE_APPROVED' || action === 'DELEGATION_CREATED') {
    return 'bg-[#16271D] text-success-deep border-[#2C563E]';
  }
  if (action === 'REJECTED' || action === 'CANCELLED' || action === 'DELEGATION_REVOKED' || action === 'RULE_REJECTED') {
    return 'bg-[#2A1717] text-danger-deep border-[#5C2B2A]';
  }
  return 'bg-powder text-primary-deep border-primary/45';
}

export function AuditTrailPage() {
  const auditLogs = useWorkspaceStore((s) => s.auditLogs);
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('ALL');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (actionFilter !== 'ALL' && log.action !== actionFilter) return false;
      if (!q) return true;
      return (
        log.actorName.toLowerCase().includes(q) ||
        log.submissionTitle.toLowerCase().includes(q) ||
        log.submissionNumber.toLowerCase().includes(q) ||
        log.note.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, actionFilter, query]);

  return (
    <PageTransition className="space-y-5">
      <StaggerItem>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em] leading-tight">
          Audit Trail
        </h1>
        <p className="text-sm text-ink-muted mt-1 leading-relaxed">
          Rekam jejak seluruh aktivitas pengajuan, persetujuan, delegasi, dan tata kelola aturan.
        </p>
      </StaggerItem>

      <StaggerItem>
        <GlassCard variant="elevated" padding="sm" className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              id="audit-trail-search"
              name="auditSearch"
              type="search"
              aria-label="Cari aktor, nomor, atau catatan audit"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari aktor, nomor, atau catatan..."
              className="glass-input w-full h-10 pl-10 pr-4 rounded-xl text-sm text-ink"
            />
          </div>
          <select
            id="audit-trail-action-filter"
            name="actionFilter"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            aria-label="Filter aktivitas audit"
            className="glass-input h-10 px-3 rounded-xl text-xs font-semibold text-ink"
          >
            <option value="ALL">Semua Aktivitas</option>
            {Object.entries(ACTION_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </GlassCard>
      </StaggerItem>

      <StaggerItem>
        {filtered.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="w-7 h-7" />}
            title="Tidak ada catatan aktivitas"
            description="Ubah filter pencarian untuk melihat aktivitas lain."
            action={
              (query.trim() !== '' || actionFilter !== 'ALL') ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setQuery('');
                    setActionFilter('ALL');
                  }}
                >
                  Reset Filter
                </Button>
              ) : undefined
            }
          />
        ) : (
          <GlassCard variant="elevated" padding="none" className="overflow-hidden">
            {/* Mobile-friendly card list */}
            <div className="md:hidden divide-y divide-border-soft">
              {filtered.map((log) => (
                <div key={`m-${log.id}`} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-ink">{log.actorName}</div>
                      <div className="text-[11px] text-ink-subtle">{log.actorRole}</div>
                    </div>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${actionBadge(log.action)}`}
                    >
                      {ACTION_LABELS[log.action]}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-ink leading-snug">
                    {log.submissionNumber} — {log.submissionTitle}
                  </div>
                  {log.note && (
                    <div className="text-xs text-ink-muted leading-relaxed">{log.note}</div>
                  )}
                  <div className="text-[11px] text-ink-subtle tabular-nums">
                    {formatDateTimeID(log.timestamp)}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop & tablet table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-surface-soft border-b border-border-soft text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
                    <th className="py-3.5 px-5">Waktu</th>
                    <th className="py-3.5 px-4">Aktor</th>
                    <th className="py-3.5 px-4">Aktivitas</th>
                    <th className="py-3.5 px-5">Objek & Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-soft">
                  {filtered.map((log) => (
                    <tr key={log.id} className="hover:bg-surface-hover transition-colors">
                      <td className="py-3.5 px-5 text-xs text-ink-muted whitespace-nowrap">
                        {formatDateTimeID(log.timestamp)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-xs font-bold text-ink">{log.actorName}</div>
                        <div className="text-[11px] text-ink-subtle">{log.actorRole}</div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${actionBadge(log.action)}`}
                        >
                          {ACTION_LABELS[log.action]}
                        </span>
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="text-xs font-semibold text-ink">
                          {log.submissionNumber} — {log.submissionTitle}
                        </div>
                        {log.note && <div className="text-xs text-ink-muted mt-0.5">{log.note}</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </GlassCard>
        )}
      </StaggerItem>
    </PageTransition>
  );
}
