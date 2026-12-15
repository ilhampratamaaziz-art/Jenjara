import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, History, RefreshCw } from 'lucide-react';
import { formatDateTimeID } from '../../core/formatters';
import { supabaseClient } from '../../core/supabase';
import type { TypedSupabaseClient } from '../../services/serviceUtils';
import {
  listSubmissions,
  type SubmissionRecord,
} from '../../services/submissions.service';
import { PageTransition, StaggerItem } from '../../motion';
import { Button } from '../../components/ui/Button';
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

/**
 * Production history summary reading exclusively from Supabase (never Demo seed data).
 * Detailed timeline events are accessible per submission via `/pengajuan/:id`.
 */
export function ProductionApprovalHistoryPage() {
  const [records, setRecords] = useState<SubmissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listSubmissions(supabaseClient as TypedSupabaseClient | null, {
        limit: 50,
        offset: 0,
      });
      setRecords(
        rows.filter(
          (r) => r.status === 'Approved' || r.status === 'Rejected' || r.status === 'Cancelled',
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat riwayat persetujuan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  return (
    <PageTransition className="space-y-5">
      <StaggerItem className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#25354C] tracking-[-0.02em] leading-tight">
            Riwayat Persetujuan
          </h1>
          <p className="text-sm text-ink-muted mt-1 leading-relaxed">
            Pengajuan yang telah selesai diproses.
          </p>
        </div>
        <Button variant="secondary" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadHistory()}>
          Muat Ulang
        </Button>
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
            Memuat riwayat persetujuan...
          </GlassCard>
        ) : records.length === 0 ? (
          <EmptyState
            icon={<History className="w-7 h-7" />}
            title="Belum ada riwayat keputusan"
            description="Keputusan yang telah selesai akan tampil di sini."
          />
        ) : (
          <GlassCard variant="elevated" padding="none" className="overflow-hidden">
            <div className="divide-y divide-[#EBF3FC]">
              {records.map((rec) => (
                <div key={rec.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Link to={`/pengajuan/${rec.id}`} className="text-xs font-bold text-primary-deep hover:underline">
                        {rec.submissionNumber}
                      </Link>
                      <StatusBadge status={toBadgeStatus(rec.status)} size="xs" />
                    </div>
                    <div className="text-sm font-semibold text-[#25354C] mt-0.5">{rec.title}</div>
                  </div>
                  <div className="text-xs text-ink-muted">
                    {formatDateTimeID(rec.completedAt ?? rec.updatedAt)}
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>
        )}
      </StaggerItem>
    </PageTransition>
  );
}
