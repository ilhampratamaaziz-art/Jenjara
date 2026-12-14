import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Eye, RefreshCw } from 'lucide-react';
import { supabaseClient } from '../../core/supabase';
import type { TypedSupabaseClient } from '../../services/serviceUtils';
import {
  listCurrentApprovalInbox,
  type SubmissionApprovalRecord,
} from '../../services/approvals.service';
import { PageTransition, StaggerItem } from '../../motion';
import { Button, LinkButton } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { GlassCard } from '../../components/ui/GlassCard';

export function ProductionApprovalInboxPage() {
  const [items, setItems] = useState<SubmissionApprovalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadInbox = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listCurrentApprovalInbox(supabaseClient as TypedSupabaseClient | null);
      setItems(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat antrean persetujuan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  return (
    <PageTransition className="space-y-5">
      <StaggerItem className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#25354C] tracking-tight">
            Approval Inbox
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Tahap persetujuan aktif yang dapat Anda akses berdasarkan otorisasi server (RLS).
          </p>
        </div>
        <Button variant="secondary" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadInbox()}>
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
            Memuat antrean persetujuan...
          </GlassCard>
        ) : items.length === 0 ? (
          <EmptyState
            title="Antrean persetujuan kosong"
            description="Tidak ada tahap persetujuan aktif yang menunggu tindakan Anda saat ini."
          />
        ) : (
          <GlassCard variant="elevated" padding="none" className="overflow-hidden">
            <div className="divide-y divide-[#EBF3FC]">
              {items.map((item) => (
                <div key={item.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-primary-deep">
                      Tahap {item.stepOrder}: {item.roleLabelSnapshot} ({item.approverLevel})
                    </div>
                    <div className="text-sm font-semibold text-[#25354C] mt-0.5">
                      {item.assignedApproverNameSnapshot} — {item.subtitleSnapshot}
                    </div>
                    <Link
                      to={`/pengajuan/${item.submissionId}`}
                      className="text-xs text-ink-muted hover:underline"
                    >
                      Lihat Pengajuan
                    </Link>
                  </div>
                  <LinkButton
                    to={`/approval-inbox/${item.id}`}
                    variant="primary"
                    size="sm"
                    leftIcon={<Eye className="w-3.5 h-3.5" />}
                  >
                    Tinjau
                  </LinkButton>
                </div>
              ))}
            </div>
          </GlassCard>
        )}
      </StaggerItem>
    </PageTransition>
  );
}
