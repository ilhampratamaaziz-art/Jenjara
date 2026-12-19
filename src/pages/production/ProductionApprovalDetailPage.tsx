import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Clock3,
  Download,
  FileText,
  Paperclip,
  RefreshCw,
  ShieldCheck,
  UserCircle2,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../core/auth/useAuth';
import { formatDateTimeID, formatFileSize, formatRupiah } from '../../core/formatters';
import { supabaseClient } from '../../core/supabase';
import type { SubmissionStatus } from '../../core/types';
import {
  getApprovalById,
  decideSubmission,
  listApprovalsForSubmission,
  type SubmissionApprovalRecord,
} from '../../services/approvals.service';
import {
  createAttachmentSignedUrl,
  listSubmissionAttachments,
  type SubmissionAttachmentRecord,
} from '../../services/attachments.service';
import { listDelegations, type DelegationRecord } from '../../services/delegations.service';
import { getDirectoryProfiles, getUnitById } from '../../services/profiles.service';
import type { TypedSupabaseClient } from '../../services/serviceUtils';
import {
  getSubmissionById,
  getSubmissionTimeline,
  type SubmissionRecord,
  type SubmissionTimelineEventRecord,
} from '../../services/submissions.service';
import { PageTransition, StaggerItem } from '../../motion';
import { Button, LinkButton } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { GlassCard } from '../../components/ui/GlassCard';
import { StatusBadge } from '../../components/ui/StatusBadge';

const ROLE_LABELS: Record<string, string> = {
  applicant: 'Pemohon',
  kepala_unit: 'Kepala Unit',
  manajer: 'Manajer',
  direktur: 'Direktur',
  executive_authority: 'Executive Authority',
  compliance_auditor: 'Compliance Auditor',
  business_policy_admin: 'Business Policy Admin',
  tech_admin: 'Tech Admin',
};

function formatRoleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}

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

function formatStepStatusLabel(status: string): string {
  if (status === 'Approved') return 'Disetujui';
  if (status === 'Rejected') return 'Ditolak';
  if (status === 'Current') return 'Giliran Aktif';
  if (status === 'Skipped') return 'Dihentikan';
  return 'Menunggu';
}

function hasValidActiveDelegation(
  delegations: DelegationRecord[],
  approval: SubmissionApprovalRecord,
  submission: SubmissionRecord,
  currentUserId: string,
): boolean {
  const nowMs = Date.now();
  return delegations.some((d) => {
    if (d.status !== 'ACTIVE') return false;
    if (d.delegateId !== currentUserId) return false;
    if (!approval.assignedApproverId || d.delegatorId !== approval.assignedApproverId) return false;
    if (d.role !== approval.approverLevel) return false;
    const fromMs = Date.parse(d.validFrom);
    const untilMs = Date.parse(d.validUntil);
    if (!Number.isFinite(fromMs) || !Number.isFinite(untilMs)) return false;
    if (nowMs < fromMs || nowMs >= untilMs) return false;
    if (d.role === 'kepala_unit' && d.unitId !== submission.unitId) return false;
    return true;
  });
}

/**
 * Production Approval Detail page.
 * - Resolves `:id` strictly as `approvalId` (`submission_approvals.id`).
 * - Loads submission context, ordered approval steps, private attachments (signed URLs),
 *   and chronological timeline via existing typed services (RLS-enforced).
 * - Never displays decision controls when submission/approval context fails to load
 *   or when the user is not eligible to decide this step.
 * - Persists decisions exclusively through `public.jenjara_decide_submission` RPC.
 */
