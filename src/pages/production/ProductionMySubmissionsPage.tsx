import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ChevronLeft, ChevronRight, Eye, FilePlus2, Search } from 'lucide-react';
import { formatDateShortID, formatRupiah } from '../../core/formatters';
import { supabaseClient } from '../../core/supabase';
import type { TypedSupabaseClient } from '../../services/serviceUtils';
import { listSubmissions, type SubmissionRecord } from '../../services/submissions.service';
import { PageTransition, StaggerItem } from '../../motion';
import { Button, LinkButton } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { GlassCard } from '../../components/ui/GlassCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import type { SubmissionStatus } from '../../core/types';

const PAGE_SIZE = 10;
const STATUS_OPTIONS = ['ALL', 'Draft', 'Pending', 'In Review', 'On Hold', 'Approved', 'Rejected', 'Cancelled'];

function toBadgeStatus(status: string): SubmissionStatus {
  if (
    status === 'Draft' ||
    status === 'Pending' ||
    status === 'In Review' ||
    status === 'Approved' ||
    status === 'Rejected' ||
    status === 'Cancelled'
  ) {
    return status;
  }
  return 'Pending';
}

export function ProductionMySubmissionsPage() {
  const [items, setItems] = useState<SubmissionRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPage = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listSubmissions(supabaseClient as TypedSupabaseClient | null, {
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setItems(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar pengajuan.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    void loadPage();
  }, [loadPage]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (s) =>
        s.submissionNumber.toLowerCase().includes(q) ||
        s.title.toLowerCase().includes(q) ||
        s.submissionType.toLowerCase().includes(q),
    );
  }, [items, query]);

  return (
    <PageTransition className="space-y-5">
      <StaggerItem className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#25354C] tracking-[-0.02em] leading-tight">
            Pengajuan Saya
          </h1>
          <p className="text-sm text-ink-muted mt-1 leading-relaxed">
            Daftar pengajuan.
          </p>
        </div>
        <LinkButton
          to="/pengajuan-saya/baru"
          variant="primary"
          leftIcon={<FilePlus2 className="w-4 h-4" />}
          className="shrink-0"
        >
          Buat Pengajuan
        </LinkButton>
      </StaggerItem>

      <StaggerItem>
        <GlassCard variant="elevated" padding="sm" className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#7892B0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="prod-submissions-search"
              name="submissionsSearch"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari pada halaman ini..."
              className="glass-input w-full h-10 pl-10 pr-4 rounded-xl text-sm text-[#25354C]"
            />
          </div>
          <select
            id="prod-submissions-status-filter"
            name="statusFilter"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
            aria-label="Filter status pengajuan"
            className="glass-input h-10 px-3 rounded-xl text-xs font-semibold text-ink"
          >
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st === 'ALL' ? 'Semua Status' : st}
              </option>
            ))}
          </select>
        </GlassCard>
      </StaggerItem>

      {error && (
        <StaggerItem>
          <div role="alert" className="flex items-start gap-2.5 rounded-2xl bg-[#FFF3F5] border border-[#FFC4CE] p-4 text-xs sm:text-sm text-danger-deep">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        </StaggerItem>
      )}

      <StaggerItem>
        {loading ? (
          <GlassCard variant="elevated" padding="lg" className="text-center text-xs text-ink-muted">
            Memuat daftar pengajuan...
          </GlassCard>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="Tidak ada pengajuan"
            description="Tidak ada data yang cocok dengan filter saat ini."
          />
        ) : (
          <GlassCard variant="elevated" padding="none" className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F4F9FF]/80 border-b border-[#E1EEFC] text-[11px] font-bold uppercase tracking-wider text-[#6F829B]">
                    <th className="py-3.5 px-5">Nomor & Judul</th>
                    <th className="py-3.5 px-4">Tanggal</th>
                    <th className="py-3.5 px-4 text-right">Nominal</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBF3FC]">
                  {filtered.map((sub) => (
                    <tr key={sub.id} className="hover:bg-[#F3F9FF]/75 transition-colors">
                      <td className="py-4 px-5">
                        <div className="text-xs font-bold text-primary-deep">{sub.submissionNumber}</div>
                        <Link to={`/pengajuan/${sub.id}`} className="font-semibold text-[#25354C] hover:text-primary-deep">
                          {sub.title}
                        </Link>
                      </td>
                      <td className="py-4 px-4 text-xs text-ink-muted whitespace-nowrap">
                        {formatDateShortID(sub.createdAt)}
                      </td>
                      <td className="py-4 px-4 text-right font-semibold text-[#25354C] whitespace-nowrap">
                        {formatRupiah(sub.amount)}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <StatusBadge
                          status={toBadgeStatus(sub.status)}
                          customLabel={sub.status === 'On Hold' ? 'On Hold' : undefined}
                          size="xs"
                        />
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <LinkButton to={`/pengajuan/${sub.id}`} variant="soft" size="sm" leftIcon={<Eye className="w-3.5 h-3.5" />}>
                          Detail
                        </LinkButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between px-5 py-3 border-t border-[#EBF3FC] text-xs">
              <span className="text-ink-muted">Halaman {page + 1}</span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page === 0}
                  leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={items.length < PAGE_SIZE}
                  rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          </GlassCard>
        )}
      </StaggerItem>
    </PageTransition>
  );
}
