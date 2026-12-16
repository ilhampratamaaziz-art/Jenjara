import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  CheckCircle2,
  Eye,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { canUseDemoRoleSwitcher } from '../core/authConfig';
import { formatRelativeTimeID, formatRupiah } from '../core/formatters';
import { canApproverActOnSubmission, getCurrentApproverStep } from '../core/routingEngine';
import { DEMO_PERSONAS, SUBMISSION_TYPES } from '../core/seedData';
import type { Submission, SubmissionType } from '../core/types';
import { PageTransition, StaggerItem } from '../motion';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { Button, LinkButton } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { GlassCard } from '../components/ui/GlassCard';
import { Modal } from '../components/ui/Modal';
import { StatusBadge } from '../components/ui/StatusBadge';

type InboxTab = 'waiting' | 'in_progress' | 'completed';
type InboxSortOption = 'newest' | 'oldest' | 'amount_desc' | 'amount_asc';

export function ApprovalInboxPage() {
  const submissions = useWorkspaceStore((s) => s.submissions);
  const activeUser = useWorkspaceStore((s) => s.getActiveUser());
  const setActivePersona = useWorkspaceStore((s) => s.setActivePersona);
  const approveSubmission = useWorkspaceStore((s) => s.approveSubmission);
  const rejectSubmission = useWorkspaceStore((s) => s.rejectSubmission);

  const [tab, setTab] = useState<InboxTab>('waiting');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | SubmissionType>('ALL');
  const [sortBy, setSortBy] = useState<InboxSortOption>('newest');
  const [actionModal, setActionModal] = useState<{
    mode: 'approve' | 'reject';
    submission: Submission;
  } | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [actionError, setActionError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const decisionLockRef = useRef(false);

  const approverPersonas = DEMO_PERSONAS.filter((p) => p.role === 'approver');
  const demoSwitcherEnabled = canUseDemoRoleSwitcher();

  const waitingList = useMemo(() => {
    if (activeUser.role === 'approver') {
      return submissions.filter((s) => canApproverActOnSubmission(s, activeUser));
    }
    if (activeUser.role === 'applicant') {
      return [];
    }
    return submissions.filter((s) => s.status === 'Pending' || s.status === 'In Review');
  }, [submissions, activeUser]);

  const inProgressList = useMemo(
    () => submissions.filter((s) => s.status === 'Pending' || s.status === 'In Review'),
    [submissions],
  );

  const completedList = useMemo(
    () => submissions.filter((s) => s.status === 'Approved' || s.status === 'Rejected'),
    [submissions],
  );

  const currentList = useMemo(() => {
    const base =
      tab === 'waiting' ? waitingList : tab === 'in_progress' ? inProgressList : completedList;
    const q = query.trim().toLowerCase();
    const filtered = base.filter((s) => {
      if (typeFilter !== 'ALL' && s.type !== typeFilter) return false;
      if (!q) return true;
      return (
        s.submissionNumber.toLowerCase().includes(q) ||
        s.title.toLowerCase().includes(q) ||
        s.applicantName.toLowerCase().includes(q) ||
        s.unitName.toLowerCase().includes(q) ||
        s.type.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
      }
      if (sortBy === 'amount_desc') {
        return b.amount - a.amount;
      }
      if (sortBy === 'amount_asc') {
        return a.amount - b.amount;
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [tab, waitingList, inProgressList, completedList, query, typeFilter, sortBy]);

  const handleConfirmAction = () => {
    if (!actionModal || decisionLockRef.current || isProcessing) return;
    decisionLockRef.current = true;
    setIsProcessing(true);
    try {
      if (actionModal.mode === 'approve') {
        approveSubmission(actionModal.submission.id, noteInput);
      } else {
        if (noteInput.trim().length < 5) {
          setActionError('Alasan penolakan wajib diisi minimal 5 karakter.');
          return;
        }
        rejectSubmission(actionModal.submission.id, noteInput);
      }
      setActionModal(null);
      setNoteInput('');
      setActionError('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal memproses keputusan.');
    } finally {
      decisionLockRef.current = false;
      setIsProcessing(false);
    }
  };

  return (
    <PageTransition className="space-y-5">
      {/* 1. Heading */}
      <StaggerItem className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#25354C] tracking-[-0.02em] leading-tight">
            Approval Inbox
          </h1>
          <p className="text-sm text-ink-muted mt-1 leading-relaxed">
            Pengajuan yang menunggu keputusan Anda.
          </p>
        </div>
      </StaggerItem>

      {/* 2. Role Context & Quick Approver Level Switcher (Demo Mode) */}
      <StaggerItem>
        <GlassCard variant="elevated" padding="sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-linear-to-br from-powder to-lavender text-primary-deep flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#25354C]">
                  {activeUser.role === 'approver'
                    ? `Bertugas sebagai ${activeUser.name} — ${activeUser.title}`
                    : `Simulasi Demo Mode: ${activeUser.title}`}
                </div>
                <p className="text-xs text-ink-muted mt-0.5">
                  {activeUser.role === 'approver'
                    ? 'Anda hanya dapat memproses pengajuan yang sedang berada pada giliran jenjang Anda.'
                    : 'Pergantian peran ini hanya simulasi lokal untuk demonstrasi alur kerja, bukan autentikasi atau kontrol akses produksi.'}
                </p>
              </div>
            </div>

            {demoSwitcherEnabled && (
              <div className="flex flex-wrap xl:flex-nowrap items-center gap-1.5 xl:shrink-0">
                {approverPersonas.map((p) => {
                  const isSelected = activeUser.id === p.id;
                  const countForLevel = submissions.filter((s) =>
                    canApproverActOnSubmission(s, p),
                  ).length;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setActivePersona(p.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap transition-[transform,background-color,border-color,color,box-shadow] duration-150 cursor-pointer inline-flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-linear-to-r from-[#509FEB] to-primary text-white border-white/40 shadow-xs'
                          : 'bg-white/80 text-ink border-[#D6E6F9] hover:border-primary'
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>{p.title.split(' (')[0]}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                          isSelected ? 'bg-white/25 text-white' : 'bg-powder text-primary-deep'
                        }`}
                      >
                        {countForLevel}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </GlassCard>
      </StaggerItem>

      {/* 3. Tabs + Search */}
      <StaggerItem>
        <GlassCard variant="elevated" padding="sm">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap xl:flex-nowrap" role="tablist" aria-label="Filter antrean persetujuan">
              {[
                {
                  id: 'waiting' as InboxTab,
                  label:
                    activeUser.role === 'approver'
                      ? `Giliran Saya (${waitingList.length})`
                      : activeUser.role === 'applicant'
                        ? 'Tugas Persetujuan (0)'
                        : `Menunggu (${waitingList.length})`,
                },
                { id: 'in_progress' as InboxTab, label: `Semua Diproses (${inProgressList.length})` },
                { id: 'completed' as InboxTab, label: `Selesai (${completedList.length})` },
              ].map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-[background-color,color,box-shadow] duration-150 cursor-pointer ${
                      active
                        ? 'bg-powder text-[#2166B3] shadow-2xs'
                        : 'text-ink-muted hover:bg-[#F3F8FF] hover:text-[#25354C]'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap xl:flex-nowrap items-center gap-2">
              <div className="relative w-full sm:w-52 xl:w-56">
                <Search
                  className="w-4 h-4 text-[#7892B0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="approval-inbox-search"
                  name="inboxSearch"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari pengajuan, pemohon..."
                  aria-label="Cari di Approval Inbox"
                  className="glass-input w-full h-9 pl-9 pr-3 rounded-xl text-xs text-[#25354C]"
                />
              </div>

              <select
                id="approval-inbox-type-filter"
                name="inboxTypeFilter"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'ALL' | SubmissionType)}
                aria-label="Filter jenis pengajuan di Inbox"
                className="glass-input h-9 px-3 rounded-xl text-xs font-semibold text-ink"
              >
                <option value="ALL">Semua Jenis</option>
                {SUBMISSION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <div className="relative flex items-center">
                <ArrowUpDown
                  className="w-3.5 h-3.5 text-[#7892B0] absolute left-2.5 pointer-events-none"
                  aria-hidden="true"
                />
                <select
                  id="approval-inbox-sort"
                  name="inboxSort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as InboxSortOption)}
                  aria-label="Urutkan antrean Inbox"
                  className="glass-input h-9 pl-8 pr-3 rounded-xl text-xs font-semibold text-ink"
                >
                  <option value="newest">Terbaru</option>
                  <option value="oldest">Terlama</option>
                  <option value="amount_desc">Nominal Tertinggi</option>
                  <option value="amount_asc">Nominal Terendah</option>
                </select>
              </div>

              {(query !== '' || typeFilter !== 'ALL' || sortBy !== 'newest') && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setTypeFilter('ALL');
                    setSortBy('newest');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-primary-deep hover:bg-powder/70 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
            </div>
          </div>
        </GlassCard>
      </StaggerItem>

      {/* 4. Submissions Queue */}
      <StaggerItem>
        {currentList.length === 0 ? (
          <EmptyState
            title={
              tab === 'waiting' && activeUser.role === 'applicant' && query === '' && typeFilter === 'ALL'
                ? 'Anda sedang menggunakan peran Pemohon'
                : 'Tidak ada antrean yang cocok'
            }
            description={
              query !== '' || typeFilter !== 'ALL'
                ? 'Tidak ada data yang sesuai dengan filter atau kata kunci pencarian pada tab ini.'
                : tab === 'waiting' && activeUser.role === 'applicant'
                  ? 'Hanya Penyetuju (Kepala Unit, Manajer, Direktur) yang memiliki tugas persetujuan. Pilih salah satu peran penyetuju di atas atau buka tab Semua Diproses.'
                  : tab === 'waiting' && activeUser.role === 'approver'
                    ? `Seluruh pengajuan untuk giliran ${activeUser.title} sudah selesai ditinjau.`
                    : 'Tidak ada data pengajuan pada tab ini.'
            }
            action={
              query !== '' || typeFilter !== 'ALL' ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setQuery('');
                    setTypeFilter('ALL');
                    setSortBy('newest');
                  }}
                >
                  Reset Filter
                </Button>
              ) : tab === 'waiting' && activeUser.role === 'applicant' ? (
                <Button variant="soft" size="sm" onClick={() => setTab('in_progress')}>
                  Lihat Semua Diproses ({inProgressList.length})
                </Button>
              ) : undefined
            }
          />
        ) : (
          <GlassCard variant="elevated" padding="none" className="overflow-hidden">
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F4F9FF]/80 border-b border-[#E1EEFC] text-[11px] font-bold uppercase tracking-wider text-[#6F829B]">
                    <th className="py-3.5 px-5">No. Pengajuan</th>
                    <th className="py-3.5 px-4">Judul & Tahap</th>
                    <th className="py-3.5 px-4">Pemohon</th>
                    <th className="py-3.5 px-4 text-right">Nominal</th>
                    <th className="py-3.5 px-4">Waktu</th>
                    <th className="py-3.5 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBF3FC] text-sm">
                  {currentList.map((sub) => {
                    const currentStep = getCurrentApproverStep(sub);
                    const canAct = canApproverActOnSubmission(sub, activeUser);
                    return (
                      <tr key={sub.id} className="hover:bg-[#F3F9FF]/75 transition-colors">
                        <td className="py-4 px-5 whitespace-nowrap">
                          <Link
                            to={`/approval-inbox/${sub.id}`}
                            className="text-xs font-bold text-primary-deep hover:underline"
                          >
                            {sub.submissionNumber}
                          </Link>
                        </td>
                        <td className="py-4 px-4 min-w-52.5">
                          <Link
                            to={`/approval-inbox/${sub.id}`}
                            className="font-semibold text-[#25354C] hover:text-primary-deep line-clamp-1"
                          >
                            {sub.title}
                          </Link>
                          <div className="flex items-center gap-2 mt-1">
                            <StatusBadge
                              status={sub.status}
                              customLabel={
                                currentStep ? `Giliran ${currentStep.roleLabel}` : undefined
                              }
                              size="xs"
                            />
                          </div>
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="w-7 h-7 rounded-lg bg-powder text-primary-deep text-[11px] font-bold flex items-center justify-center shrink-0">
                              {sub.applicantInitials}
                            </span>
                            <div>
                              <div className="text-xs font-semibold text-[#25354C]">
                                {sub.applicantName}
                              </div>
                              <div className="text-[11px] text-[#70829A]">{sub.unitName}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-4 text-right whitespace-nowrap font-display font-bold text-[#25354C]">
                          {formatRupiah(sub.amount)}
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap text-xs text-ink-muted">
                          {formatRelativeTimeID(sub.updatedAt)}
                        </td>
                        <td className="py-4 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {canAct && (
                              <>
                                <Button
                                  variant="success"
                                  size="sm"
                                  leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                                  onClick={() => {
                                    setActionError('');
                                    setNoteInput('');
                                    setActionModal({ mode: 'approve', submission: sub });
                                  }}
                                >
                                  Setujui
                                </Button>
                                <Button
                                  variant="danger"
                                  size="sm"
                                  leftIcon={<XCircle className="w-3.5 h-3.5" />}
                                  onClick={() => {
                                    setActionError('');
                                    setNoteInput('');
                                    setActionModal({ mode: 'reject', submission: sub });
                                  }}
                                >
                                  Tolak
                                </Button>
                              </>
                            )}
                            <LinkButton
                              to={`/approval-inbox/${sub.id}`}
                              variant={canAct ? 'secondary' : 'soft'}
                              size="sm"
                              leftIcon={<Eye className="w-3.5 h-3.5" />}
                            >
                              {canAct ? 'Tinjau' : 'Detail'}
                            </LinkButton>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Queue */}
            <div className="md:hidden divide-y divide-[#EBF3FC]">
              {currentList.map((sub) => {
                const currentStep = getCurrentApproverStep(sub);
                const canAct = canApproverActOnSubmission(sub, activeUser);
                return (
                  <div key={sub.id} className="p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={`/approval-inbox/${sub.id}`}
                        className="text-xs font-bold text-primary-deep"
                      >
                        {sub.submissionNumber}
                      </Link>
                      <StatusBadge
                        status={sub.status}
                        customLabel={currentStep ? `Giliran ${currentStep.roleLabel}` : undefined}
                        size="xs"
                      />
                    </div>
                    <Link
                      to={`/approval-inbox/${sub.id}`}
                      className="font-semibold text-sm text-[#25354C] block leading-snug"
                    >
                      {sub.title}
                    </Link>
                    <div className="flex items-center justify-between text-xs text-ink-muted">
                      <span>
                        {sub.applicantName} • {sub.unitName}
                      </span>
                      <span className="font-display font-bold text-[#25354C]">
                        {formatRupiah(sub.amount)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {canAct && (
                        <>
                          <Button
                            variant="success"
                            size="sm"
                            leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                            onClick={() => {
                              setActionError('');
                              setNoteInput('');
                              setActionModal({ mode: 'approve', submission: sub });
                            }}
                          >
                            Setujui
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            leftIcon={<XCircle className="w-3.5 h-3.5" />}
                            onClick={() => {
                              setActionError('');
                              setNoteInput('');
                              setActionModal({ mode: 'reject', submission: sub });
                            }}
                          >
                            Tolak
                          </Button>
                        </>
                      )}
                      <LinkButton
                        to={`/approval-inbox/${sub.id}`}
                        variant={canAct ? 'secondary' : 'primary'}
                        size="sm"
                        leftIcon={<Eye className="w-3.5 h-3.5" />}
                      >
                        {canAct ? 'Tinjau' : 'Detail'}
                      </LinkButton>
                    </div>
                  </div>
                );
              })}
            </div>
          </GlassCard>
        )}
      </StaggerItem>

      {/* Quick Approve / Reject Modal */}
      <Modal
        open={Boolean(actionModal)}
        onClose={() => setActionModal(null)}
        title={
          actionModal?.mode === 'approve'
            ? `Setujui ${actionModal.submission.submissionNumber}`
            : `Tolak ${actionModal?.submission.submissionNumber}`
        }
        description={actionModal?.submission.title}
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <label
              htmlFor="quick-decision-note"
              className="block text-xs font-semibold text-ink mb-1.5"
            >
              {actionModal?.mode === 'reject'
                ? 'Alasan Penolakan (Wajib diisi) *'
                : 'Catatan Persetujuan (Opsional)'}
            </label>
            <textarea
              id="quick-decision-note"
              rows={3}
              value={noteInput}
              onChange={(e) => {
                setNoteInput(e.target.value);
                setActionError('');
              }}
              placeholder={
                actionModal?.mode === 'reject'
                  ? 'Tuliskan alasan penolakan secara jelas untuk pemohon...'
                  : 'Tambahkan catatan singkat jika diperlukan...'
              }
              className="glass-input w-full p-3 rounded-xl text-sm text-[#25354C]"
            />
            {actionError && (
              <p className="mt-1.5 text-xs font-medium text-danger-deep">{actionError}</p>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setActionModal(null)}>
              Batal
            </Button>
            {actionModal?.mode === 'approve' ? (
              <Button
                variant="success"
                loading={isProcessing}
                disabled={isProcessing}
                onClick={handleConfirmAction}
              >
                Konfirmasi Setujui
              </Button>
            ) : (
              <Button
                variant="danger"
                loading={isProcessing}
                disabled={isProcessing}
                onClick={handleConfirmAction}
              >
                Konfirmasi Tolak
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </PageTransition>
  );
}
