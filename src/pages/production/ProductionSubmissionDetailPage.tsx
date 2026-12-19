import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Download,
  Edit3,
  Paperclip,
  Send,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../core/auth/useAuth';
import { formatDateTimeID, formatFileSize, formatRupiah } from '../../core/formatters';
import { supabaseClient } from '../../core/supabase';
import type { TypedSupabaseClient } from '../../services/serviceUtils';
import {
  ALLOWED_ATTACHMENT_ACCEPT,
  createAttachmentSignedUrl,
  listSubmissionAttachments,
  MAX_ATTACHMENTS_PER_SUBMISSION,
  uploadAndRegisterAttachment,
  type SubmissionAttachmentRecord,
} from '../../services/attachments.service';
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

const TIMELINE_ROLE_LABELS: Record<string, string> = {
  applicant: 'Pemohon',
  kepala_unit: 'Kepala Unit',
  manajer: 'Manajer',
  direktur: 'Direktur',
};

function formatTimelineRoleLabel(role: string): string {
  return TIMELINE_ROLE_LABELS[role] ?? role;
}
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
  const [attachments, setAttachments] = useState<SubmissionAttachmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const isUploadingRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setUploadError(null);
  }, [id]);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const client = supabaseClient as TypedSupabaseClient | null;
      const sub = await getSubmissionById(client, id);
      setSubmission(sub);
      if (sub) {
        const [steps, events, files] = await Promise.all([
          listApprovalsForSubmission(client, sub.id),
          getSubmissionTimeline(client, sub.id),
          listSubmissionAttachments(client, sub.id),
        ]);
        setApprovals(steps);
        setTimeline(events);
        setAttachments(files);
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

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !submission || isUploadingRef.current) return;

    isUploadingRef.current = true;
    setUploadError(null);
    setUploadBusy(true);
    try {
      const existingTotalBytes = attachments.reduce((sum, item) => sum + item.sizeBytes, 0);
      await uploadAndRegisterAttachment(supabaseClient as TypedSupabaseClient | null, {
        unitId: submission.unitId,
        submissionId: submission.id,
        file,
        existingCount: attachments.length,
        existingTotalBytes,
      });
      const updatedFiles = await listSubmissionAttachments(
        supabaseClient as TypedSupabaseClient | null,
        submission.id,
      );
      setAttachments(updatedFiles);
      setUploadError(null);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal mengunggah lampiran.');
    } finally {
      isUploadingRef.current = false;
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setUploadBusy(false);
    }
  };

  const handleDownload = async (attachment: SubmissionAttachmentRecord) => {
    if (!attachment.storagePath || downloadingId) return;
    setUploadError(null);
    setDownloadingId(attachment.id);
    try {
      const signedUrl = await createAttachmentSignedUrl(
        supabaseClient as TypedSupabaseClient | null,
        attachment.storagePath,
      );
      window.open(signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal mengunduh lampiran.');
    } finally {
      setDownloadingId(null);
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
          <div className="flex items-center gap-3 flex-wrap min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em] leading-tight wrap-break-word">
              {submission.title}
            </h1>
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
            <LinkButton
              to={`/pengajuan/${submission.id}/edit`}
              variant="secondary"
              leftIcon={<Edit3 className="w-4 h-4" />}
            >
              Edit Draf
            </LinkButton>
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
          <div role="alert" className="flex items-start gap-2.5 rounded-xl bg-[#2A1717] border border-[#5C2B2A] p-3.5 text-xs text-danger-deep">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        </StaggerItem>
      )}

      <StaggerItem>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <GlassCard variant="elevated" padding="lg" className="lg:col-span-6 space-y-4">
            <h2 className="font-display text-base font-bold text-ink">Informasi Pengajuan</h2>
            <div className="text-2xl font-display font-extrabold text-primary-deep">
              {formatRupiah(submission.amount)}
            </div>
            <p className="text-sm text-ink leading-relaxed">{submission.description}</p>
            <div className="text-xs text-ink-muted">
              Jenis: {submission.submissionType} • Dibuat: {formatDateTimeID(submission.createdAt)}
            </div>
          </GlassCard>

          <GlassCard variant="elevated" padding="lg" className="lg:col-span-6 space-y-4">
            <h2 className="font-display text-base font-bold text-ink">
              Tahap Persetujuan ({approvals.length})
            </h2>
            {approvals.length === 0 ? (
              <p className="text-xs text-ink-muted">Belum ada tahap persetujuan.</p>
            ) : (
              <ul className="space-y-2.5">
                {approvals.map((step) => (
                  <li key={step.id} className="rounded-xl bg-surface-soft border border-border-soft p-3 text-xs">
                    <div className="font-bold text-ink">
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
        <GlassCard variant="elevated" padding="lg" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                Lampiran ({attachments.length}/{MAX_ATTACHMENTS_PER_SUBMISSION})
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                PDF, JPG, PNG, DOCX, XLSX • Maks. 10 MB/berkas, 50 MB total.
              </p>
            </div>
            {isDraftOwner && (
              <label className="inline-flex items-center justify-center gap-2 min-h-9 px-3.5 py-1.5 rounded-xl bg-powder/80 hover:bg-powder border border-[#A7D3FA] text-xs font-semibold leading-snug text-primary-deep cursor-pointer transition-colors shrink-0 whitespace-nowrap">
                <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{uploadBusy ? 'Mengunggah...' : 'Unggah Lampiran'}</span>
                <input
                  id="submission-attachment-input"
                  name="attachmentFile"
                  ref={fileInputRef}
                  type="file"
                  accept={ALLOWED_ATTACHMENT_ACCEPT}
                  disabled={uploadBusy || attachments.length >= MAX_ATTACHMENTS_PER_SUBMISSION}
                  onChange={(e) => void handleUploadFile(e)}
                  className="sr-only"
                  aria-label="Unggah lampiran pengajuan"
                />
              </label>
            )}
          </div>

          {uploadError && (
            <div role="alert" className="flex items-start gap-2.5 rounded-xl bg-[#2A1717] border border-[#5C2B2A] p-3 text-xs text-danger-deep">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{uploadError}</span>
            </div>
          )}

          {attachments.length === 0 ? (
            <p className="text-xs text-ink-muted">Belum ada lampiran terdaftar pada pengajuan ini.</p>
          ) : (
            <ul className="space-y-2">
              {attachments.map((att) => (
                <li
                  key={att.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-surface border border-border-soft px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                    <Paperclip className="w-4 h-4 text-primary-strong shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="font-semibold text-ink truncate">{att.fileName}</div>
                      <div className="text-[11px] text-ink-subtle truncate">
                        {formatFileSize(att.sizeBytes)} • {att.mimeType}
                      </div>
                    </div>
                  </div>
                  {att.storagePath && (
                    <Button
                      variant="soft"
                      size="sm"
                      loading={downloadingId === att.id}
                      disabled={downloadingId !== null}
                      leftIcon={<Download className="w-3.5 h-3.5" />}
                      onClick={() => void handleDownload(att)}
                      className="shrink-0"
                    >
                      Unduh
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      </StaggerItem>

      <StaggerItem>
        <GlassCard variant="elevated" padding="lg" className="space-y-3">
          <h2 className="font-display text-base font-bold text-ink">
            Timeline ({timeline.length})
          </h2>
          {timeline.length === 0 ? (
            <p className="text-xs text-ink-muted">Belum ada event timeline.</p>
          ) : (
            <ol className="space-y-3">
              {timeline.map((ev) => (
                <li key={ev.id} className="rounded-xl bg-surface border border-border-soft p-3 text-xs">
                  <div className="font-bold text-ink">
                    {ev.actorDisplayName} ({formatTimelineRoleLabel(ev.actorRoleLabel)}) — {ev.eventType}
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
