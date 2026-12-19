import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, History, RotateCcw, Search, User } from 'lucide-react';
import { formatDateTimeID } from '../core/formatters';
import type { SubmissionStatus } from '../core/types';
import { PageTransition, StaggerItem } from '../motion';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { GlassCard } from '../components/ui/GlassCard';
import { StatusBadge } from '../components/ui/StatusBadge';

const HISTORY_PAGE_SIZE = 10;

export function ApprovalHistoryPage() {
  const auditLogs = useWorkspaceStore((s) => s.auditLogs);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | SubmissionStatus>('ALL');
  const [actionFilter, setActionFilter] = useState<string>('ALL');
  const [actorFilter, setActorFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);

  const hasActiveFilters =
    query.trim() !== '' || statusFilter !== 'ALL' || actionFilter !== 'ALL' || actorFilter !== 'ALL';

  const resetFilters = () => {
    setQuery('');
    setStatusFilter('ALL');
    setActionFilter('ALL');
    setActorFilter('ALL');
    setPage(1);
  };

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter, actionFilter, actorFilter]);

  const actors = useMemo(() => {
    const unique = new Set(auditLogs.map((l) => l.actorName));
    return Array.from(unique);
  }, [auditLogs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return auditLogs
      .filter((log) => {
        if (statusFilter !== 'ALL' && log.newStatus !== statusFilter) return false;
        if (actionFilter !== 'ALL' && log.action !== actionFilter) return false;
        if (actorFilter !== 'ALL' && log.actorName !== actorFilter) return false;
        if (!q) return true;
        return (
          log.submissionNumber.toLowerCase().includes(q) ||
          log.submissionTitle.toLowerCase().includes(q) ||
          log.actorName.toLowerCase().includes(q) ||
          log.actorRole.toLowerCase().includes(q) ||
          log.note.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [auditLogs, query, statusFilter, actionFilter, actorFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / HISTORY_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * HISTORY_PAGE_SIZE;
  const visibleLogs = useMemo(
    () => filtered.slice(startIdx, startIdx + HISTORY_PAGE_SIZE),
    [filtered, startIdx],
  );

  const actionLabels: Record<string, string> = {
    CREATED: 'Draf Dibuat',
    DRAFT_UPDATED: 'Draf Diperbarui',
    SUBMITTED: 'Pengajuan Dikirim',
    APPROVED_STEP: 'Disetujui Tahap',
    APPROVED_FINAL: 'Persetujuan Akhir',
    REJECTED: 'Ditolak',
    CANCELLED: 'Dibatalkan',
  };

  return (
    <PageTransition className="space-y-5">
      {/* 1. Heading */}
      <StaggerItem className="min-w-0">
        <h1 className="font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em] leading-tight">
          Riwayat Persetujuan
        </h1>
        <p className="text-sm text-ink-muted mt-1 leading-relaxed">
          Riwayat keputusan persetujuan dan penolakan.
        </p>
      </StaggerItem>

      {/* 2. Filter Bar */}
      <StaggerItem>
        <GlassCard variant="elevated" padding="sm">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="md:col-span-4 relative">
              <Search
                className="w-4 h-4 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="history-search"
                name="historySearch"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nomor, judul, catatan keputusan..."
                aria-label="Cari riwayat persetujuan"
                className="glass-input w-full h-10 pl-10 pr-4 rounded-xl text-sm text-ink"
              />
            </div>

            <div className="md:col-span-3">
              <select
                id="history-status-filter"
                name="historyStatus"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | SubmissionStatus)}
                aria-label="Filter berdasarkan status hasil"
                className="glass-input w-full h-10 px-3 rounded-xl text-xs font-semibold text-ink"
              >
                <option value="ALL">Semua Status Hasil</option>
                <option value="Approved">Disetujui</option>
                <option value="In Review">Dalam Proses</option>
                <option value="Pending">Menunggu</option>
                <option value="Rejected">Ditolak</option>
                <option value="Cancelled">Dibatalkan</option>
                <option value="Draft">Draf</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                id="history-action-filter"
                name="historyAction"
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                aria-label="Filter berdasarkan jenis aksi"
                className="glass-input w-full h-10 px-3 rounded-xl text-xs font-semibold text-ink"
              >
                <option value="ALL">Semua Aksi</option>
                <option value="SUBMITTED">Pengajuan Dikirim</option>
                <option value="APPROVED_STEP">Disetujui Tahap</option>
                <option value="APPROVED_FINAL">Persetujuan Akhir</option>
                <option value="REJECTED">Ditolak</option>
                <option value="CANCELLED">Dibatalkan</option>
                <option value="CREATED">Draf Dibuat</option>
                <option value="DRAFT_UPDATED">Draf Diperbarui</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                id="history-actor-filter"
                name="historyActor"
                value={actorFilter}
                onChange={(e) => setActorFilter(e.target.value)}
                aria-label="Filter berdasarkan aktor"
                className="glass-input w-full h-10 px-3 rounded-xl text-xs font-semibold text-ink"
              >
                <option value="ALL">Semua Aktor ({actors.length})</option>
                {actors.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {hasActiveFilters && (
            <div className="flex items-center justify-between pt-2.5 mt-2.5 border-t border-border-soft text-xs">
              <span className="text-ink-muted">
                Menampilkan <strong className="text-ink">{filtered.length}</strong> catatan
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-semibold text-primary-deep hover:bg-powder/70 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset Filter
              </button>
            </div>
          )}
        </GlassCard>
      </StaggerItem>

      {/* 3. Audit Log List */}
      <StaggerItem>
        {filtered.length === 0 ? (
          <EmptyState
            icon={<History className="w-7 h-7" />}
            title="Riwayat tidak ditemukan"
            description="Tidak ada entri yang cocok dengan filter."
            action={
              hasActiveFilters ? (
                <Button variant="secondary" size="sm" onClick={resetFilters}>
                  Reset Filter
                </Button>
              ) : undefined
            }
          />
        ) : (
          <GlassCard variant="elevated" padding="none" className="overflow-hidden">
            <div className="divide-y divide-border-soft">
              {visibleLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-4 sm:p-5 hover:bg-surface-hover transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        to={`/pengajuan/${log.submissionId}`}
                        className="text-xs font-bold text-primary-deep hover:underline"
                      >
                        {log.submissionNumber}
                      </Link>
                      <span className="px-2 py-0.5 rounded-md bg-surface-soft border border-border-soft text-ink-muted text-[11px] font-semibold">
                        {actionLabels[log.action] ?? log.action}
                      </span>
                      <StatusBadge status={log.newStatus} size="xs" />
                    </div>

                    <Link
                      to={`/pengajuan/${log.submissionId}`}
                      className="font-semibold text-sm text-ink hover:text-primary-deep block"
                    >
                      {log.submissionTitle}
                    </Link>

                    <p className="text-xs text-ink-muted bg-surface-soft rounded-xl px-3 py-2 border border-border-soft leading-relaxed">
                      "{log.note}"
                    </p>
                  </div>

                  <div className="flex sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-2 shrink-0 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-ink">
                      <User className="w-3.5 h-3.5 text-primary" />
                      <span>{log.actorName}</span>
                      <span className="text-ink-muted font-normal">({log.actorRole})</span>
                    </div>
                    <div className="text-[11px] text-ink-subtle tabular-nums">
                      {formatDateTimeID(log.timestamp)}
                    </div>
                    <Link
                      to={`/pengajuan/${log.submissionId}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary-deep hover:underline"
                    >
                      Buka Dokumen <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
            {filtered.length > HISTORY_PAGE_SIZE && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-t border-border-soft text-xs">
                <span className="text-ink-muted">
                  Menampilkan{' '}
                  <strong className="text-ink">
                    {startIdx + 1}–{Math.min(startIdx + HISTORY_PAGE_SIZE, filtered.length)}
                  </strong>{' '}
                  dari <strong className="text-ink">{filtered.length}</strong> catatan
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Halaman sebelumnya"
                  >
                    Sebelumnya
                  </Button>
                  <span className="px-2 font-semibold text-ink tabular-nums">
                    {safePage} / {totalPages}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Halaman berikutnya"
                  >
                    Berikutnya
                  </Button>
                </div>
              </div>
            )}
          </GlassCard>
        )}
      </StaggerItem>
    </PageTransition>
  );
}
