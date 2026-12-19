import { useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  FileText,
  Paperclip,
  ShieldCheck,
  UserCheck,
  UserCircle2,
  XCircle,
} from 'lucide-react';
import { canUseDemoRoleSwitcher } from '../core/authConfig';
import { formatDateTimeID, formatFileSize, formatRupiah } from '../core/formatters';
import {
  canApproverActOnSubmission,
  findMatchingActiveDelegation,
  getCurrentApproverStep,
} from '../core/routingEngine';
import { DEMO_PERSONAS } from '../core/seedData';
import { PageTransition, StaggerContainer, StaggerItem } from '../motion';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { ApprovalFlowStepper } from '../components/ui/ApprovalFlowStepper';
import { Button, LinkButton } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { GlassCard } from '../components/ui/GlassCard';
import { StatusBadge } from '../components/ui/StatusBadge';

export function ApprovalDetailPage() {
  const { id } = useParams<{ id: string }>();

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
  const approveSubmission = useWorkspaceStore((s) => s.approveSubmission);
  const rejectSubmission = useWorkspaceStore((s) => s.rejectSubmission);

  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const decisionLockRef = useRef(false);

  if (!submission) {
    return (
      <PageTransition>
        <EmptyState
          title="Dokumen persetujuan tidak ditemukan"
          description="Data pengajuan yang ingin ditinjau tidak tersedia."
          action={
            <LinkButton to="/approval-inbox" variant="primary">
              Kembali ke Approval Inbox
            </LinkButton>
          }
        />
      </PageTransition>
    );
  }

  const currentStep = getCurrentApproverStep(submission);
  const canAct = canApproverActOnSubmission(submission, activeUser, delegations);
  const activeDelegation = canAct
    ? findMatchingActiveDelegation(submission, activeUser, delegations)
    : null;
  const demoSwitcherEnabled = canUseDemoRoleSwitcher();
  const matchingDemoApprover = currentStep
    ? DEMO_PERSONAS.find((p) => p.approverLevel === currentStep.level)
    : null;

  const handleApprove = () => {
    if (decisionLockRef.current || isProcessing) return;
    decisionLockRef.current = true;
    setIsProcessing(true);
    setError('');
    try {
      approveSubmission(submission.id, note);
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyetujui pengajuan.');
    } finally {
      decisionLockRef.current = false;
      setIsProcessing(false);
    }
  };

  const handleReject = () => {
    if (decisionLockRef.current || isProcessing) return;
    setError('');
    if (note.trim().length < 5) {
      setError('Alasan penolakan wajib diisi minimal 5 karakter sebelum menolak pengajuan.');
      return;
    }
    decisionLockRef.current = true;
    setIsProcessing(true);
    try {
      rejectSubmission(submission.id, note);
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menolak pengajuan.');
    } finally {
      decisionLockRef.current = false;
      setIsProcessing(false);
    }
  };

  return (
    <PageTransition className="space-y-6">
      {/* 1. Heading */}
      <StaggerItem className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Link
            to="/approval-inbox"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-subtle text-xs font-semibold text-primary-deep hover:border-primary transition-all mb-2.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Approval Inbox
          </Link>
          <div className="flex items-center gap-3 flex-wrap min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em] leading-tight">
              Detail Approval
            </h1>
            <StatusBadge status={submission.status} />
          </div>
          <p className="text-sm text-ink-muted mt-1">
            <span className="font-bold text-primary-deep">{submission.submissionNumber}</span> •{' '}
            {submission.title}
          </p>
        </div>

        <LinkButton to={`/pengajuan/${submission.id}`} variant="secondary" size="sm">
          Lihat Versi Pemohon
        </LinkButton>
      </StaggerItem>

      {/* 2. Approval Route Progress */}
      <StaggerItem>
        <GlassCard variant="elevated" padding="lg">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-ink">
              Progres Jalur Persetujuan
            </h2>
            <span className="text-xs font-medium text-ink-muted">{submission.ruleName}</span>
          </div>
          <div className="rounded-2xl bg-surface-soft border border-border-soft p-5">
            <ApprovalFlowStepper
              steps={submission.approvalRoute}
              applicantLabel={submission.applicantName}
            />
          </div>
        </GlassCard>
      </StaggerItem>

      {/* 3. Main Content + Sticky Decision Action Panel */}
      <StaggerContainer className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start" staggerDelay={0.08}>
        {/* Left: Full Submission Context + Timeline */}
        <StaggerItem className="lg:col-span-7 space-y-5">
          <GlassCard variant="elevated" padding="lg" className="space-y-4">
            <h2 className="font-display text-base font-bold text-ink border-b border-border-soft pb-3">
              Informasi Lengkap Pengajuan
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
              <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-ink-muted">
                  <UserCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Pemohon
                </div>
                <div className="font-bold text-ink mt-1">{submission.applicantName}</div>
              </div>
              <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-ink-muted">
                  <Building2 className="w-3.5 h-3.5" aria-hidden="true" /> Unit / Divisi
                </div>
                <div className="font-bold text-ink mt-1">{submission.unitName}</div>
              </div>
              <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-ink-muted">
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" /> Jenis
                </div>
                <div className="font-bold text-ink mt-1">{submission.type}</div>
              </div>
              <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-ink-muted">
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" /> Diajukan
                </div>
                <div className="font-bold text-ink mt-1">
                  {formatDateTimeID(submission.createdAt)}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-[#191713] border border-[#5E4B2C]/65 p-4 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Nominal Diajukan
              </span>
              <span className="font-display text-2xl font-extrabold text-primary-deep tabular-nums">
                {formatRupiah(submission.amount)}
              </span>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-1.5">
                Justifikasi & Rincian
              </div>
              <p className="text-sm text-ink leading-relaxed bg-surface rounded-xl p-4 border border-border-soft">
                {submission.description}
              </p>
            </div>

            {submission.attachments.length > 0 && (
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-2">
                  Lampiran Pendukung
                </div>
                <ul className="space-y-2">
                  {submission.attachments.map((att) => (
                    <li
                      key={att.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-surface border border-border-soft text-xs"
                    >
                      <span className="flex items-center gap-2 font-semibold text-ink">
                        <Paperclip className="w-3.5 h-3.5 text-primary-strong" />
                        {att.name}
                      </span>
                      <span className="text-ink-muted">{formatFileSize(att.sizeBytes)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </GlassCard>

          <GlassCard variant="elevated" padding="lg" className="space-y-4">
            <h2 className="font-display text-base font-bold text-ink border-b border-border-soft pb-3">
              Timeline Persetujuan & Audit
            </h2>
            <ol className="space-y-4">
              {auditLogs.map((log, idx) => (
                <li key={log.id} className="relative flex gap-3.5">
                  {idx < auditLogs.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="absolute left-2.25 top-5 -bottom-4.5 w-0.5 bg-powder"
                    />
                  )}
                  <span
                    className={`mt-1 w-5 h-5 rounded-full ring-4 ring-white shrink-0 ${
                      log.action === 'APPROVED_FINAL' || log.action === 'APPROVED_STEP'
                        ? 'bg-success'
                        : log.action === 'REJECTED'
                          ? 'bg-danger'
                          : 'bg-primary'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-ink">
                      {log.actorName}{' '}
                      <span className="font-medium text-ink-muted">({log.actorRole})</span>
                    </div>
                    <p className="text-xs text-ink-muted mt-0.5">{log.note}</p>
                    <div className="text-[11px] text-ink-subtle mt-1">
                      {formatDateTimeID(log.timestamp)}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </GlassCard>
        </StaggerItem>

        {/* Right: Sticky Approval Decision Panel */}
        <StaggerItem className="lg:col-span-5 lg:sticky lg:top-24">
          <GlassCard variant="elevated" padding="lg" className="space-y-5">
            <div className="flex items-center gap-3 border-b border-border-soft pb-4">
              <div className="w-10 h-10 rounded-2xl bg-linear-to-br from-powder to-lavender text-primary-deep flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-ink">
                  Panel Keputusan Penyetuju
                </h2>
                <p className="text-xs text-ink-muted">
                  Aktif sebagai: <strong className="text-ink">{activeUser.title}</strong>
                </p>
              </div>
            </div>

            {canAct && currentStep ? (
              <div className="space-y-4">
                <div className="rounded-xl bg-surface-soft border border-primary/45 p-3.5 text-xs text-primary-deep">
                  <strong>
                    {activeDelegation
                      ? `Giliran Anda via Delegasi dari ${activeDelegation.delegatorName} (${currentStep.roleLabel}):`
                      : `Giliran Anda (${currentStep.roleLabel}):`}
                  </strong>{' '}
                  Tinjau informasi di samping lalu berikan keputusan. Setiap keputusan dicatat
                  permanen pada audit log.
                </div>

                <div>
                  <label
                    htmlFor="approval-decision-note"
                    className="block text-xs font-semibold text-ink mb-1.5"
                  >
                    Catatan Keputusan{' '}
                    <span className="text-ink-subtle font-normal">
                      (Wajib diisi jika menolak)
                    </span>
                  </label>
                  <textarea
                    id="approval-decision-note"
                    rows={4}
                    value={note}
                    onChange={(e) => {
                      setNote(e.target.value);
                      setError('');
                    }}
                    placeholder="Contoh: Disetujui sesuai alokasi anggaran unit / Ditolak karena spesifikasi perlu revisi..."
                    className="glass-input w-full p-3.5 rounded-xl text-sm text-ink"
                  />
                  {error && (
                    <p className="mt-2 text-xs font-semibold text-danger-deep flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {error}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <Button
                    variant="success"
                    size="lg"
                    loading={isProcessing}
                    disabled={isProcessing}
                    leftIcon={<CheckCircle2 className="w-4 h-4" />}
                    onClick={handleApprove}
                    className="w-full"
                  >
                    Setujui Tahap Ini
                  </Button>
                  <Button
                    variant="danger"
                    size="lg"
                    loading={isProcessing}
                    disabled={isProcessing}
                    leftIcon={<XCircle className="w-4 h-4" />}
                    onClick={handleReject}
                    className="w-full"
                  >
                    Tolak Pengajuan
                  </Button>
                </div>
              </div>
            ) : submission.status === 'Approved' ? (
              <div className="rounded-2xl bg-[#16271D] border border-[#2C563E] p-5 text-center space-y-2">
                <CheckCircle2 className="w-9 h-9 text-success-deep mx-auto" aria-hidden="true" />
                <div className="font-display font-bold text-success-deep">
                  Persetujuan Telah Selesai
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Seluruh jenjang persetujuan untuk {submission.submissionNumber} telah disetujui.
                  Tidak dapat dilakukan persetujuan ulang.
                </p>
              </div>
            ) : submission.status === 'Rejected' ? (
              <div className="rounded-2xl bg-[#2A1717] border border-[#5C2B2A] p-5 text-center space-y-2">
                <XCircle className="w-9 h-9 text-danger-deep mx-auto" aria-hidden="true" />
                <div className="font-display font-bold text-danger-deep">
                  Workflow Dihentikan (Ditolak)
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Pengajuan ini telah ditolak sehingga tahap lanjutan otomatis dihentikan.
                </p>
              </div>
            ) : activeUser.role === 'jury' ? (
              <div className="rounded-2xl bg-surface-soft border border-border-strong p-5 space-y-3">
                <div className="text-sm font-bold text-ink">
                  Mode Auditor (Read-Only)
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Mode Auditor (Read-Only): Anda dapat meninjau dokumen dan riwayat persetujuan,
                  tetapi tidak memiliki kewenangan untuk menyetujui atau menolak pengajuan.
                </p>
                {demoSwitcherEnabled && currentStep && matchingDemoApprover && (
                  <>
                    <Button
                      variant="primary"
                      size="md"
                      leftIcon={<UserCheck className="w-4 h-4" />}
                      onClick={() => setActivePersona(matchingDemoApprover.id)}
                      className="w-full"
                    >
                      Beralih ke {currentStep.roleLabel}
                    </Button>
                    <p className="text-[11px] text-ink-subtle leading-relaxed">
                      Tersedia pada mode simulasi lokal dan dinonaktifkan saat autentikasi aktif.
                    </p>
                  </>
                )}
              </div>
            ) : currentStep && matchingDemoApprover ? (
              <div className="rounded-2xl bg-surface-soft border border-border-strong p-5 space-y-3">
                <div className="text-sm font-bold text-ink">
                  Bukan Giliran Jenjang Anda
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Tahap aktif saat ini adalah <strong>{currentStep.roleLabel}</strong> (
                  {currentStep.approverName}). Sistem mencegah pemrosesan di luar urutan tahap.
                </p>
                {demoSwitcherEnabled && (
                  <>
                    <Button
                      variant="primary"
                      size="md"
                      leftIcon={<UserCheck className="w-4 h-4" />}
                      onClick={() => setActivePersona(matchingDemoApprover.id)}
                      className="w-full"
                    >
                      Beralih ke {currentStep.roleLabel}
                    </Button>
                    <p className="text-[11px] text-ink-subtle leading-relaxed">
                      Tersedia pada mode simulasi lokal dan dinonaktifkan saat autentikasi aktif.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-surface-soft border border-border-soft p-4 text-xs text-ink-muted">
                Pengajuan berstatus <strong>{submission.status}</strong> dan tidak memiliki tahap
                persetujuan aktif.
              </div>
            )}
          </GlassCard>
        </StaggerItem>
      </StaggerContainer>
    </PageTransition>
  );
}
