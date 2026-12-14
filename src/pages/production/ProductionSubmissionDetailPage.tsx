import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Ban, Send } from 'lucide-react';
import { useAuth } from '../../core/auth/useAuth';
import { formatDateTimeID, formatRupiah } from '../../core/formatters';
import { supabaseClient } from '../../core/supabase';
import type { TypedSupabaseClient } from '../../services/serviceUtils';
import {
  listApprovalsForSubmission,
  type SubmissionApprovalRecord,
} from '../../services/approvals.service';
import {
  cancelDraft,
  getSubmissionById,
  getSubmissionTimeline,
  submitSubmission,
  type SubmissionRecord,
  type SubmissionTimelineEventRecord,
} from '../../services/submissions.service';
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

export function ProductionSubmissionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { context } = useAuth();
  const [submission, setSubmission] = useState<SubmissionRecord | null>(null);
  const [approvals, setApprovals] = useState<SubmissionApprovalRecord[]>([]);
  const [timeline, setTimeline] = useState<SubmissionTimelineEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const client = supabaseClient as TypedSupabaseClient | null;
      const sub = await getSubmissionById(client, id);
      setSubmission(sub);
      if (sub) {
        const [steps, events] = await Promise.all([
          listApprovalsForSubmission(client, sub.id),
          getSubmissionTimeline(client, sub.id),
        ]);
        setApprovals(steps);
        setTimeline(events);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat detail pengajuan.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleSubmitDraft = async () => {
    if (!submission || actionBusy) return;
    setActionBusy(true);
    setError(null);
    try {
      await submitSubmission(supabaseClient as TypedSupabaseClient | null, submission.id);
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim draf.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancelDraft = async () => {
    if (!submission || actionBusy) return;
    setActionBusy(true);
    setError(null);
    try {
      await cancelDraft(
        supabaseClient as TypedSupabaseClient | null,
        submission.id,
        'Dibatalkan oleh pemohon dari halaman detail.',
      );
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membatalkan draf.');
    } finally {
      setActionBusy(false);
    }
  };

  if (loading) {
    return (
      <PageTransition>
        <GlassCard variant="elevated" padding="lg" className="text-center text-xs text-ink-muted">
          Memuat detail pengajuan...
        </GlassCard>
      </PageTransition>
    );
  }

  if (!submission) {
    return (
      <PageTransition>
        <EmptyState
          title="Pengajuan tidak ditemukan"
          description={error ?? 'Data tidak tersedia atau Anda tidak memiliki hak akses.'}
          action={
            <LinkButton to="/pengajuan-saya" variant="primary">
              Kembali ke Pengajuan Saya
            </LinkButton>
          }
        />
      </PageTransition>
    );
  }

  const isDraftOwner = submission.status === 'Draft' && submission.applicantId === context?.userId;

  return (
    <PageTransition className="space-y-5">
      <StaggerItem className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Link to="/pengajuan-saya" className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-deep hover:underline mb-1.5">
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Daftar Pengajuan
          </Link>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="font-display text-2xl font-bold text-[#25354C]">{submission.title}</h1>
            <StatusBadge
              status={toBadgeStatus(submission.status)}
              customLabel={submission.status === 'On Hold' ? 'On Hold' : undefined}
            />
          </div>
          <p className="text-xs text-ink-muted mt-1">
            {submission.submissionNumber} • {submission.ruleNameSnapshot} (v{submission.ruleVersion})
          </p>
        </div>

        {isDraftOwner && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              loading={actionBusy}
              leftIcon={<Send className="w-4 h-4" />}
              onClick={() => void handleSubmitDraft()}
            >
              Kirim Pengajuan
            </Button>
            <Button
              variant="secondary"
              disabled={actionBusy}
              leftIcon={<Ban className="w-4 h-4" />}
              onClick={() => void handleCancelDraft()}
            >
              Batalkan Draf
            </Button>
          </div>
        )}
      </StaggerItem>

      {error && (
        <StaggerItem>
          <div role="alert" className="flex items-start gap-2.5 rounded-xl bg-[#FFF3F5] border border-[#FFC4CE] p-3.5 text-xs text-danger-deep">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        </StaggerItem>
      )}

      <StaggerItem>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <GlassCard variant="elevated" padding="lg" className="lg:col-span-6 space-y-4">
            <h2 className="font-display text-base font-bold text-[#25354C]">Informasi Pengajuan</h2>
            <div className="text-2xl font-display font-extrabold text-primary-deep">
              {formatRupiah(submission.amount)}
            </div>
            <p className="text-sm text-ink leading-relaxed">{submission.description}</p>
            <div className="text-xs text-ink-muted">
              Jenis: {submission.submissionType} • Dibuat: {formatDateTimeID(submission.createdAt)}
            </div>
          </GlassCard>

          <GlassCard variant="elevated" padding="lg" className="lg:col-span-6 space-y-4">
            <h2 className="font-display text-base font-bold text-[#25354C]">
              Tahap Persetujuan ({approvals.length})
            </h2>
            {approvals.length === 0 ? (
              <p className="text-xs text-ink-muted">Belum ada tahap persetujuan.</p>
            ) : (
              <ul className="space-y-2.5">
                {approvals.map((step) => (
                  <li key={step.id} className="rounded-xl bg-[#F7FAFF] border border-[#E3EEFA] p-3 text-xs">
                    <div className="font-bold text-[#25354C]">
                      Tahap {step.stepOrder}: {step.roleLabelSnapshot} ({step.status})
                    </div>
                    <div className="text-ink-muted">{step.assignedApproverNameSnapshot}</div>
                    {step.decisionNote && <div className="mt-1 text-ink">Catatan: {step.decisionNote}</div>}
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>
        </div>
      </StaggerItem>

      <StaggerItem>
        <GlassCard variant="elevated" padding="lg" className="space-y-3">
          <h2 className="font-display text-base font-bold text-[#25354C]">
            Timeline ({timeline.length})
          </h2>
          {timeline.length === 0 ? (
            <p className="text-xs text-ink-muted">Belum ada event timeline.</p>
          ) : (
            <ol className="space-y-3">
              {timeline.map((ev) => (
                <li key={ev.id} className="rounded-xl bg-white/80 border border-[#E3EEFA] p-3 text-xs">
                  <div className="font-bold text-[#25354C]">
                    {ev.actorDisplayName} ({ev.actorRoleLabel}) — {ev.eventType}
                  </div>
                  <p className="text-ink mt-0.5">{ev.summaryNote}</p>
                  <div className="text-[11px] text-ink-subtle mt-1">{formatDateTimeID(ev.occurredAt)}</div>
                </li>
              ))}
            </ol>
          )}
        </GlassCard>
      </StaggerItem>
    </PageTransition>
  );
}
