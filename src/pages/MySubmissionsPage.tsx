import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  Eye,
  FilePlus2,
  Filter,
  RotateCcw,
  Search,
  UserCheck,
} from 'lucide-react';
import { formatDateShortID, formatRupiah } from '../core/formatters';
import { getCurrentApproverStep } from '../core/routingEngine';
import { SUBMISSION_TYPES } from '../core/seedData';
import type { SubmissionStatus, SubmissionType } from '../core/types';
import { PageTransition, StaggerItem } from '../motion';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { Button, LinkButton } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { GlassCard } from '../components/ui/GlassCard';
import { StatusBadge } from '../components/ui/StatusBadge';

const STATUS_FILTERS: Array<{ value: 'ALL' | SubmissionStatus; label: string }> = [
  { value: 'ALL', label: 'Semua Status' },
  { value: 'Pending', label: 'Menunggu' },
  { value: 'In Review', label: 'Dalam Proses' },
  { value: 'Approved', label: 'Disetujui' },
  { value: 'Rejected', label: 'Ditolak' },
  { value: 'Draft', label: 'Draf' },
  { value: 'Cancelled', label: 'Dibatalkan' },
];

type SortOption = 'newest' | 'oldest' | 'amount_desc' | 'amount_asc';

export function MySubmissionsPage() {
  const submissions = useWorkspaceStore((s) => s.submissions);
  const activeUser = useWorkspaceStore((s) => s.getActiveUser());

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | SubmissionStatus>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | SubmissionType>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [scope, setScope] = useState<'all' | 'mine'>(
    activeUser.role === 'applicant' ? 'mine' : 'all',
  );

  useEffect(() => {
    setScope(activeUser.role === 'applicant' ? 'mine' : 'all');
  }, [activeUser.role]);

  const hasActiveFilters =
    query.trim() !== '' || statusFilter !== 'ALL' || typeFilter !== 'ALL' || sortBy !== 'newest';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = submissions.filter((sub) => {
      if (scope === 'mine' && activeUser.role === 'applicant' && sub.applicantId !== activeUser.id) {
        return false;
      }
      if (statusFilter !== 'ALL' && sub.status !== statusFilter) {
        return false;
      }
      if (typeFilter !== 'ALL' && sub.type !== typeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        sub.submissionNumber.toLowerCase().includes(q) ||
        sub.title.toLowerCase().includes(q) ||
        sub.unitName.toLowerCase().includes(q) ||
        sub.type.toLowerCase().includes(q) ||
        sub.applicantName.toLowerCase().includes(q)
      );
    });

    return [...matched].sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === 'amount_desc') {
        return b.amount - a.amount;
      }
      if (sortBy === 'amount_asc') {
        return a.amount - b.amount;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [submissions, scope, activeUser, statusFilter, typeFilter, sortBy, query]);

  return (
    <PageTransition className="space-y-5">
      {/* 1. Heading + Primary CTA */}
      <StaggerItem className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em] leading-tight">
            Pengajuan Saya
          </h1>
          <p className="text-sm text-ink-muted mt-1 leading-relaxed">
            Daftar pengajuan dan status persetujuan.
          </p>
        </div>
        <LinkButton
          to="/pengajuan-saya/baru"
          variant="primary"
          size="lg"
          leftIcon={<FilePlus2 className="w-4 h-4" />}
          className="shrink-0"
        >
          Buat Pengajuan Baru
        </LinkButton>
      </StaggerItem>

      {/* 2. Filter & Search Controls */}
      <StaggerItem>
        <GlassCard variant="elevated" padding="sm" className="space-y-3">
          <div className="flex flex-col xl:flex-row xl:flex-wrap gap-3 items-stretch xl:items-center justify-between">
            <div className="relative flex-1 min-w-0 xl:min-w-52 max-w-md">
              <Search
                className="w-4 h-4 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="my-submissions-search"
                name="submissionsSearch"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nomor, judul, atau unit..."
                aria-label="Cari daftar pengajuan"
                className="glass-input w-full h-10 pl-10 pr-4 rounded-xl text-sm text-ink placeholder:text-ink-subtle"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                id="my-submissions-type-filter"
                name="submissionsTypeFilter"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'ALL' | SubmissionType)}
                aria-label="Filter jenis pengajuan"
                className="glass-input h-10 px-3 rounded-xl text-xs font-semibold text-ink"
              >
                <option value="ALL">Semua Jenis</option>
                {SUBMISSION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <div className="relative flex items-center">
                <ArrowUpDown
                  className="w-3.5 h-3.5 text-ink-subtle absolute left-3 pointer-events-none"
                  aria-hidden="true"
                />
                <select
                  id="my-submissions-sort"
                  name="submissionsSort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  aria-label="Urutkan pengajuan"
                  className="glass-input h-10 pl-8 pr-3 rounded-xl text-xs font-semibold text-ink"
                >
                  <option value="newest">Terbaru</option>
                  <option value="oldest">Terlama</option>
                  <option value="amount_desc">Nominal Tertinggi</option>
                  <option value="amount_asc">Nominal Terendah</option>
                </select>
              </div>

              {activeUser.role === 'applicant' && (
                <div
                  className="inline-flex rounded-xl bg-surface-soft p-1 border border-powder"
                  role="group"
                  aria-label="Cakupan pengajuan"
                >
                  <button
                    type="button"
                    onClick={() => setScope('mine')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      scope === 'mine'
                        ? 'bg-surface text-primary-deep shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    Milik Saya
                  </button>
                  <button
                    type="button"
                    onClick={() => setScope('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      scope === 'all'
                        ? 'bg-surface text-primary-deep shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    Semua Unit ({submissions.length})
                  </button>
                </div>
              )}

              <div className="flex items-center gap-1.5 text-xs text-ink-muted ml-auto lg:ml-0">
                <Filter className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                <span className="font-semibold text-ink">{filtered.length}</span> dokumen
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setStatusFilter('ALL');
                    setTypeFilter('ALL');
                    setSortBy('newest');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-primary-deep hover:bg-powder/70 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            {STATUS_FILTERS.map((item) => {
              const active = statusFilter === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setStatusFilter(item.value)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                    active
                      ? 'bg-powder text-primary-deep border-primary'
                      : 'bg-surface-soft text-ink-muted border-border-soft hover:bg-surface-hover hover:border-primary/45'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </GlassCard>
      </StaggerItem>

      {/* 3. Responsive Data Table / Mobile Cards */}
      <StaggerItem>
        {filtered.length === 0 ? (
          <EmptyState
            title="Tidak ada pengajuan ditemukan"
            description="Ubah filter pencarian atau buat pengajuan baru."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setQuery('');
                    setStatusFilter('ALL');
                    setTypeFilter('ALL');
                    setSortBy('newest');
                    setScope('all');
                  }}
                >
                  Reset Filter
                </Button>
                <LinkButton
                  to="/pengajuan-saya/baru"
                  variant="primary"
                  size="sm"
                  leftIcon={<FilePlus2 className="w-4 h-4" />}
                >
                  Buat Pengajuan
                </LinkButton>
              </div>
            }
          />
        ) : (
          <GlassCard variant="elevated" padding="none" className="overflow-hidden">
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-soft border-b border-border-soft text-xs font-medium text-ink-subtle">
                    <th className="py-3 px-4">No. & pengajuan</th>
                    <th className="py-3 px-3">Unit & tanggal</th>
                    <th className="py-3 px-3 text-right">Nominal</th>
                    <th className="py-3 px-3">Penyetuju saat ini</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-soft text-sm">
                  {filtered.map((sub) => {
                    const currentStep = getCurrentApproverStep(sub);
                    return (
                      <tr key={sub.id} className="hover:bg-surface-hover focus-within:bg-surface-hover transition-colors">
                        <td className="py-3.5 px-4 max-w-60">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-primary-deep">
                              {sub.submissionNumber}
                            </span>
                            <span className="text-[11px] px-2 py-0.5 rounded-md bg-surface-soft border border-border-soft text-ink-muted font-medium">
                              {sub.type}
                            </span>
                          </div>
                          <Link
                            to={`/pengajuan/${sub.id}`}
                            className="font-semibold text-ink hover:text-primary-deep mt-1 block line-clamp-1"
                          >
                            {sub.title}
                          </Link>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="text-xs font-semibold text-ink">{sub.unitName}</div>
                          <div className="text-[11px] text-ink-muted mt-0.5">
                            {formatDateShortID(sub.createdAt)} • {sub.applicantName}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="font-display font-bold text-ink tabular-nums">
                            {formatRupiah(sub.amount)}
                          </div>
                          <div className="text-[11px] text-ink-muted">
                            {sub.approvalRoute.length} tingkat
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {currentStep ? (
                            <div className="inline-flex items-center gap-2 text-xs">
                              <span className="w-7 h-7 rounded-lg bg-surface-soft border border-border-soft text-ink-muted flex items-center justify-center shrink-0">
                                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              </span>
                              <div>
                                <div className="font-semibold text-ink">
                                  {currentStep.roleLabel}
                                </div>
                                <div className="text-[11px] text-ink-muted">
                                  {currentStep.approverName}
                                </div>
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-ink-subtle">
                              {sub.status === 'Approved'
                                ? 'Selesai disetujui'
                                : sub.status === 'Rejected'
                                  ? 'Berhenti (Ditolak)'
                                  : sub.status === 'Draft'
                                    ? 'Belum dikirim'
                                    : 'Dibatalkan'}
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap">
                          <StatusBadge status={sub.status} />
                        </td>
                        <td className="py-4 px-5 text-right whitespace-nowrap">
                          <LinkButton
                            to={`/pengajuan/${sub.id}`}
                            variant="soft"
                            size="sm"
                            leftIcon={<Eye className="w-3.5 h-3.5" />}
                          >
                            Detail
                          </LinkButton>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Responsive Card List */}
            <div className="lg:hidden divide-y divide-border-soft">
              {filtered.map((sub) => {
                const currentStep = getCurrentApproverStep(sub);
                return (
                  <Link
                    key={sub.id}
                    to={`/pengajuan/${sub.id}`}
                    className="block p-4 hover:bg-surface-hover transition-colors space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-primary-deep">
                        {sub.submissionNumber}
                      </span>
                      <StatusBadge status={sub.status} size="xs" />
                    </div>
                    <div className="font-semibold text-sm text-ink leading-snug">
                      {sub.title}
                    </div>
                    <div className="flex items-center justify-between text-xs text-ink-muted">
                      <span>
                        {sub.unitName} • {formatDateShortID(sub.createdAt)}
                      </span>
                      <span className="font-display font-bold text-ink">
                        {formatRupiah(sub.amount)}
                      </span>
                    </div>
                    {currentStep && (
                      <div className="text-[11px] font-medium text-primary-deep bg-powder rounded-lg px-2.5 py-1.5 inline-flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5" />
                        Menunggu {currentStep.roleLabel} ({currentStep.approverName})
                      </div>
                    )}
                  </Link>
                );
              })}
            </div>
          </GlassCard>
        )}
      </StaggerItem>
    </PageTransition>
  );
}
