import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import { supabaseClient } from '../../core/supabase';
import type { TypedSupabaseClient } from '../../services/serviceUtils';
import { decideSubmission } from '../../services/approvals.service';
import { PageTransition, StaggerItem } from '../../motion';
import { Button } from '../../components/ui/Button';
import { GlassCard } from '../../components/ui/GlassCard';

/**
 * Production Approval Detail decision panel.
 * Calls `public.jenjara_decide_submission` — authorization and state checks
 * are strictly enforced by the database RPC.
 */
export function ProductionApprovalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lockRef = useRef(false);

  const handleDecision = async (decision: 'APPROVED' | 'REJECTED') => {
    if (!id || lockRef.current || busy) return;
    setError(null);
    setSuccessMsg(null);

    if (decision === 'REJECTED' && note.trim().length < 5) {
      setError('Alasan penolakan wajib diisi minimal 5 karakter.');
      return;
    }

    lockRef.current = true;
    setBusy(true);
    try {
      await decideSubmission(supabaseClient as TypedSupabaseClient | null, {
        approvalId: id,
        decision,
        note,
      });
      setSuccessMsg(
        decision === 'APPROVED'
          ? 'Persetujuan berhasil dicatat oleh server.'
          : 'Penolakan berhasil dicatat oleh server.',
      );
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses keputusan persetujuan.');
    } finally {
      lockRef.current = false;
      setBusy(false);
    }
  };

  return (
    <PageTransition className="space-y-5">
      <StaggerItem>
        <Link to="/approval-inbox" className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-deep hover:underline mb-1.5">
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Approval Inbox
        </Link>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-[#25354C] tracking-[-0.02em] leading-tight">
          Keputusan Persetujuan
        </h1>
        <p className="text-sm text-ink-muted mt-1 leading-relaxed">
          Tinjau dan tetapkan keputusan untuk tahap ini.
        </p>
      </StaggerItem>

      <StaggerItem>
        <GlassCard variant="elevated" padding="lg" className="max-w-2xl space-y-4">
          {error && (
            <div role="alert" className="flex items-start gap-2.5 rounded-xl bg-[#FFF3F5] border border-[#FFC4CE] p-3.5 text-xs text-danger-deep">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#EEFBF3] border border-[#BBEFD2] p-3.5 text-xs text-[#1E7C4C]">
              <span>{successMsg}</span>
              <Button variant="secondary" size="sm" onClick={() => navigate('/approval-inbox')}>
                Kembali ke Inbox
              </Button>
            </div>
          )}

          <div>
            <label htmlFor="prod-decision-note" className="block text-xs font-semibold text-ink mb-1.5">
              Catatan Keputusan
            </label>
            <textarea
              id="prod-decision-note"
              rows={4}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="glass-input w-full p-3.5 rounded-xl text-sm text-[#25354C]"
              placeholder="Tuliskan catatan atau alasan keputusan..."
            />
            <p className="text-[11px] text-ink-subtle mt-1.5">
              Wajib minimal 5 karakter jika menolak.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              variant="success"
              loading={busy}
              disabled={busy}
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
              onClick={() => void handleDecision('APPROVED')}
            >
              Setujui Tahap Ini
            </Button>
            <Button
              variant="danger"
              loading={busy}
              disabled={busy}
              leftIcon={<XCircle className="w-4 h-4" />}
              onClick={() => void handleDecision('REJECTED')}
            >
              Tolak Pengajuan
            </Button>
          </div>
        </GlassCard>
      </StaggerItem>
    </PageTransition>
  );
}
