import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  FilePlus2,
  FolderOpen,
  Hourglass,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../core/auth/useAuth';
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

export function ProductionDashboardPage() {
  const { context } = useAuth();
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listSubmissions(supabaseClient as TypedSupabaseClient | null, {
        limit: 50,
        offset: 0,
      });
      setSubmissions(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const total = submissions.length;
  const inProgress = submissions.filter(
    (s) => s.status === 'Pending' || s.status === 'In Review' || s.status === 'On Hold',
  ).length;
  const approved = submissions.filter((s) => s.status === 'Approved').length;
  const rejected = submissions.filter((s) => s.status === 'Rejected').length;

  const cards = [
    { label: 'Total Pengajuan', value: total, Icon: FolderOpen, tint: 'bg-powder text-primary-deep' },
    { label: 'Dalam Proses', value: inProgress, Icon: Hourglass, tint: 'bg-[#FFF6DB] text-warning-deep' },
    { label: 'Disetujui', value: approved, Icon: CheckCircle2, tint: 'bg-[#E5F9EE] text-[#1F7A4A]' },
    { label: 'Ditolak', value: rejected, Icon: XCircle, tint: 'bg-[#FFECEF] text-danger-deep' },
  ];

  return (
    <PageTransition className="space-y-6">
      <StaggerItem>
        <GlassCard variant="elevated" padding="lg" className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#25354C] tracking-tight">
              Selamat datang, {context?.profile?.fullName ?? context?.email}
            </h1>
            <p className="text-sm text-ink-muted mt-1">
              Data pada tampilan ini dimuat langsung dari Supabase sesuai hak akses server (RLS).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <LinkButton
              to="/pengajuan-saya/baru"
              variant="primary"
              leftIcon={<FilePlus2 className="w-4 h-4" />}
            >
              Buat Pengajuan
            </LinkButton>
            <Button
              variant="secondary"
              leftIcon={<RefreshCw className="w-4 h-4" />}
              onClick={() => void loadData()}
            >
              Muat Ulang
            </Button>
          </div>
        </GlassCard>
      </StaggerItem>

      {error && (
        <StaggerItem>
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl bg-[#FFF3F5] border border-[#FFC4CE] p-4 text-xs sm:text-sm text-danger-deep"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        </StaggerItem>
      )}

      <StaggerItem>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {cards.map((c) => {
            const Icon = c.Icon;
            return (
              <GlassCard key={c.label} variant="elevated" padding="md" className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${c.tint}`}>
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="font-display text-2xl font-extrabold text-[#25354C]">
                    {loading ? '—' : c.value}
                  </div>
                  <div className="text-xs font-medium text-ink-muted">{c.label}</div>
                </div>
              </GlassCard>
            );
          })}
        </div>
      </StaggerItem>

      <StaggerItem>
        <GlassCard variant="elevated" padding="md" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#25354C]">Pengajuan Terbaru</h2>
            <Link to="/pengajuan-saya" className="text-xs font-semibold text-primary-deep hover:underline">
              Lihat Semua
            </Link>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-ink-muted">Memuat data dari Supabase...</div>
          ) : submissions.length === 0 ? (
            <EmptyState
              title="Belum ada pengajuan"
              description="Belum terdapat data pengajuan yang dapat Anda akses pada database produksi."
              action={
                <LinkButton to="/pengajuan-saya/baru" variant="primary" size="sm">
                  Buat Pengajuan Pertama
                </LinkButton>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E3EEFA] text-[11px] font-semibold uppercase tracking-wider text-[#7D8EA3]">
                    <th className="py-2.5 pr-3">Nomor</th>
                    <th className="py-2.5 px-3">Judul</th>
                    <th className="py-2.5 px-3">Tanggal</th>
                    <th className="py-2.5 px-3 text-right">Nominal</th>
                    <th className="py-2.5 pl-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF4FC]">
                  {submissions.slice(0, 5).map((sub) => (
                    <tr key={sub.id} className="hover:bg-[#F1F8FF]/70 transition-colors">
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <Link
                          to={`/pengajuan/${sub.id}`}
                          className="text-xs font-bold text-primary-deep hover:underline"
                        >
                          {sub.submissionNumber}
                        </Link>
                      </td>
                      <td className="py-3 px-3 font-semibold text-[#25354C]">{sub.title}</td>
                      <td className="py-3 px-3 text-xs text-ink-muted whitespace-nowrap">
                        {formatDateShortID(sub.createdAt)}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-ink whitespace-nowrap">
                        {formatRupiah(sub.amount)}
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        <StatusBadge
                          status={toBadgeStatus(sub.status)}
                          customLabel={sub.status === 'On Hold' ? 'On Hold' : undefined}
                          size="xs"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
      </StaggerItem>
    </PageTransition>
  );
}
