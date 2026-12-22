import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  Paperclip,
  Save,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { canCreateSubmission, canEditDraftByUser } from '../core/accessControl';
import { canUseDemoRoleSwitcher } from '../core/authConfig';
import { formatFileSize, formatRupiah } from '../core/formatters';
import {
  DESCRIPTION_MAX_LENGTH,
  generateApprovalRoute,
  validateSubmissionInput,
} from '../core/routingEngine';
import { SUBMISSION_TYPES, UNITS } from '../core/seedData';
import type { Attachment, SubmissionType } from '../core/types';
import { PageTransition, StaggerItem } from '../motion';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { ApprovalFlowStepper } from '../components/ui/ApprovalFlowStepper';
import { Button, LinkButton } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { GlassCard } from '../components/ui/GlassCard';
import { Modal } from '../components/ui/Modal';
import { StatusBadge } from '../components/ui/StatusBadge';

const QUICK_AMOUNTS = [500_000, 1_500_000, 3_500_000, 7_500_000];

export function CreateSubmissionPage() {
  const navigate = useNavigate();
  const { id: editId } = useParams<{ id: string }>();
  const isEditMode = Boolean(editId);
  const [searchParams] = useSearchParams();
  const initialNominalParam = Number(searchParams.get('nominal'));
  const resubmitId = !isEditMode ? searchParams.get('resubmit') : null;

  const createSubmission = useWorkspaceStore((s) => s.createSubmission);
  const updateDraft = useWorkspaceStore((s) => s.updateDraft);
  const existingSubmission = useWorkspaceStore((s) =>
    editId ? s.submissions.find((item) => item.id === editId) : undefined,
  );
  const resubmitCandidate = useWorkspaceStore((s) =>
    resubmitId ? s.submissions.find((item) => item.id === resubmitId) : undefined,
  );
  const rules = useWorkspaceStore((s) => s.rules);
  const activeUser = useWorkspaceStore((s) => s.getActiveUser());
  const setActivePersona = useWorkspaceStore((s) => s.setActivePersona);
  const canCreate = canCreateSubmission(activeUser);
  const canEditExisting = existingSubmission ? canEditDraftByUser(activeUser, existingSubmission) : false;
  const resubmitSource =
    !isEditMode &&
    canCreate &&
    resubmitCandidate &&
    resubmitCandidate.status === 'Rejected' &&
    resubmitCandidate.applicantId === activeUser.id
      ? resubmitCandidate
      : undefined;
  const prefillSource = isEditMode ? existingSubmission : resubmitSource;
  const demoSwitcherEnabled = canUseDemoRoleSwitcher();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [title, setTitle] = useState(() => prefillSource?.title ?? '');
  const [type, setType] = useState<SubmissionType>(
    () => prefillSource?.type ?? 'Pengadaan Barang',
  );
  const [amountInput, setAmountInput] = useState<string>(() => {
    if (prefillSource) return String(prefillSource.amount);
    return Number.isFinite(initialNominalParam) && initialNominalParam >= 1000
      ? String(initialNominalParam)
      : '3000000';
  });
  const [unitId, setUnitId] = useState<string>(() => prefillSource?.unitId ?? UNITS[0].id);
  const [description, setDescription] = useState(() => prefillSource?.description ?? '');
  const [attachments, setAttachments] = useState<Attachment[]>(() => {
    if (isEditMode) return existingSubmission?.attachments ?? [];
    if (!resubmitSource) return [];
    const now = Date.now();
    return resubmitSource.attachments.map((att, idx) => ({
      ...att,
      id: `att-resubmit-${now}-${idx}`,
    }));
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [createdNumber, setCreatedNumber] = useState<string>('');
  const [savedAsDraft, setSavedAsDraft] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [discardModalOpen, setDiscardModalOpen] = useState(false);
  const submitLockRef = useRef(false);
  const hydratedEditIdRef = useRef<string | null>(existingSubmission?.id ?? null);
  const hydratedResubmitIdRef = useRef<string | null>(resubmitSource?.id ?? null);

  useEffect(() => {
    if (!isEditMode || !existingSubmission) return;
    if (hydratedEditIdRef.current === existingSubmission.id) return;
    hydratedEditIdRef.current = existingSubmission.id;
    setTitle(existingSubmission.title);
    setType(existingSubmission.type);
    setAmountInput(String(existingSubmission.amount));
    setUnitId(existingSubmission.unitId);
    setDescription(existingSubmission.description);
    setAttachments(existingSubmission.attachments);
  }, [isEditMode, existingSubmission]);

  useEffect(() => {
    if (isEditMode || !resubmitSource) return;
    if (hydratedResubmitIdRef.current === resubmitSource.id) return;
    hydratedResubmitIdRef.current = resubmitSource.id;
    const now = Date.now();
    setTitle(resubmitSource.title);
    setType(resubmitSource.type);
    setAmountInput(String(resubmitSource.amount));
    setUnitId(resubmitSource.unitId);
    setDescription(resubmitSource.description);
    setAttachments(
      resubmitSource.attachments.map((att, idx) => ({
        ...att,
        id: `att-resubmit-${now}-${idx}`,
      })),
    );
  }, [isEditMode, resubmitSource]);

  const parsedAmount = useMemo(() => {
    const cleaned = amountInput.replace(/[^\d]/g, '');
    return cleaned ? Number.parseInt(cleaned, 10) : 0;
  }, [amountInput]);

  const isDirty = useMemo(() => {
    if (!isEditMode || !existingSubmission) return false;
    const prevAttIds = existingSubmission.attachments.map((a) => a.id).join(',');
    const nextAttIds = attachments.map((a) => a.id).join(',');
    return (
      title !== existingSubmission.title ||
      type !== existingSubmission.type ||
      parsedAmount !== existingSubmission.amount ||
      unitId !== existingSubmission.unitId ||
      description !== existingSubmission.description ||
      prevAttIds !== nextAttIds
    );
  }, [isEditMode, existingSubmission, title, type, parsedAmount, unitId, description, attachments]);

  const handleRequestCancelEdit = () => {
    if (!editId) {
      navigate('/pengajuan-saya');
      return;
    }
    if (isDirty) {
      setDiscardModalOpen(true);
      return;
    }
    navigate(`/pengajuan/${editId}`);
  };

  const liveRoute = useMemo(() => {
    if (parsedAmount < 1000) return null;
    try {
      return generateApprovalRoute(parsedAmount, {
        rules,
        asDraft: false,
        idPrefix: 'live-preview',
      });
    } catch {
      return null;
    }
  }, [parsedAmount, rules]);

  const selectedUnit = UNITS.find((u) => u.id === unitId);

  const ALLOWED_DEMO_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.docx', '.xlsx']);
  const MAX_DEMO_FILE_SIZE_BYTES = 10 * 1024 * 1024;
  const MAX_DEMO_FILES = 5;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const validFiles: Attachment[] = [];
    const rejectedMessages: string[] = [];

    for (const [idx, file] of Array.from(files).entries()) {
      const extMatch = /\.[^.]+$/.exec(file.name.toLowerCase());
      const ext = extMatch ? extMatch[0] : '';
      if (!ALLOWED_DEMO_EXTENSIONS.has(ext)) {
        rejectedMessages.push(`Format "${file.name}" tidak didukung (gunakan PDF, JPG, PNG, DOCX, atau XLSX).`);
        continue;
      }
      if (file.size > MAX_DEMO_FILE_SIZE_BYTES) {
        rejectedMessages.push(`Ukuran "${file.name}" melebihi batas maksimal 10 MB.`);
        continue;
      }
      validFiles.push({
        id: `att-${Date.now()}-${idx}`,
        name: file.name,
        sizeBytes: file.size || 128_000,
        mimeType: file.type || 'application/octet-stream',
        uploadedAt: new Date().toISOString(),
      });
    }

    if (attachments.length + validFiles.length > MAX_DEMO_FILES) {
      rejectedMessages.push(`Maksimal ${MAX_DEMO_FILES} berkas lampiran per pengajuan.`);
    }

    if (validFiles.length > 0) {
      setAttachments((prev) => [...prev, ...validFiles].slice(0, MAX_DEMO_FILES));
    }

    setErrors((prev) => {
      const next = { ...prev };
      if (rejectedMessages.length > 0) {
        next.attachments = rejectedMessages[0];
      } else {
        delete next.attachments;
      }
      return next;
    });

    e.target.value = '';
  };

  const handleValidateAndProceed = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateSubmissionInput({
      title,
      type,
      amount: parsedAmount,
      unitId,
      description,
      attachments,
    });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});
    setStep(2);
  };

  const handleFinalSubmit = (saveAsDraft: boolean) => {
    if (submitLockRef.current || isSubmitting) return;
    const validation = validateSubmissionInput({
      title,
      type,
      amount: parsedAmount,
      unitId,
      description,
      attachments,
      saveAsDraft: isEditMode ? true : saveAsDraft,
    });
    if (!validation.valid) {
      setErrors(validation.errors);
      setStep(1);
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      if (isEditMode && editId) {
        updateDraft(editId, {
          title,
          type,
          amount: parsedAmount,
          unitId,
          description,
          attachments,
          saveAsDraft: true,
        });
        navigate(`/pengajuan/${editId}`);
        return;
      }

      const created = createSubmission({
        title,
        type,
        amount: parsedAmount,
        unitId,
        description,
        attachments,
        saveAsDraft,
      });
      setCreatedId(created.id);
      setCreatedNumber(created.submissionNumber);
      setSavedAsDraft(saveAsDraft);
      setStep(3);
    } catch (err) {
      setErrors({
        form: err instanceof Error ? err.message : 'Gagal menyimpan pengajuan.',
      });
      setStep(1);
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (isEditMode) {
    if (!existingSubmission) {
      return (
        <PageTransition>
          <EmptyState
            title="Draf tidak ditemukan"
            description="Pengajuan yang ingin diedit tidak tersedia di workspace ini."
            action={
              <LinkButton to="/pengajuan-saya" variant="primary">
                Kembali ke Pengajuan Saya
              </LinkButton>
            }
          />
        </PageTransition>
      );
    }
    if (existingSubmission.status !== 'Draft') {
      return (
        <PageTransition>
          <EmptyState
            title="Pengajuan tidak dapat diedit"
            description={`Pengajuan ${existingSubmission.submissionNumber} sudah berstatus ${existingSubmission.status} sehingga isinya tidak dapat diubah.`}
            action={
              <LinkButton to={`/pengajuan/${existingSubmission.id}`} variant="primary">
                Lihat Detail Pengajuan
              </LinkButton>
            }
          />
        </PageTransition>
      );
    }
    if (!canEditExisting) {
      return (
        <PageTransition>
          <EmptyState
            title="Akses ditolak"
            description="Hanya pemilik draf dengan izin pemohon yang dapat mengedit draf pengajuan ini."
            action={
              <LinkButton to={`/pengajuan/${existingSubmission.id}`} variant="primary">
                Kembali ke Detail
              </LinkButton>
            }
          />
        </PageTransition>
      );
    }
  }

  const stepsMeta = [
    { num: 1, label: 'Isi Formulir' },
    { num: 2, label: 'Konfirmasi' },
    { num: 3, label: 'Selesai' },
  ];

  return (
    <PageTransition className="space-y-6">
      {/* 1. Heading & Back Link */}
      <StaggerItem className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={handleRequestCancelEdit}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-subtle text-xs font-semibold text-primary-deep hover:border-primary transition-all mb-2.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {isEditMode ? 'Kembali ke Detail Draf' : 'Kembali ke Pengajuan Saya'}
          </button>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em] leading-tight">
              {isEditMode ? 'Edit Draf Pengajuan' : 'Buat Pengajuan Baru'}
            </h1>
            {isEditMode && <StatusBadge status="Draft" />}
          </div>
          <p className="text-sm text-ink-muted mt-1 leading-relaxed">
            {isEditMode && existingSubmission
              ? `Perbarui informasi ${existingSubmission.submissionNumber} sebelum dikirim ke jalur persetujuan. Status tetap Draf sampai Anda menekan Kirim.`
              : resubmitSource
                ? `Data diisi ulang dari ${resubmitSource.submissionNumber} yang ditolak. Kirim untuk membuat nomor pengajuan baru tanpa mengubah riwayat lama.`
                : 'Lengkapi rincian pengajuan untuk menentukan jalur persetujuan.'}
          </p>
        </div>
      </StaggerItem>

      {resubmitSource && step === 1 && (
        <StaggerItem>
          <div
            role="status"
            data-testid="resubmit-info-banner"
            className="rounded-xl bg-powder/55 border border-primary/45 p-3.5 text-xs text-ink leading-relaxed"
          >
            <strong className="text-primary-deep">Pengajuan Ulang:</strong> Formulir terisi otomatis dari{' '}
            <span className="font-semibold text-ink">{resubmitSource.submissionNumber}</span> (Ditolak).
            Pengajuan lama dan seluruh catatan Audit Trail-nya tetap tersimpan utuh sebagai arsip.
          </div>
        </StaggerItem>
      )}

      {errors.form && (
        <StaggerItem>
          <div
            role="alert"
            className="rounded-xl bg-[#2A1717] border border-[#5C2B2A] p-3.5 text-xs text-danger-deep"
          >
            {errors.form}
          </div>
        </StaggerItem>
      )}

      {/* 2. 3-Step Visual Progress Bar (matches reference design) */}
      {!isEditMode && (
      <StaggerItem>
        <GlassCard variant="elevated" padding="sm">
          <ol className="flex items-center justify-between max-w-2xl mx-auto px-1 sm:px-2 py-1 gap-1 sm:gap-2">
            {stepsMeta.map((s, idx) => {
              const isDone = step > s.num;
              const isActive = step === s.num;
              return (
                <li key={s.num} className="flex items-center flex-1 last:flex-none min-w-0">
                  <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
                    <span
                      className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full text-xs font-bold flex items-center justify-center shrink-0 transition-all ${
                        isDone
                          ? 'bg-success text-[#101010]'
                          : isActive
                            ? 'bg-primary text-[#101010] shadow-sm ring-4 ring-powder'
                            : 'bg-surface-soft text-ink-subtle border border-border-strong'
                      }`}
                    >
                      {isDone ? <CheckCircle2 className="w-4 h-4" /> : s.num}
                    </span>
                    <span
                      className={`text-[11px] sm:text-sm font-semibold leading-tight sm:whitespace-nowrap ${
                        isActive || isDone ? 'text-ink' : 'text-ink-subtle'
                      }`}
                    >
                      {s.label}
                    </span>
                  </div>
                  {idx < stepsMeta.length - 1 && (
                    <div
                      aria-hidden="true"
                      className={`flex-1 min-w-2 h-0.5 mx-1.5 sm:mx-5 rounded-full ${
                        step > s.num ? 'bg-success' : 'bg-powder'
                      }`}
                    />
                  )}
                </li>
              );
            })}
          </ol>
        </GlassCard>
      </StaggerItem>
      )}

      {/* Read-only Jury Notice in Demo Mode */}
      {!canCreate && (
        <StaggerItem>
          <GlassCard variant="elevated" padding="sm" className="border-warning/75 bg-[#2B2316]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-ink">
                <strong className="text-warning-deep">Mode Peninjau (Read-Only):</strong>{' '}
                Peran ini hanya untuk observasi dan tidak dapat membuat atau mengirim
                pengajuan. Anda tetap dapat menguji pratinjau jalur otomatis di bawah ini.
              </div>
              {demoSwitcherEnabled && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setActivePersona('usr-app-01')}
                  className="shrink-0"
                >
                  Beralih ke Pemohon
                </Button>
              )}
            </div>
          </GlassCard>
        </StaggerItem>
      )}

      {/* 3. Main Form + Live Routing Preview */}
      {step === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <StaggerItem className="lg:col-span-7">
            <GlassCard variant="elevated" padding="lg">
              <form onSubmit={handleValidateAndProceed} noValidate className="space-y-5">
                <div className="flex items-center justify-between border-b border-border-soft pb-3.5">
                  <h2 className="font-display text-base font-bold text-ink">
                    Informasi Pengajuan
                  </h2>
                  <span className="text-xs text-ink-muted">
                    Pemohon: <strong className="text-ink">{activeUser.name}</strong>
                  </span>
                </div>

                {/* Title */}
                <div>
                  <label
                    htmlFor="sub-title"
                    className="block text-xs font-semibold text-ink mb-1.5"
                  >
                    Judul Pengajuan <span className="text-[#E35970]">*</span>
                  </label>
                  <input
                    id="sub-title"
                    type="text"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (errors.title) setErrors((p) => ({ ...p, title: '' }));
                    }}
                    placeholder="Contoh: Pengadaan Perangkat Penunjang Kelas"
                    aria-invalid={Boolean(errors.title)}
                    aria-describedby={errors.title ? 'err-title' : undefined}
                    className="glass-input w-full h-11 px-4 rounded-xl text-sm text-ink"
                  />
                  {errors.title && (
                    <p id="err-title" className="mt-1.5 text-xs font-medium text-danger-deep">
                      {errors.title}
                    </p>
                  )}
                </div>

                {/* Type & Unit */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="sub-type"
                      className="block text-xs font-semibold text-ink mb-1.5"
                    >
                      Jenis Pengajuan <span className="text-[#E35970]">*</span>
                    </label>
                    <select
                      id="sub-type"
                      value={type}
                      onChange={(e) => setType(e.target.value as SubmissionType)}
                      className="glass-input w-full h-11 px-3.5 rounded-xl text-sm text-ink"
                    >
                      {SUBMISSION_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="sub-unit"
                      className="block text-xs font-semibold text-ink mb-1.5"
                    >
                      Unit / Divisi <span className="text-[#E35970]">*</span>
                    </label>
                    <select
                      id="sub-unit"
                      value={unitId}
                      onChange={(e) => setUnitId(e.target.value)}
                      className="glass-input w-full h-11 px-3.5 rounded-xl text-sm text-ink"
                    >
                      {UNITS.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Amount */}
                <div>
                  <label
                    htmlFor="sub-amount"
                    className="block text-xs font-semibold text-ink mb-1.5"
                  >
                    Nominal Pengajuan (IDR) <span className="text-[#E35970]">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-ink-muted">
                      Rp
                    </span>
                    <input
                      id="sub-amount"
                      type="text"
                      inputMode="numeric"
                      value={parsedAmount > 0 ? new Intl.NumberFormat('id-ID').format(parsedAmount) : ''}
                      onChange={(e) => {
                        setAmountInput(e.target.value);
                        if (errors.amount) setErrors((p) => ({ ...p, amount: '' }));
                      }}
                      placeholder="0"
                      aria-invalid={Boolean(errors.amount)}
                      aria-describedby={errors.amount ? 'err-amount' : undefined}
                      className="glass-input w-full h-11 pl-11 pr-4 rounded-xl text-sm font-display font-bold text-ink"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {QUICK_AMOUNTS.map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          setAmountInput(String(val));
                          if (errors.amount) setErrors((p) => ({ ...p, amount: '' }));
                        }}
                        className={`min-h-10 sm:min-h-0 px-3 sm:px-2.5 py-1.5 sm:py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          parsedAmount === val
                            ? 'bg-powder text-primary-deep border-primary'
                            : 'bg-surface-soft text-ink-muted border-border-soft hover:bg-surface-hover'
                        }`}
                      >
                        {formatRupiah(val)}
                      </button>
                    ))}
                  </div>
                  {errors.amount && (
                    <p id="err-amount" className="mt-1.5 text-xs font-medium text-danger-deep">
                      {errors.amount}
                    </p>
                  )}
                </div>

                {/* Description */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="sub-desc"
                      className="block text-xs font-semibold text-ink"
                    >
                      Deskripsi & Justifikasi Kebutuhan <span className="text-[#E35970]">*</span>
                    </label>
                    <span
                      className={`text-[11px] font-medium ${
                        description.trim().length > DESCRIPTION_MAX_LENGTH
                          ? 'text-danger-deep font-semibold'
                          : 'text-ink-muted'
                      }`}
                    >
                      {description.trim().length} / {DESCRIPTION_MAX_LENGTH}
                    </span>
                  </div>
                  <textarea
                    id="sub-desc"
                    rows={4}
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      if (errors.description) setErrors((p) => ({ ...p, description: '' }));
                    }}
                    placeholder="Jelaskan latar belakang, rincian kebutuhan, dan manfaat pengajuan secara ringkas..."
                    aria-invalid={Boolean(errors.description)}
                    aria-describedby={errors.description ? 'err-desc' : undefined}
                    className="glass-input w-full p-3.5 rounded-xl text-sm text-ink resize-y"
                  />
                  {errors.description && (
                    <p id="err-desc" className="mt-1.5 text-xs font-medium text-danger-deep">
                      {errors.description}
                    </p>
                  )}
                </div>

                {/* Optional Attachments */}
                <div>
                  <label
                    htmlFor="sub-files"
                    className="block text-xs font-semibold text-ink mb-1.5"
                  >
                    Lampiran Pendukung <span className="text-ink-subtle font-normal">(Opsional)</span>
                  </label>
                  <label
                    htmlFor="sub-files"
                    className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-primary/50 bg-surface-soft hover:bg-surface-hover px-4 py-3.5 text-xs font-semibold text-primary-deep cursor-pointer transition-colors"
                  >
                    <Paperclip className="w-4 h-4" />
                    <span>Pilih berkas RAB / Proposal / Penawaran (maks. 5 berkas)</span>
                    <input
                      id="sub-files"
                      name="attachments"
                      type="file"
                      multiple
                      accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx,application/pdf,image/jpeg,image/png,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                  {errors.attachments && (
                    <p role="alert" className="mt-1.5 text-xs font-medium text-danger-deep">
                      {errors.attachments}
                    </p>
                  )}

                  {attachments.length > 0 && (
                    <ul className="mt-2.5 space-y-1.5">
                      {attachments.map((att) => (
                        <li
                          key={att.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface border border-border-soft text-xs"
                        >
                          <span className="truncate font-medium text-ink">
                            {att.name}{' '}
                            <span className="text-ink-subtle">({formatFileSize(att.sizeBytes)})</span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                            }
                            aria-label={`Hapus lampiran ${att.name}`}
                            className="p-1 text-danger-deep hover:bg-[#2A1717] rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border-soft">
                  {isEditMode ? (
                    <>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={isSubmitting}
                        onClick={handleRequestCancelEdit}
                      >
                        Batal
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="lg"
                        loading={isSubmitting}
                        disabled={isSubmitting || !canEditExisting}
                        leftIcon={<Save className="w-4 h-4" />}
                        onClick={() => handleFinalSubmit(true)}
                      >
                        Simpan Perubahan
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="secondary"
                        loading={isSubmitting}
                        disabled={isSubmitting || !canCreate}
                        leftIcon={<Save className="w-4 h-4" />}
                        onClick={() => handleFinalSubmit(true)}
                      >
                        Simpan Draf
                      </Button>
                      <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        disabled={isSubmitting || !canCreate}
                        rightIcon={<ArrowRight className="w-4 h-4" />}
                      >
                        Lanjut ke Konfirmasi
                      </Button>
                    </>
                  )}
                </div>
              </form>
            </GlassCard>
          </StaggerItem>

          {/* Live Routing Preview Panel */}
          <StaggerItem className="lg:col-span-5 lg:sticky lg:top-24">
            <GlassCard variant="elevated" padding="lg" className="space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-linear-to-br from-powder to-lavender text-primary-deep flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-ink">
                    Jalur Persetujuan (Otomatis)
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Dihitung real-time dari Routing Engine terpusat
                  </p>
                </div>
              </div>

              {liveRoute ? (
                <>
                  <div className="rounded-2xl bg-surface-soft border border-border-soft p-4">
                    <ApprovalFlowStepper steps={liveRoute.steps} orientation="vertical" />
                  </div>

                  <div className="rounded-xl bg-surface-soft border border-border-strong p-3.5 text-xs space-y-1">
                    <div className="font-bold text-primary-deep">{liveRoute.rule.name}</div>
                    <p className="text-ink-muted leading-relaxed">{liveRoute.rule.description}</p>
                    <p className="text-[11px] text-ink-muted pt-1">
                      Aturan ambang nominal ini merupakan konfigurasi kebijakan organisasi dan akan
                      disimpan sebagai snapshot tetap saat dikirim.
                    </p>
                  </div>
                </>
              ) : (
                <div className="rounded-2xl bg-surface-soft border border-border-soft p-6 text-center text-xs text-ink-muted">
                  Masukkan nominal minimal Rp1.000 untuk melihat jalur persetujuan otomatis.
                </div>
              )}
            </GlassCard>
          </StaggerItem>
        </div>
      )}

      {/* Step 2: Confirmation View */}
      {step === 2 && liveRoute && (
        <StaggerItem>
          <GlassCard variant="elevated" padding="lg" className="max-w-3xl mx-auto space-y-6">
            <div className="border-b border-border-soft pb-4">
              <h2 className="font-display text-lg font-bold text-ink">
                Konfirmasi Detail Pengajuan
              </h2>
              <p className="text-xs text-ink-muted mt-1">
                Periksa kembali seluruh data dan jalur persetujuan sebelum dokumen dikirim.
              </p>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5 sm:col-span-2">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Judul Pengajuan
                </dt>
                <dd className="font-bold text-ink mt-1">{title}</dd>
              </div>
              <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Jenis & Unit
                </dt>
                <dd className="font-semibold text-ink mt-1">
                  {type} • {selectedUnit?.name}
                </dd>
              </div>
              <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Nominal
                </dt>
                <dd className="font-display font-extrabold text-lg text-primary-deep mt-0.5">
                  {formatRupiah(parsedAmount)}
                </dd>
              </div>
              <div className="rounded-xl bg-surface-soft border border-border-soft p-3.5 sm:col-span-2">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Deskripsi
                </dt>
                <dd className="text-ink mt-1 leading-relaxed">{description}</dd>
              </div>
            </dl>

            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-primary-deep">
                Snapshot Jalur Persetujuan ({liveRoute.steps.length} Tingkat)
              </div>
              <div className="rounded-2xl bg-surface-soft border border-border-soft p-4">
                <ApprovalFlowStepper steps={liveRoute.steps} />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border-soft">
              <Button
                variant="secondary"
                leftIcon={<ArrowLeft className="w-4 h-4" />}
                onClick={() => setStep(1)}
              >
                Ubah Formulir
              </Button>
              <div className="flex items-center gap-2.5">
                <Button
                  variant="soft"
                  loading={isSubmitting}
                  disabled={isSubmitting || !canCreate}
                  leftIcon={<Save className="w-4 h-4" />}
                  onClick={() => handleFinalSubmit(true)}
                >
                  Simpan Draf
                </Button>
                <Button
                  variant="primary"
                  size="lg"
                  loading={isSubmitting}
                  disabled={isSubmitting || !canCreate}
                  leftIcon={<Send className="w-4 h-4" />}
                  onClick={() => handleFinalSubmit(false)}
                >
                  Kirim Pengajuan
                </Button>
              </div>
            </div>
          </GlassCard>
        </StaggerItem>
      )}

      {/* Step 3: Success State + Direct Redirect to Detail */}
      {step === 3 && createdId && (
        <StaggerItem>
          <GlassCard variant="elevated" padding="lg" className="max-w-xl mx-auto text-center space-y-5 py-10">
            <div className="w-16 h-16 rounded-3xl bg-[#16271D] border border-[#2C563E] text-success-deep flex items-center justify-center mx-auto shadow-sm">
              <FileCheck2 className="w-8 h-8" />
            </div>
            <div>
              <span className="inline-flex px-3 py-1 rounded-full bg-powder text-primary-deep text-xs font-bold">
                {createdNumber}
              </span>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-ink mt-3">
                {savedAsDraft ? 'Draf Pengajuan Berhasil Disimpan!' : 'Pengajuan Berhasil Dikirim!'}
              </h2>
              <p className="text-sm text-ink-muted mt-2 leading-relaxed">
                {savedAsDraft
                  ? 'Pengajuan tersimpan sebagai draf dan belum dikirim ke jalur persetujuan. Anda dapat meninjau atau mengirimnya kapan saja dari halaman detail.'
                  : 'Jalur persetujuan otomatis telah dikunci dan aktivitas pertama tercatat pada audit timeline.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button
                variant="primary"
                size="lg"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => navigate(`/pengajuan/${createdId}`)}
              >
                Lihat Detail Pengajuan
              </Button>
              <Button
                variant="secondary"
                size="lg"
                onClick={() => navigate('/pengajuan-saya')}
              >
                Daftar Pengajuan
              </Button>
            </div>
          </GlassCard>
        </StaggerItem>
      )}
      <Modal
        open={discardModalOpen}
        onClose={() => setDiscardModalOpen(false)}
        title="Buang Perubahan Draf?"
        description="Perubahan yang belum disimpan akan hilang dan draf tetap seperti versi sebelumnya."
        size="sm"
      >
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDiscardModalOpen(false)}>
            Lanjutkan Mengedit
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setDiscardModalOpen(false);
              if (editId) navigate(`/pengajuan/${editId}`);
            }}
          >
            Ya, Buang Perubahan
          </Button>
        </div>
      </Modal>
    </PageTransition>
  );
}
