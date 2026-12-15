import { useMemo, useState } from 'react';
import { ClipboardList, Search } from 'lucide-react';
import { formatDateTimeID } from '../core/formatters';
import type { AuditLog } from '../core/types';
import { PageTransition, StaggerItem } from '../motion';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { EmptyState } from '../components/ui/EmptyState';
import { GlassCard } from '../components/ui/GlassCard';

const ACTION_LABELS: Record<AuditLog['action'], string> = {
  CREATED: 'Draf Dibuat',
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
    return 'bg-[#E5F9EE] text-[#1F7A4A] border-[#BBEFD2]';
  }
  if (action === 'REJECTED' || action === 'CANCELLED' || action === 'DELEGATION_REVOKED' || action === 'RULE_REJECTED') {
    return 'bg-[#FFECEF] text-danger-deep border-[#FFC4CE]';
  }
  return 'bg-powder text-primary-deep border-[#B9DCFA]';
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
        <h1 className="font-display text-xl sm:text-2xl font-bold text-[#25354C] tracking-[-0.02em] leading-tight">
          Audit Trail
        </h1>
        <p className="text-sm text-ink-muted mt-1 leading-relaxed">
          Rekam jejak seluruh aktivitas pengajuan, persetujuan, delegasi, dan tata kelola aturan.
        </p>
      </StaggerItem>

      <StaggerItem>
        <GlassCard variant="elevated" padding="sm" className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#7892B0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="audit-trail-search"
              name="auditSearch"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari aktor, nomor, atau catatan..."
              className="glass-input w-full h-10 pl-10 pr-4 rounded-xl text-sm text-[#25354C]"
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
          />
        ) : (
          <GlassCard variant="elevated" padding="none" className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F4F9FF]/80 border-b border-[#E1EEFC] text-[11px] font-bold uppercase tracking-wider text-[#6F829B]">
                    <th className="py-3.5 px-5">Waktu</th>
                    <th className="py-3.5 px-4">Aktor</th>
                    <th className="py-3.5 px-4">Aktivitas</th>
                    <th className="py-3.5 px-5">Objek & Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBF3FC]">
                  {filtered.map((log) => (
                    <tr key={log.id} className="hover:bg-[#F3F9FF]/75 transition-colors">
                      <td className="py-3.5 px-5 text-xs text-ink-muted whitespace-nowrap">
                        {formatDateTimeID(log.timestamp)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-xs font-bold text-[#25354C]">{log.actorName}</div>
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
                        <div className="text-xs font-semibold text-[#25354C]">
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
