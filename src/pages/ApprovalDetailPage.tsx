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
import { canApproverActOnSubmission, getCurrentApproverStep } from '../core/routingEngine';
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
  const canAct = canApproverActOnSubmission(submission, activeUser);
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
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#25354C] tracking-[-0.02em] leading-tight">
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
            <h2 className="font-display text-base font-bold text-[#25354C]">
              Progres Jalur Persetujuan
            </h2>
            <span className="text-xs font-medium text-ink-muted">{submission.ruleName}</span>
          </div>
          <div className="rounded-2xl bg-linear-to-r from-[#F4F9FF] via-white/90 to-[#F5F2FF] border border-[#E1EEFC] p-5">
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
            <h2 className="font-display text-base font-bold text-[#25354C] border-b border-[#E5EFFB] pb-3">
              Informasi Lengkap Pengajuan
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
              <div className="rounded-xl bg-[#F7FAFF] border border-[#E3EEFA] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-[#7D8EA3]">
                  <UserCircle2 className="w-3.5 h-3.5" /> Pemohon
                </div>
                <div className="font-bold text-[#25354C] mt-1">{submission.applicantName}</div>
              </div>
              <div className="rounded-xl bg-[#F7FAFF] border border-[#E3EEFA] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-[#7D8EA3]">
                  <Building2 className="w-3.5 h-3.5" /> Unit / Divisi
                </div>
                <div className="font-bold text-[#25354C] mt-1">{submission.unitName}</div>
              </div>
              <div className="rounded-xl bg-[#F7FAFF] border border-[#E3EEFA] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-[#7D8EA3]">
                  <FileText className="w-3.5 h-3.5" /> Jenis
                </div>
                <div className="font-bold text-[#25354C] mt-1">{submission.type}</div>
              </div>
              <div className="rounded-xl bg-[#F7FAFF] border border-[#E3EEFA] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-[#7D8EA3]">
                  <Calendar className="w-3.5 h-3.5" /> Diajukan
                </div>
                <div className="font-bold text-[#25354C] mt-1">
                  {formatDateTimeID(submission.createdAt)}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-linear-to-r from-[#EEF6FF] to-[#F3F0FF] border border-[#D4E6FA] p-4 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#5B7290]">
                Nominal Diajukan
              </span>
              <span className="font-display text-2xl font-extrabold text-primary-deep">
                {formatRupiah(submission.amount)}
              </span>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#7D8EA3] mb-1.5">
                Justifikasi & Rincian
              </div>
              <p className="text-sm text-ink leading-relaxed bg-white/80 rounded-xl p-4 border border-[#E3EEFA]">
                {submission.description}
              </p>
            </div>

            {submission.attachments.length > 0 && (
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#7D8EA3] mb-2">
                  Lampiran Pendukung
                </div>
                <ul className="space-y-2">
                  {submission.attachments.map((att) => (
                    <li
                      key={att.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white/85 border border-[#E1EEFC] text-xs"
                    >
                      <span className="flex items-center gap-2 font-semibold text-[#25354C]">
                        <Paperclip className="w-3.5 h-3.5 text-primary-strong" />
                        {att.name}
                      </span>
                      <span className="text-[#70829A]">{formatFileSize(att.sizeBytes)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </GlassCard>

          <GlassCard variant="elevated" padding="lg" className="space-y-4">
            <h2 className="font-display text-base font-bold text-[#25354C] border-b border-[#E5EFFB] pb-3">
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
                    <div className="text-xs font-bold text-[#25354C]">
                      {log.actorName}{' '}
                      <span className="font-medium text-[#70829A]">({log.actorRole})</span>
                    </div>
                    <p className="text-xs text-[#4A5A71] mt-0.5">{log.note}</p>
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
            <div className="flex items-center gap-3 border-b border-[#E5EFFB] pb-4">
              <div className="w-10 h-10 rounded-2xl bg-linear-to-br from-powder to-lavender text-primary-deep flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-[#25354C]">
                  Panel Keputusan Penyetuju
                </h2>
                <p className="text-xs text-ink-muted">
                  Aktif sebagai: <strong className="text-[#25354C]">{activeUser.title}</strong>
                </p>
              </div>
            </div>

            {canAct && currentStep ? (
              <div className="space-y-4">
                <div className="rounded-xl bg-[#EEF7FF] border border-[#B9DCFA] p-3.5 text-xs text-[#2166B3]">
                  <strong>Giliran Anda ({currentStep.roleLabel}):</strong> Tinjau informasi di
                  samping lalu berikan keputusan. Setiap keputusan dicatat permanen pada audit log.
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
                    className="glass-input w-full p-3.5 rounded-xl text-sm text-[#25354C]"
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
              <div className="rounded-2xl bg-[#EEFBF3] border border-[#BBEFD2] p-5 text-center space-y-2">
                <CheckCircle2 className="w-9 h-9 text-success-deep mx-auto" />
                <div className="font-display font-bold text-[#1E7C4C]">
                  Persetujuan Telah Selesai
                </div>
                <p className="text-xs text-[#3C6E54] leading-relaxed">
                  Seluruh jenjang persetujuan untuk {submission.submissionNumber} telah disetujui.
                  Tidak dapat dilakukan persetujuan ulang.
                </p>
              </div>
            ) : submission.status === 'Rejected' ? (
              <div className="rounded-2xl bg-[#FFF3F5] border border-[#FFC4CE] p-5 text-center space-y-2">
                <XCircle className="w-9 h-9 text-danger-deep mx-auto" />
                <div className="font-display font-bold text-[#B6324A]">
                  Workflow Dihentikan (Ditolak)
                </div>
                <p className="text-xs text-[#7D434E] leading-relaxed">
                  Pengajuan ini telah ditolak sehingga tahap lanjutan otomatis dihentikan.
                </p>
              </div>
            ) : currentStep && matchingDemoApprover ? (
              <div className="rounded-2xl bg-[#F5F9FF] border border-[#D4E6FA] p-5 space-y-3">
                <div className="text-sm font-bold text-[#25354C]">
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
                      Demo: Beralih ke {currentStep.roleLabel}
                    </Button>
                    <p className="text-[11px] text-ink-subtle leading-relaxed">
                      Tombol ini khusus Demo Mode dan otomatis dinonaktifkan pada Production Mode.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2ECF8] p-4 text-xs text-ink-muted">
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
