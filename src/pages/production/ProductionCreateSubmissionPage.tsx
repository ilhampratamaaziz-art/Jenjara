import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Info, Save, Send } from 'lucide-react';
import { useAuth } from '../../core/auth/useAuth';
import { supabaseClient } from '../../core/supabase';
import { SUBMISSION_TYPES } from '../../core/seedData';
import type { TypedSupabaseClient } from '../../services/serviceUtils';
import { createDraft, submitSubmission } from '../../services/submissions.service';
import { PageTransition, StaggerItem } from '../../motion';
import { Button } from '../../components/ui/Button';
import { GlassCard } from '../../components/ui/GlassCard';

/**
 * Production submission creation page.
 * - Calls `jenjara_create_draft` (NO `p_unit_id` — unit is derived server-side).
 * - Optionally calls `jenjara_submit_submission` right after draft creation.
 * - File upload is intentionally disabled until `register_attachment` RPC exists.
 */
export function ProductionCreateSubmissionPage() {
  const navigate = useNavigate();
  const { context } = useAuth();
  const [title, setTitle] = useState('');
  const [submissionType, setSubmissionType] = useState<string>(SUBMISSION_TYPES[0]);
  const [amountInput, setAmountInput] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const lockRef = useRef(false);

  const parsedAmount = useMemo(() => {
    const cleaned = amountInput.replace(/[^\d]/g, '');
    return cleaned ? Number.parseInt(cleaned, 10) : 0;
  }, [amountInput]);

  const handleSave = async (submitAfterCreate: boolean) => {
    if (lockRef.current || submitting) return;
    setError(null);

    if (title.trim().length < 4) {
      setError('Judul pengajuan minimal 4 karakter.');
      return;
    }
    if (parsedAmount <= 0) {
      setError('Nominal pengajuan harus lebih besar dari Rp0.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Deskripsi kebutuhan minimal 10 karakter.');
      return;
    }

    lockRef.current = true;
    setSubmitting(true);
    try {
      const client = supabaseClient as TypedSupabaseClient | null;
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

  return (
    <PageTransition className="space-y-5">
      <StaggerItem>
        <Link
          to="/pengajuan-saya"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-deep hover:underline mb-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Pengajuan Saya
        </Link>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#25354C] tracking-tight">
          Buat Pengajuan Baru
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          Unit pengaju ditentukan otomatis oleh server berdasarkan profil resmi Anda.
        </p>
      </StaggerItem>

      <StaggerItem>
        <GlassCard variant="elevated" padding="lg" className="max-w-3xl space-y-5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-[#FFF3F5] border border-[#FFC4CE] p-3.5 text-xs text-danger-deep"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="rounded-xl bg-[#F4F9FF] border border-[#D4E6FA] p-3.5 text-xs text-[#4E6178] flex items-start gap-2.5">
            <Info className="w-4 h-4 text-primary-deep shrink-0 mt-0.5" />
            <div>
              Unit pengaju (server-side): <strong className="text-[#25354C]">{context?.unit?.name}</strong>.
              Unggah lampiran dinonaktifkan sementara hingga RPC registrasi lampiran tersedia.
            </div>
          </div>

          <form
            onSubmit={(e: React.FormEvent) => {
              e.preventDefault();
              void handleSave(true);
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
                className="glass-input w-full h-11 px-4 rounded-xl text-sm text-[#25354C]"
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
                  className="glass-input w-full h-11 px-3.5 rounded-xl text-sm text-[#25354C]"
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
                  className="glass-input w-full h-11 px-4 rounded-xl text-sm font-display font-bold text-[#25354C]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prod-desc" className="block text-xs font-semibold text-ink mb-1.5">
                Deskripsi & Justifikasi *
              </label>
              <textarea
                id="prod-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="glass-input w-full p-3.5 rounded-xl text-sm text-[#25354C]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5EFFB]">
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
                Buat & Kirim
              </Button>
            </div>
          </form>
        </GlassCard>
      </StaggerItem>
    </PageTransition>
  );
}
