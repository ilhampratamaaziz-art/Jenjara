import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Ban,
  Building2,
  Calendar,
  CheckCircle2,
  Clock3,
  Edit3,
  FileText,
  Paperclip,
  RotateCcw,
  Send,
  ShieldCheck,
  UserCheck,
  UserCircle2,
  XCircle,
} from 'lucide-react';
import { canCancelSubmissionByUser, canCreateSubmission, canEditDraftByUser } from '../core/accessControl';
import { canUseDemoRoleSwitcher } from '../core/authConfig';
import { formatDateTimeID, formatFileSize, formatRupiah } from '../core/formatters';
import { canApproverActOnSubmission, getCurrentApproverStep } from '../core/routingEngine';
import { DEMO_PERSONAS } from '../core/seedData';
import { PageTransition, StaggerContainer, StaggerItem } from '../motion';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { ApprovalFlowStepper } from '../components/ui/ApprovalFlowStepper';
import { Button, LinkButton } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { GlassCard } from '../components/ui/GlassCard';
import { Modal } from '../components/ui/Modal';
import { StatusBadge } from '../components/ui/StatusBadge';

export function SubmissionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const submission = useWorkspaceStore((s) => s.submissions.find((item) => item.id === id));
  const delegations = useWorkspaceStore((s) => s.delegations);
  const allAuditLogs = useWorkspaceStore((s) => s.auditLogs);
  const auditLogs = useMemo(
    () =>
      allAuditLogs
        .filter((log) => log.submissionId === id)
        .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()),
    [allAuditLogs, id],
  );
  const activeUser = useWorkspaceStore((s) => s.getActiveUser());
  const setActivePersona = useWorkspaceStore((s) => s.setActivePersona);
  const submitDraft = useWorkspaceStore((s) => s.submitDraft);
  const cancelSubmission = useWorkspaceStore((s) => s.cancelSubmission);

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  if (!submission) {
    return (
      <PageTransition>
        <EmptyState
          title="Pengajuan tidak ditemukan"
          description="Nomor atau ID pengajuan yang Anda cari tidak tersedia di workspace ini."
          action={
            <LinkButton to="/pengajuan-saya" variant="primary">
              Kembali ke Pengajuan Saya
            </LinkButton>
          }
        />
      </PageTransition>
    );
  }

  const currentStep = getCurrentApproverStep(submission);
  const approvedStepsCount = submission.approvalRoute.filter(
    (s) => s.status === 'Approved',
  ).length;
  const totalStepsCount = submission.approvalRoute.length;
  const progressPercent =
    totalStepsCount > 0 ? Math.round((approvedStepsCount / totalStepsCount) * 100) : 0;
  const canApproveNow = canApproverActOnSubmission(submission, activeUser, delegations);
  const canCancelOwn = canCancelSubmissionByUser(activeUser, submission);
  const canSendOwnDraft =
    submission.status === 'Draft' &&
    canCreateSubmission(activeUser) &&
    submission.applicantId === activeUser.id;
  const canEditOwnDraft = canEditDraftByUser(activeUser, submission);
  const canResubmitOwnRejected =
    submission.status === 'Rejected' &&
    canCreateSubmission(activeUser) &&
    submission.applicantId === activeUser.id;
  const demoSwitcherEnabled = canUseDemoRoleSwitcher();
  const matchingDemoApprover = currentStep
    ? DEMO_PERSONAS.find((p) => p.approverLevel === currentStep.level)
    : null;

  const handleConfirmCancel = () => {
    cancelSubmission(submission.id, cancelReason || 'Dibatalkan oleh pemohon.');
    setCancelModalOpen(false);
    setCancelReason('');
  };

  return (
    <PageTransition className="space-y-6">
      {/* 1. Header & Breadcrumb */}
      <StaggerItem className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Link
            to="/pengajuan-saya"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-subtle text-xs font-semibold text-primary-deep hover:border-primary transition-all mb-2.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Daftar Pengajuan
          </Link>
          <div className="flex items-center gap-3 flex-wrap min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em] leading-tight">
              Detail Pengajuan
            </h1>
            <StatusBadge status={submission.status} />
          </div>
          <p className="text-sm text-ink-muted mt-1">
            <span className="font-bold text-primary-deep">{submission.submissionNumber}</span> •{' '}
            {submission.title}
          </p>
        </div>

        {/* Contextual Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          {canEditOwnDraft && (
            <LinkButton
              to={`/pengajuan/${submission.id}/edit`}
              variant="secondary"
              leftIcon={<Edit3 className="w-4 h-4" />}
            >
              Edit Draf
            </LinkButton>
          )}
          {canResubmitOwnRejected && (
            <LinkButton
              to={`/pengajuan-saya/baru?resubmit=${submission.id}`}
              variant="primary"
              leftIcon={<RotateCcw className="w-4 h-4" />}
            >
              Ajukan Ulang
            </LinkButton>
          )}
          {canSendOwnDraft && (
            <Button
              variant="primary"
              leftIcon={<Send className="w-4 h-4" />}
              onClick={() => submitDraft(submission.id)}
            >
              Kirim ke Jalur Persetujuan
            </Button>
          )}
          {canCancelOwn && (
            <Button
              variant="secondary"
              leftIcon={<Ban className="w-4 h-4" />}
              onClick={() => setCancelModalOpen(true)}
            >
              Batalkan
            </Button>
          )}
          {canApproveNow && (
            <LinkButton
              to={`/approval-inbox/${submission.id}`}
              variant="success"
              leftIcon={<ShieldCheck className="w-4 h-4" />}
            >
              Proses Persetujuan Sekarang
            </LinkButton>
          )}
          {!canApproveNow && demoSwitcherEnabled && matchingDemoApprover && (
            <Button
              variant="soft"
              leftIcon={<UserCheck className="w-4 h-4" />}
              onClick={() => {
                setActivePersona(matchingDemoApprover.id);
                navigate(`/approval-inbox/${submission.id}`);
              }}
            >
              Tinjau sebagai {currentStep?.roleLabel}
            </Button>
          )}
        </div>
      </StaggerItem>

      {/* 2. Approval Route Card */}
      <StaggerItem>
        <GlassCard variant="elevated" padding="lg" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                Jalur Persetujuan Berjenjang
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">{submission.ruleName}</p>
            </div>
            {currentStep && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-powder/85 border border-primary/40 text-xs font-semibold text-primary-deep">
                <Clock3 className="w-3.5 h-3.5" />
                Saat ini di: {currentStep.roleLabel} ({currentStep.approverName})
              </div>
            )}
          </div>
          <div className="rounded-2xl bg-surface-soft border border-border-soft p-5 space-y-4">
            <ApprovalFlowStepper
              steps={submission.approvalRoute}
              applicantLabel={submission.applicantName}
            />
            <div className="pt-2 border-t border-border-soft flex items-center justify-between gap-4 text-xs">
              <span className="font-semibold text-ink-muted">
                Progres Persetujuan: {approvedStepsCount} dari {totalStepsCount} tahap selesai
              </span>
              <div className="flex items-center gap-2.5 min-w-35">
                <div className="flex-1 h-2 rounded-full bg-powder overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      submission.status === 'Rejected' ? 'bg-danger' : 'bg-success'
                    }`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <span className="font-bold text-ink w-9 text-right">{progressPercent}%</span>
              </div>
            </div>
          </div>
        </GlassCard>
      </StaggerItem>

      {/* 3. Main Info + Step Status & Audit Timeline */}
      <StaggerContainer className="grid grid-cols-1 lg:grid-cols-12 gap-5" staggerDelay={0.08}>
        {/* Left: Core Information */}
        <StaggerItem className="lg:col-span-6 space-y-5">
          <GlassCard variant="elevated" padding="lg" className="space-y-4">
            <h2 className="font-display text-base font-bold text-ink border-b border-border-soft pb-3">
              Informasi Pengajuan
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
              <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  <UserCircle2 className="w-3.5 h-3.5" /> Pemohon
                </div>
                <div className="font-bold text-ink mt-1">{submission.applicantName}</div>
              </div>
              <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  <Building2 className="w-3.5 h-3.5" /> Unit / Divisi
                </div>
                <div className="font-bold text-ink mt-1">{submission.unitName}</div>
              </div>
              <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  <FileText className="w-3.5 h-3.5" /> Kategori
                </div>
                <div className="font-bold text-ink mt-1">{submission.type}</div>
              </div>
              <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  <Calendar className="w-3.5 h-3.5" /> Tanggal Dibuat
                </div>
                <div className="font-bold text-ink mt-1">
                  {formatDateTimeID(submission.createdAt)}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-[#191713] border border-[#5E4B2C]/65 p-4 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Total Nominal Pengajuan
              </span>
              <span className="font-display text-xl sm:text-2xl font-extrabold text-primary-deep">
                {formatRupiah(submission.amount)}
              </span>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-1.5">
                Deskripsi Kebutuhan
              </div>
              <p className="text-sm text-ink leading-relaxed bg-surface-soft rounded-xl p-4 border border-border-soft">
                {submission.description}
              </p>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-2">
                Lampiran ({submission.attachments.length})
              </div>
              {submission.attachments.length === 0 ? (
                <div className="text-xs text-ink-subtle italic">Tidak ada berkas lampiran.</div>
              ) : (
                <ul className="space-y-2">
                  {submission.attachments.map((att) => (
                    <li
                      key={att.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-surface border border-border-soft text-xs"
                    >
                      <span className="flex items-center gap-2 font-semibold text-ink truncate">
                        <Paperclip className="w-3.5 h-3.5 text-primary-strong shrink-0" />
                        <span className="truncate">{att.name}</span>
                      </span>
                      <span className="text-ink-muted shrink-0">
                        {formatFileSize(att.sizeBytes)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </GlassCard>
        </StaggerItem>

        {/* Right: Step Decisions + Audit Timeline */}
        <StaggerItem className="lg:col-span-6 space-y-5">
          {/* Status Per Tahap */}
          <GlassCard variant="elevated" padding="lg" className="space-y-4">
            <h2 className="font-display text-base font-bold text-ink border-b border-border-soft pb-3">
              Status Setiap Tahap
            </h2>
            <div className="space-y-3">
              {submission.approvalRoute.map((stepItem) => {
                const isApproved = stepItem.status === 'Approved';
                const isRejected = stepItem.status === 'Rejected';
                const isCurrent = stepItem.status === 'Current';

                return (
                  <div
                    key={stepItem.id}
                    className={`rounded-2xl p-4 border transition-colors ${
                      isApproved
                        ? 'bg-[#16271D] border-[#2C563E]'
                        : isRejected
                          ? 'bg-[#2A1717] border-[#5C2B2A]'
                          : isCurrent
                            ? 'bg-surface-soft border-[#9CCDF9]'
                            : 'bg-surface-soft border-border-soft'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-0.5 w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                            isApproved
                              ? 'bg-success text-white'
                              : isRejected
                                ? 'bg-danger text-white'
                                : isCurrent
                                  ? 'bg-[#509FEB] text-white'
                                  : 'bg-surface-hover text-ink-muted'
                          }`}
                        >
                          {isApproved ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : isRejected ? (
                            <XCircle className="w-4 h-4" />
                          ) : (
                            <span className="text-xs font-bold">{stepItem.stepOrder}</span>
                          )}
                        </span>
                        <div>
                          <div className="text-sm font-bold text-ink">
                            Tahap {stepItem.stepOrder}: {stepItem.roleLabel}
                          </div>
                          <div className="text-xs text-ink-muted">{stepItem.approverName}</div>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          isApproved
                            ? 'bg-[#16271D] text-success-deep'
                            : isRejected
                              ? 'bg-[#2A1717] text-danger-deep'
                              : isCurrent
                                ? 'bg-powder text-primary-deep'
                                : 'bg-surface-hover text-ink-muted'
                        }`}
                      >
                        {isApproved
                          ? 'Disetujui'
                          : isRejected
                            ? 'Ditolak'
                            : isCurrent
                              ? 'Giliran Aktif'
                              : stepItem.status === 'Skipped'
                                ? 'Dihentikan'
                                : 'Menunggu'}
                      </span>
                    </div>

                    {stepItem.note && (
                      <p className="mt-2.5 text-xs text-ink bg-surface rounded-xl px-3 py-2 border border-border-soft">
                        Catatan: "{stepItem.note}"
                      </p>
                    )}
                    {stepItem.decidedAt && (
                      <div className="mt-1.5 text-[11px] text-ink-muted">
                        Diputuskan pada {formatDateTimeID(stepItem.decidedAt)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </GlassCard>

          {/* Audit Timeline */}
          <GlassCard variant="elevated" padding="lg" className="space-y-4">
            <h2 className="font-display text-base font-bold text-ink border-b border-border-soft pb-3">
              Timeline Audit ({auditLogs.length})
            </h2>
            <ol className="space-y-4">
              {auditLogs.map((log, idx) => {
                const isLast = idx === auditLogs.length - 1;
                const dotColor =
                  log.action === 'APPROVED_FINAL' || log.action === 'APPROVED_STEP'
                    ? 'bg-success'
                    : log.action === 'REJECTED'
                      ? 'bg-danger'
                      : log.action === 'CANCELLED'
                        ? 'bg-secondary'
                        : 'bg-primary';

                return (
                  <li key={log.id} className="relative flex gap-3.5">
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className="absolute left-2.25 top-5 -bottom-4.5 w-0.5 bg-powder"
                      />
                    )}
                    <span
                      className={`mt-1 w-5 h-5 rounded-full ${dotColor} ring-4 ring-white shrink-0`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-ink">
                        {log.actorName}{' '}
                        <span className="font-medium text-ink-muted">({log.actorRole})</span>
                      </div>
                      <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">{log.note}</p>
                      <div className="text-[11px] text-ink-subtle mt-1">
                        {formatDateTimeID(log.timestamp)} •{' '}
                        {log.oldStatus ? `${log.oldStatus} → ${log.newStatus}` : log.newStatus}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </GlassCard>
        </StaggerItem>
      </StaggerContainer>

      {/* Cancel Modal */}
      <Modal
        open={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="Batalkan Pengajuan?"
        description={`Pengajuan ${submission.submissionNumber} akan berstatus Dibatalkan dan tidak lagi diproses.`}
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="cancel-reason" className="block text-xs font-semibold text-ink mb-1.5">
              Alasan Pembatalan (Opsional)
            </label>
            <textarea
              id="cancel-reason"
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Contoh: Revisi spesifikasi pengadaan."
              className="glass-input w-full p-3 rounded-xl text-sm text-ink"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCancelModalOpen(false)}>
              Kembali
            </Button>
            <Button variant="danger" onClick={handleConfirmCancel}>
              Ya, Batalkan
            </Button>
          </div>
        </div>
      </Modal>
    </PageTransition>
  );
}