export function ProductionApprovalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { context } = useAuth();

  const [approval, setApproval] = useState<SubmissionApprovalRecord | null>(null);
  const [submission, setSubmission] = useState<SubmissionRecord | null>(null);
  const [steps, setSteps] = useState<SubmissionApprovalRecord[]>([]);
  const [attachments, setAttachments] = useState<SubmissionAttachmentRecord[]>([]);
  const [timeline, setTimeline] = useState<SubmissionTimelineEventRecord[]>([]);
  const [activeDelegations, setActiveDelegations] = useState<DelegationRecord[]>([]);
  const [applicantName, setApplicantName] = useState<string>('—');
  const [unitName, setUnitName] = useState<string>('—');

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [note, setNote] = useState('');
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);

  const lockRef = useRef(false);
  const requestSeqRef = useRef(0);

  const loadDetail = useCallback(async () => {
    if (!id) {
      setLoading(false);
      setLoadError('ID tahap persetujuan tidak valid.');
      setApproval(null);
      setSubmission(null);
      return;
    }

    const seq = ++requestSeqRef.current;
    setLoading(true);
    setLoadError(null);
    setAttachmentError(null);

    try {
      const client = supabaseClient as TypedSupabaseClient | null;
      const approvalRow = await getApprovalById(client, id);
      if (seq !== requestSeqRef.current) return;

      if (!approvalRow) {
        setApproval(null);
        setSubmission(null);
        setSteps([]);
        setAttachments([]);
        setTimeline([]);
        setActiveDelegations([]);
        setLoadError(
          'Tahap persetujuan tidak ditemukan atau Anda tidak memiliki hak akses untuk meninjaunya.',
        );
        return;
      }

      const [subRow, stepRows, fileRows, timelineRows, delegationRows] = await Promise.all([
        getSubmissionById(client, approvalRow.submissionId),
        listApprovalsForSubmission(client, approvalRow.submissionId),
        listSubmissionAttachments(client, approvalRow.submissionId),
        getSubmissionTimeline(client, approvalRow.submissionId),
        listDelegations(client, 'ACTIVE').catch(() => [] as DelegationRecord[]),
      ]);
      if (seq !== requestSeqRef.current) return;

      if (!subRow) {
        setApproval(approvalRow);
        setSubmission(null);
        setSteps([]);
        setAttachments([]);
        setTimeline([]);
        setActiveDelegations([]);
        setLoadError(
          'Detail pengajuan tidak dapat dimuat atau Anda tidak memiliki hak akses terhadap dokumen ini.',
        );
        return;
      }

      const [unitRow, directoryRows] = await Promise.all([
        getUnitById(client, subRow.unitId).catch(() => null),
        getDirectoryProfiles(client).catch(() => []),
      ]);
      if (seq !== requestSeqRef.current) return;

      const foundApplicant = directoryRows.find((p) => p.id === subRow.applicantId);

      setApproval(approvalRow);
      setSubmission(subRow);
      setSteps(stepRows);
      setAttachments(fileRows);
      setTimeline(timelineRows);
      setActiveDelegations(delegationRows);
      setUnitName(unitRow ? `${unitRow.name}` : 'Unit Organisasi');
      setApplicantName(foundApplicant?.fullName ?? 'Pemohon');
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      setApproval(null);
      setSubmission(null);
      setSteps([]);
      setAttachments([]);
      setTimeline([]);
      setActiveDelegations([]);
      setLoadError(
        err instanceof Error ? err.message : 'Gagal memuat detail pengajuan untuk persetujuan.',
      );
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const currentUserId = context?.userId ?? null;

  const eligibility = useMemo(() => {
    if (!approval || !submission || !currentUserId) {
      return { canDecide: false, reason: 'unavailable' as const };
    }
    const isSelf = submission.applicantId === currentUserId;
    if (isSelf) {
      return { canDecide: false, reason: 'self_approval' as const };
    }
    if (submission.status === 'Approved') {
      return { canDecide: false, reason: 'already_approved' as const };
    }
    if (submission.status === 'Rejected') {
      return { canDecide: false, reason: 'already_rejected' as const };
    }
    if (submission.status === 'Cancelled') {
      return { canDecide: false, reason: 'cancelled' as const };
    }
    if (submission.status === 'On Hold') {
      return { canDecide: false, reason: 'on_hold' as const };
    }
    if (
      approval.status !== 'Current' ||
      submission.status !== 'In Review' ||
      submission.currentStepOrder !== approval.stepOrder
    ) {
      return { canDecide: false, reason: 'step_not_current' as const };
    }

    const isDirectApprover = approval.assignedApproverId === currentUserId;
    const isValidDelegate = hasValidActiveDelegation(
      activeDelegations,
      approval,
      submission,
      currentUserId,
    );

    if (!isDirectApprover && !isValidDelegate) {
      return { canDecide: false, reason: 'not_assigned' as const };
    }

    return {
      canDecide: true,
      viaDelegation: !isDirectApprover && isValidDelegate,
      reason: 'eligible' as const,
    };
  }, [approval, submission, currentUserId, activeDelegations]);

  const handleDownloadAttachment = async (attachment: SubmissionAttachmentRecord) => {
    if (!attachment.storagePath || downloadingId) return;
    setAttachmentError(null);
    setDownloadingId(attachment.id);
    try {
      const signedUrl = await createAttachmentSignedUrl(
        supabaseClient as TypedSupabaseClient | null,
        attachment.storagePath,
      );
      window.open(signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setAttachmentError(
        err instanceof Error
          ? err.message
          : 'Gagal membuat tautan unduhan lampiran. Tautan mungkin kedaluwarsa atau Anda tidak memiliki akses.',
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDecision = async (decision: 'APPROVED' | 'REJECTED') => {
    if (!approval || !submission || !eligibility.canDecide || lockRef.current || busy) return;
    setDecisionError(null);
    setSuccessMsg(null);

    if (decision === 'REJECTED' && note.trim().length < 5) {
      setDecisionError('Alasan penolakan wajib diisi minimal 5 karakter.');
      return;
    }

    lockRef.current = true;
    setBusy(true);
    try {
      await decideSubmission(supabaseClient as TypedSupabaseClient | null, {
        approvalId: approval.id,
        decision,
        note,
      });
      setSuccessMsg(
        decision === 'APPROVED'
          ? 'Persetujuan berhasil dicatat oleh server.'
          : 'Penolakan berhasil dicatat oleh server.',
      );
      setNote('');
      await loadDetail();
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : 'Gagal memproses keputusan persetujuan.');
    } finally {
      lockRef.current = false;
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <PageTransition className="space-y-5">
        <StaggerItem>
          <GlassCard variant="elevated" padding="lg" className="text-center text-sm text-ink-muted">
            Memuat detail pengajuan dan tahapan persetujuan...
          </GlassCard>
        </StaggerItem>
      </PageTransition>
    );
  }

  if (loadError || !approval || !submission) {
    return (
      <PageTransition className="space-y-5">
        <StaggerItem>
          <Link
            to="/approval-inbox"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-subtle text-xs font-semibold text-primary-deep hover:border-primary transition-all mb-2.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Approval Inbox
          </Link>
          <EmptyState
            icon={<AlertCircle className="w-7 h-7" />}
            title="Detail persetujuan tidak dapat dimuat"
            description={
              loadError ??
              'Data pengajuan tidak tersedia atau Anda tidak memiliki hak akses untuk memprosesnya.'
            }
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  variant="secondary"
                  leftIcon={<RefreshCw className="w-4 h-4" />}
                  onClick={() => void loadDetail()}
                >
                  Coba Lagi
                </Button>
                <LinkButton to="/approval-inbox" variant="primary">
                  Kembali ke Approval Inbox
                </LinkButton>
              </div>
            }
          />
        </StaggerItem>
      </PageTransition>
    );
  }

  const activeStepInRoute = steps.find((s) => s.status === 'Current') ?? null;

  return (
    <PageTransition className="space-y-6">
      {/* 1. Heading & Header Context */}
      <StaggerItem className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <Link
            to="/approval-inbox"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-subtle text-xs font-semibold text-primary-deep hover:border-primary transition-all mb-2.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Approval Inbox
          </Link>
          <div className="flex items-center gap-3 flex-wrap min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em] leading-tight">
              Keputusan Persetujuan
            </h1>
            <StatusBadge
              status={toBadgeStatus(submission.status)}
              customLabel={submission.status === 'On Hold' ? 'On Hold' : undefined}
            />
          </div>
          <p className="text-sm text-ink-muted mt-1 wrap-break-word">
            <span className="font-bold text-primary-deep">{submission.submissionNumber}</span> •{' '}
            {submission.title}
          </p>
        </div>

        <LinkButton
          to={`/pengajuan/${submission.id}`}
          variant="secondary"
          size="sm"
          className="self-start sm:self-auto shrink-0"
        >
          Lihat Detail Pengajuan
        </LinkButton>
      </StaggerItem>

      {successMsg && (
        <StaggerItem>
          <div
            role="status"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#16271D] border border-[#2C563E] p-4 text-xs sm:text-sm text-[#6EE7A6]"
          >
            <span>{successMsg}</span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/approval-inbox')}
              className="self-start sm:self-auto shrink-0"
            >
              Kembali ke Inbox
            </Button>
          </div>
        </StaggerItem>
      )}

      {/* 2. Main Details (Left) + Decision Panel (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-5 min-w-0">
          {/* Informasi Pengajuan */}
          <StaggerItem>
            <GlassCard variant="elevated" padding="lg" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-soft pb-3">
                <h2 className="font-display text-base font-bold text-ink">Informasi Pengajuan</h2>
                <span className="text-xs text-ink-muted">
                  {submission.ruleNameSnapshot} (v{submission.ruleVersion})
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
                <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                    <UserCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Pemohon
                  </div>
                  <div className="font-bold text-ink mt-1 wrap-break-word">{applicantName}</div>
                </div>
                <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                    <Building2 className="w-3.5 h-3.5" aria-hidden="true" /> Unit / Divisi
                  </div>
                  <div className="font-bold text-ink mt-1 wrap-break-word">{unitName}</div>
                </div>
                <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" /> Jenis Pengajuan
                  </div>
                  <div className="font-bold text-ink mt-1 wrap-break-word">
                    {submission.submissionType}
                  </div>
                </div>
                <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" /> Tanggal Pengajuan
                  </div>
                  <div className="font-bold text-ink mt-1">
                    {formatDateTimeID(submission.submittedAt ?? submission.createdAt)}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-[#191713] border border-[#5E4B2C]/65 p-4 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Nominal Diajukan
                </span>
                <span className="font-display text-xl sm:text-2xl font-extrabold text-primary-deep tabular-nums">
                  {formatRupiah(submission.amount)}
                </span>
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-ink-subtle mb-1.5">
                  Deskripsi &amp; Justifikasi
                </div>
                <p className="text-sm text-ink leading-relaxed bg-surface rounded-xl p-4 border border-border-soft whitespace-pre-wrap wrap-break-word">
                  {submission.description}
                </p>
              </div>
            </GlassCard>
          </StaggerItem>

          {/* Tahapan Persetujuan */}
          <StaggerItem>
            <GlassCard variant="elevated" padding="lg" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-soft pb-3">
                <h2 className="font-display text-base font-bold text-ink">
                  Tahapan Persetujuan ({steps.length})
                </h2>
                {activeStepInRoute && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-powder/80 border border-primary/40 text-[11px] font-semibold text-primary-deep">
                    <Clock3 className="w-3 h-3" aria-hidden="true" />
                    Menunggu: {activeStepInRoute.roleLabelSnapshot}
                  </span>
                )}
              </div>

              {steps.length === 0 ? (
                <p className="text-xs text-ink-muted">Belum ada tahapan persetujuan.</p>
              ) : (
                <ol className="space-y-3">
                  {steps.map((stepItem) => {
                    const isApproved = stepItem.status === 'Approved';
                    const isRejected = stepItem.status === 'Rejected';
                    const isCurrent = stepItem.status === 'Current';
                    const isTarget = stepItem.id === approval.id;

                    return (
                      <li
                        key={stepItem.id}
                        className={`rounded-2xl p-4 border transition-colors ${
                          isApproved
                            ? 'bg-[#16271D] border-[#2C563E]'
                            : isRejected
                              ? 'bg-[#2A1717] border-[#5C2B2A]'
                              : isCurrent
                                ? 'bg-surface-soft border-primary/60'
                                : 'bg-surface-soft border-border-soft'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <span
                              className={`mt-0.5 w-7 h-7 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold ${
                                isApproved
                                  ? 'bg-success text-[#101010]'
                                  : isRejected
                                    ? 'bg-danger text-white'
                                    : isCurrent
                                      ? 'bg-primary text-[#101010]'
                                      : 'bg-surface-hover text-ink-muted'
                              }`}
                            >
                              {isApproved ? (
                                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                              ) : isRejected ? (
                                <XCircle className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                stepItem.stepOrder
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-ink flex flex-wrap items-center gap-2">
                                <span>
                                  Tahap {stepItem.stepOrder}: {stepItem.roleLabelSnapshot}
                                </span>
                                {isTarget && (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-surface border border-primary/45 text-primary-deep">
                                    Tahap Dibuka
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-ink-muted mt-0.5">
                                {stepItem.assignedApproverNameSnapshot} ({formatRoleLabel(stepItem.approverLevel)})
                              </div>
                            </div>
                          </div>

                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                              isApproved
                                ? 'bg-[#122017] text-[#6EE7A6]'
                                : isRejected
                                  ? 'bg-[#201212] text-danger-deep'
                                  : isCurrent
                                    ? 'bg-powder text-primary-deep'
                                    : 'bg-surface-hover text-ink-muted'
                            }`}
                          >
                            {formatStepStatusLabel(stepItem.status)}
                          </span>
                        </div>

                        {stepItem.decisionNote && (
                          <p className="mt-2.5 text-xs text-ink bg-surface rounded-xl px-3 py-2 border border-border-soft wrap-break-word">
                            Catatan: &ldquo;{stepItem.decisionNote}&rdquo;
                          </p>
                        )}
                        {stepItem.decidedAt && (
                          <div className="mt-1.5 text-[11px] text-ink-subtle">
                            Diputuskan pada {formatDateTimeID(stepItem.decidedAt)}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </GlassCard>
          </StaggerItem>

          {/* Lampiran */}
          <StaggerItem>
            <GlassCard variant="elevated" padding="lg" className="space-y-4">
              <h2 className="font-display text-base font-bold text-ink border-b border-border-soft pb-3">
                Lampiran ({attachments.length})
              </h2>

              {attachmentError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl bg-[#2A1717] border border-[#5C2B2A] p-3 text-xs text-danger-deep"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{attachmentError}</span>
                </div>
              )}

              {attachments.length === 0 ? (
                <p className="text-xs text-ink-muted italic">
                  Tidak ada berkas lampiran pada pengajuan ini.
                </p>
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
                      {att.storagePath && !att.isDemoPlaceholder ? (
                        <Button
                          variant="soft"
                          size="sm"
                          loading={downloadingId === att.id}
                          disabled={downloadingId !== null}
                          leftIcon={<Download className="w-3.5 h-3.5" />}
                          onClick={() => void handleDownloadAttachment(att)}
                          className="shrink-0"
                        >
                          Unduh
                        </Button>
                      ) : (
                        <span className="text-[11px] text-ink-subtle shrink-0">
                          Tidak tersedia
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </GlassCard>
          </StaggerItem>

          {/* Timeline */}
          <StaggerItem>
            <GlassCard variant="elevated" padding="lg" className="space-y-4">
              <h2 className="font-display text-base font-bold text-ink border-b border-border-soft pb-3">
                Timeline ({timeline.length})
              </h2>

              {timeline.length === 0 ? (
                <p className="text-xs text-ink-muted">Belum ada catatan timeline pada pengajuan ini.</p>
              ) : (
                <ol className="space-y-4">
                  {timeline.map((ev, idx) => {
                    const isLast = idx === timeline.length - 1;
                    const dotColor =
                      ev.eventType === 'APPROVED_FINAL' || ev.eventType === 'APPROVED_STEP'
                        ? 'bg-success'
                        : ev.eventType === 'REJECTED'
                          ? 'bg-danger'
                          : 'bg-primary';
                    return (
                      <li key={ev.id} className="relative flex gap-3.5">
                        {!isLast && (
                          <span
                            aria-hidden="true"
                            className="absolute left-2.25 top-5 -bottom-4 w-0.5 bg-border-strong"
                          />
                        )}
                        <span
                          className={`mt-1 w-5 h-5 rounded-full ${dotColor} ring-4 ring-[#1E1D1A] shrink-0`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-ink wrap-break-word">
                            {ev.actorDisplayName}{' '}
                            <span className="font-medium text-ink-muted">
                              ({formatRoleLabel(ev.actorRoleLabel)})
                            </span>{' '}
                            — {ev.eventType}
                          </div>
                          <p className="text-xs text-ink-muted mt-0.5 leading-relaxed wrap-break-word">
                            {ev.summaryNote}
                          </p>
                          <div className="text-[11px] text-ink-subtle mt-1">
                            {formatDateTimeID(ev.occurredAt)} •{' '}
                            {ev.oldStatus ? `${ev.oldStatus} → ${ev.newStatus}` : ev.newStatus}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </GlassCard>
          </StaggerItem>
        </div>

        {/* Right: Sticky Panel Keputusan */}
        <StaggerItem className="lg:col-span-5 lg:sticky lg:top-24 min-w-0">
          <GlassCard variant="elevated" padding="lg" className="space-y-5">
            <div className="flex items-center gap-3 border-b border-border-soft pb-4">
              <div className="w-10 h-10 rounded-2xl bg-linear-to-br from-powder to-lavender text-primary-deep flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-ink">
                  Panel Keputusan Penyetuju
                </h2>
                <p className="text-xs text-ink-muted truncate">
                  Tahap {approval.stepOrder}: {approval.roleLabelSnapshot}
                </p>
              </div>
            </div>

            {eligibility.canDecide ? (
              <div className="space-y-4">
                <div className="rounded-xl bg-surface-soft border border-primary/45 p-3.5 text-xs text-primary-deep leading-relaxed">
                  <strong>
                    {eligibility.viaDelegation
                      ? `Giliran Anda via Delegasi Aktif (${approval.roleLabelSnapshot}):`
                      : `Giliran Anda (${approval.roleLabelSnapshot}):`}
                  </strong>{' '}
                  Tinjau detail dokumen dan lampiran sebelum mengambil keputusan. Otorisasi final
                  diverifikasi oleh server.
                </div>

                {decisionError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl bg-[#2A1717] border border-[#5C2B2A] p-3.5 text-xs text-danger-deep"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{decisionError}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="prod-decision-note"
                    className="block text-xs font-semibold text-ink mb-1.5"
                  >
                    Catatan Keputusan{' '}
                    <span className="text-ink-subtle font-normal">(Wajib jika menolak)</span>
                  </label>
                  <textarea
                    id="prod-decision-note"
                    rows={4}
                    value={note}
                    onChange={(e) => {
                      setNote(e.target.value);
                      if (decisionError) setDecisionError(null);
                    }}
                    className="glass-input w-full p-3.5 rounded-xl text-sm text-ink"
                    placeholder="Tuliskan catatan atau alasan keputusan..."
                  />
                  <p className="text-[11px] text-ink-subtle mt-1.5">
                    Alasan penolakan wajib minimal 5 karakter (setelah spasi dihapus).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Button
                    variant="success"
                    size="lg"
                    loading={busy}
                    disabled={busy}
                    leftIcon={<CheckCircle2 className="w-4 h-4" />}
                    onClick={() => void handleDecision('APPROVED')}
                    className="w-full"
                  >
                    Setujui Tahap Ini
                  </Button>
                  <Button
                    variant="danger"
                    size="lg"
                    loading={busy}
                    disabled={busy}
                    leftIcon={<XCircle className="w-4 h-4" />}
                    onClick={() => void handleDecision('REJECTED')}
                    className="w-full"
                  >
                    Tolak Pengajuan
                  </Button>
                </div>
              </div>
            ) : eligibility.reason === 'already_approved' ? (
              <div className="rounded-2xl bg-[#16271D] border border-[#2C563E] p-5 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-[#6EE7A6] mx-auto" aria-hidden="true" />
                <div className="font-display font-bold text-[#6EE7A6]">
                  Persetujuan Telah Selesai
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Seluruh tahapan persetujuan untuk {submission.submissionNumber} telah disetujui.
                </p>
              </div>
            ) : eligibility.reason === 'already_rejected' ? (
              <div className="rounded-2xl bg-[#2A1717] border border-[#5C2B2A] p-5 text-center space-y-2">
                <XCircle className="w-8 h-8 text-danger-deep mx-auto" aria-hidden="true" />
                <div className="font-display font-bold text-danger-deep">
                  Workflow Dihentikan (Ditolak)
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Pengajuan ini telah ditolak dan tidak dapat diproses ulang.
                </p>
              </div>
            ) : eligibility.reason === 'on_hold' ? (
              <div className="rounded-2xl bg-[#2B2316] border border-[#5E4B2C] p-5 space-y-2 text-xs">
                <div className="font-display text-sm font-bold text-warning-deep">
                  Pengajuan Tertahan (On Hold)
                </div>
                <p className="text-ink-muted leading-relaxed">
                  {submission.holdReason ??
                    'Pengajuan memerlukan penanganan administrator sebelum dapat dilanjutkan.'}
                </p>
              </div>
            ) : eligibility.reason === 'self_approval' ? (
              <div className="rounded-2xl bg-[#2B2316] border border-[#5E4B2C] p-5 space-y-2 text-xs">
                <div className="font-display text-sm font-bold text-warning-deep">
                  Anti-Self-Approval
                </div>
                <p className="text-ink-muted leading-relaxed">
                  Anda adalah pemohon pengajuan ini sehingga tidak diizinkan memberikan keputusan
                  persetujuan atau penolakan.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl bg-surface-soft border border-border-strong p-5 space-y-2 text-xs">
                <div className="font-display text-sm font-bold text-ink">
                  {eligibility.reason === 'step_not_current'
                    ? 'Tahap Tidak Sedang Menunggu Keputusan'
                    : eligibility.reason === 'cancelled'
                      ? 'Pengajuan Dibatalkan'
                      : 'Bukan Giliran / Tidak Memiliki Kewenangan'}
                </div>
                <p className="text-ink-muted leading-relaxed">
                  {eligibility.reason === 'step_not_current'
                    ? `Tahap ini berstatus ${formatStepStatusLabel(approval.status)}. Anda tidak dapat memproses keputusan di luar urutan tahap aktif.`
                    : eligibility.reason === 'cancelled'
                      ? 'Pengajuan ini sudah dibatalkan oleh pemohon.'
                      : `Tahap ini ditugaskan kepada ${approval.assignedApproverNameSnapshot} (${approval.roleLabelSnapshot}). Keputusan hanya dapat dilakukan oleh penyetuju yang berwenang atau penerima delegasi aktif.`}
                </p>
              </div>
            )}
          </GlassCard>
        </StaggerItem>
      </div>
    </PageTransition>
  );
}
