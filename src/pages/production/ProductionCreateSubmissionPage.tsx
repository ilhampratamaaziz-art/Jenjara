import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Info, Save, Send } from 'lucide-react';
import { useAuth } from '../../core/auth/useAuth';
import { supabaseClient } from '../../core/supabase';
import { SUBMISSION_TYPES } from '../../core/seedData';
import type { TypedSupabaseClient } from '../../services/serviceUtils';
import {
  createDraft,
  getSubmissionById,
  submitSubmission,
  updateDraft,
  type SubmissionRecord,
} from '../../services/submissions.service';
import { PageTransition, StaggerItem } from '../../motion';
import { Button, LinkButton } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { GlassCard } from '../../components/ui/GlassCard';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';

/**
 * Shared Production Create / Edit Draft page.
 * - Create mode calls `jenjara_create_draft` (unit derived server-side) and optionally `jenjara_submit_submission`.
 * - Edit mode (`/pengajuan/:id/edit`) loads the existing Draft and calls `jenjara_update_draft` RPC
 *   (NEVER executes direct table UPDATE). Requires migration `20261219013000_create_update_draft_rpc.sql`.
 */
export function ProductionCreateSubmissionPage() {
  const navigate = useNavigate();
  const { id: editId } = useParams<{ id: string }>();
  const isEditMode = Boolean(editId);
  const { context } = useAuth();

  const [existing, setExisting] = useState<SubmissionRecord | null>(null);
  const [loadingExisting, setLoadingExisting] = useState(isEditMode);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [submissionType, setSubmissionType] = useState<string>(SUBMISSION_TYPES[0]);
  const [amountInput, setAmountInput] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [discardModalOpen, setDiscardModalOpen] = useState(false);
  const lockRef = useRef(false);

  useEffect(() => {
    if (!isEditMode || !editId) {
      setExisting(null);
      setLoadingExisting(false);
      setLoadError(null);
      return;
    }

    let cancelled = false;
    setLoadingExisting(true);
    setLoadError(null);

    getSubmissionById(supabaseClient as TypedSupabaseClient | null, editId)
      .then((row) => {
        if (cancelled) return;
        if (!row) {
          setExisting(null);
          setLoadError('Draf tidak ditemukan atau Anda tidak memiliki hak akses.');
          return;
        }
        setExisting(row);
        setTitle(row.title);
        setSubmissionType(row.submissionType);
        setAmountInput(String(Math.round(row.amount)));
        setDescription(row.description);
      })
      .catch((err) => {
        if (cancelled) return;
        setExisting(null);
        setLoadError(err instanceof Error ? err.message : 'Gagal memuat draf pengajuan.');
      })
      .finally(() => {
        if (!cancelled) setLoadingExisting(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isEditMode, editId]);

  const parsedAmount = useMemo(() => {
    const cleaned = amountInput.replace(/[^\d]/g, '');
    return cleaned ? Number.parseInt(cleaned, 10) : 0;
  }, [amountInput]);

  const isDirty = useMemo(() => {
    if (!isEditMode || !existing) return false;
    return (
      title !== existing.title ||
      submissionType !== existing.submissionType ||
      parsedAmount !== Math.round(existing.amount) ||
      description !== existing.description
    );
  }, [isEditMode, existing, title, submissionType, parsedAmount, description]);

  const handleRequestBack = () => {
    if (!isEditMode || !editId) {
      navigate('/pengajuan-saya');
      return;
    }
    if (isDirty) {
      setDiscardModalOpen(true);
      return;
    }
    navigate(`/pengajuan/${editId}`);
  };

  const handleSave = async (submitAfterCreate: boolean) => {
    if (lockRef.current || submitting) return;
    setError(null);

    if (title.trim().length < 4 || title.trim().length > 140) {
      setError('Judul pengajuan harus 4–140 karakter.');
      return;
    }
    if (parsedAmount <= 0) {
      setError('Nominal pengajuan harus lebih besar dari Rp0.');
      return;
    }
    if (description.trim().length < 10 || description.trim().length > 1000) {
      setError('Deskripsi kebutuhan harus 10–1.000 karakter.');
      return;
    }

    lockRef.current = true;
    setSubmitting(true);
    try {
      const client = supabaseClient as TypedSupabaseClient | null;
      if (isEditMode && editId) {
        await updateDraft(client, editId, {
          title,
          submissionType,
          amount: parsedAmount,
          description,
        });
        navigate(`/pengajuan/${editId}`);
        return;
      }

      const draftId = await createDraft(client, {
        title,
        submissionType,
        amount: parsedAmount,
        description,
      });

      if (submitAfterCreate) {
        await submitSubmission(client, draftId);
      }
      navigate(`/pengajuan/${draftId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengajuan.');
    } finally {
      lockRef.current = false;
      setSubmitting(false);
    }
  };

  if (isEditMode && loadingExisting) {
    return (
      <PageTransition>
        <GlassCard variant="elevated" padding="lg" className="text-center text-xs text-ink-muted">
          Memuat draf pengajuan...
        </GlassCard>
      </PageTransition>
    );
  }

  if (isEditMode) {
    if (loadError || !existing) {
      return (
        <PageTransition>
          <EmptyState
            title="Draf tidak dapat dibuka"
            description={loadError ?? 'Draf tidak tersedia atau Anda tidak memiliki hak akses.'}
            action={
              <LinkButton to="/pengajuan-saya" variant="primary">
                Kembali ke Pengajuan Saya
              </LinkButton>
            }
          />
        </PageTransition>
      );
    }
    if (existing.status !== 'Draft') {
      return (
        <PageTransition>
          <EmptyState
            title="Pengajuan tidak dapat diedit"
            description={`Pengajuan ${existing.submissionNumber} berstatus ${existing.status} sehingga tidak dapat diubah lagi.`}
            action={
              <LinkButton to={`/pengajuan/${existing.id}`} variant="primary">
                Lihat Detail Pengajuan
              </LinkButton>
            }
          />
        </PageTransition>
      );
    }
    if (existing.applicantId !== context?.userId) {
      return (
        <PageTransition>
          <EmptyState
            title="Akses ditolak"
            description="Hanya pemilik draf yang diizinkan mengedit pengajuan ini."
            action={
              <LinkButton to={`/pengajuan/${existing.id}`} variant="primary">
                Kembali ke Detail
              </LinkButton>
            }
          />
        </PageTransition>
      );
    }
  }

  return (
    <PageTransition className="space-y-5">
      <StaggerItem>
        <button
          type="button"
          onClick={handleRequestBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-deep hover:underline mb-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {isEditMode ? 'Kembali ke Detail Draf' : 'Kembali ke Pengajuan Saya'}
        </button>
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em] leading-tight">
            {isEditMode ? 'Edit Draf Pengajuan' : 'Buat Pengajuan'}
          </h1>
          {isEditMode && <StatusBadge status="Draft" />}
        </div>
        <p className="text-sm text-ink-muted mt-1 leading-relaxed">
          {isEditMode && existing
            ? `Perbarui rincian ${existing.submissionNumber}. Status tetap Draf hingga Anda mengirimkannya.`
            : 'Lengkapi rincian pengajuan.'}
        </p>
      </StaggerItem>

      <StaggerItem>
        <GlassCard variant="elevated" padding="lg" className="max-w-3xl space-y-5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-[#2A1717] border border-[#5C2B2A] p-3.5 text-xs text-danger-deep"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="rounded-xl bg-surface-soft border border-border-strong p-3.5 text-xs text-ink-muted flex items-start gap-2.5 leading-relaxed">
            <Info className="w-4 h-4 text-primary-deep shrink-0 mt-0.5" />
            <div>
              Unit: <strong className="text-ink">{context?.unit?.name}</strong>.
              {isEditMode
                ? ' Perubahan draf disimpan melalui RPC terotorisasi tanpa mengaktifkan jalur persetujuan.'
                : ' Lampiran (PDF, JPG, PNG, DOCX, XLSX; maks. 10 MB) dapat diunggah setelah draf disimpan.'}
            </div>
          </div>

          <form
            onSubmit={(e: React.FormEvent) => {
              e.preventDefault();
              void handleSave(!isEditMode);
            }}
            noValidate
            className="space-y-4"
          >
            <div>
              <label htmlFor="prod-title" className="block text-xs font-semibold text-ink mb-1.5">
                Judul Pengajuan *
              </label>
              <input
                id="prod-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="glass-input w-full h-11 px-4 rounded-xl text-sm text-ink"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prod-type" className="block text-xs font-semibold text-ink mb-1.5">
                  Jenis Pengajuan *
                </label>
                <select
                  id="prod-type"
                  value={submissionType}
                  onChange={(e) => setSubmissionType(e.target.value)}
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
                <label htmlFor="prod-amount" className="block text-xs font-semibold text-ink mb-1.5">
                  Nominal (IDR) *
                </label>
                <input
                  id="prod-amount"
                  type="text"
                  inputMode="numeric"
                  value={parsedAmount > 0 ? new Intl.NumberFormat('id-ID').format(parsedAmount) : ''}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="0"
                  className="glass-input w-full h-11 px-4 rounded-xl text-sm font-display font-bold text-ink"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prod-desc" className="block text-xs font-semibold text-ink mb-1.5">
                Deskripsi &amp; Justifikasi *
              </label>
              <textarea
                id="prod-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="glass-input w-full p-3.5 rounded-xl text-sm text-ink"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border-soft">
              {isEditMode ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={submitting}
                    onClick={handleRequestBack}
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    loading={submitting}
                    disabled={submitting}
                    leftIcon={<Save className="w-4 h-4" />}
                  >
                    Simpan Perubahan
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    loading={submitting}
                    disabled={submitting}
                    leftIcon={<Save className="w-4 h-4" />}
                    onClick={() => void handleSave(false)}
                  >
                    Simpan Draf
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    loading={submitting}
                    disabled={submitting}
                    leftIcon={<Send className="w-4 h-4" />}
                  >
                    Buat &amp; Kirim
                  </Button>
                </>
              )}
            </div>
          </form>
        </GlassCard>
      </StaggerItem>

      <Modal
        open={discardModalOpen}
        onClose={() => setDiscardModalOpen(false)}
        title="Buang Perubahan Draf?"
        description="Perubahan yang belum disimpan akan hilang dan draf tetap seperti sebelumnya."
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
