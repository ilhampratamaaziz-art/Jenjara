import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  BookOpen,
  FilePlus2,
  FileText,
  HelpCircle,
  History,
  Home,
  Inbox,
  Search,
  Shield,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import { formatRupiah } from '../../core/formatters';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { Modal } from '../ui/Modal';
import { StatusBadge } from '../ui/StatusBadge';

const QUICK_ROUTES = [
  { label: 'Dashboard', to: '/', icon: Home, keywords: 'beranda ringkasan statistik' },
  { label: 'Buat Pengajuan Baru', to: '/pengajuan-saya/baru', icon: FilePlus2, keywords: 'tambah form baru' },
  { label: 'Pengajuan Saya', to: '/pengajuan-saya', icon: FileText, keywords: 'daftar dokumen saya' },
  { label: 'Approval Inbox', to: '/approval-inbox', icon: Inbox, keywords: 'antrean setuju tolak' },
  { label: 'Riwayat Persetujuan', to: '/riwayat-persetujuan', icon: History, keywords: 'log audit keputusan' },
  { label: 'Simulator Jalur', to: '/simulator-jalur', icon: SlidersHorizontal, keywords: 'simulasi nominal routing' },
  { label: 'Audit Trail', to: '/audit-trail', icon: History, keywords: 'audit jejak log sistem' },
  { label: 'Delegasi Persetujuan', to: '/delegasi', icon: UserCheck, keywords: 'delegasi wewenang pengganti' },
  { label: 'Governance Control Center', to: '/tata-kelola/aturan', icon: Shield, keywords: 'governance tata kelola aturan maker checker' },
  { label: 'Bantuan', to: '/bantuan', icon: HelpCircle, keywords: 'faq panduan cara' },
  { label: 'Dokumentasi', to: '/dokumentasi', icon: BookOpen, keywords: 'arsitektur aturan peran' },
];

export function GlobalSearchModal() {
  const navigate = useNavigate();
  const open = useWorkspaceStore((s) => s.searchModalOpen);
  const setOpen = useWorkspaceStore((s) => s.setSearchModalOpen);
  const submissions = useWorkspaceStore((s) => s.submissions);
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();

  const matchingSubmissions = useMemo(() => {
    if (!q) return submissions.slice(0, 5);
    return submissions
      .filter(
        (sub) =>
          sub.submissionNumber.toLowerCase().includes(q) ||
          sub.title.toLowerCase().includes(q) ||
          sub.applicantName.toLowerCase().includes(q) ||
          sub.unitName.toLowerCase().includes(q) ||
          sub.type.toLowerCase().includes(q) ||
          sub.status.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [submissions, q]);

  const matchingRoutes = useMemo(() => {
    if (!q) return QUICK_ROUTES.slice(0, 4);
    return QUICK_ROUTES.filter(
      (r) => r.label.toLowerCase().includes(q) || r.keywords.includes(q),
    );
  }, [q]);

  const goTo = (path: string) => {
    setOpen(false);
    setQuery('');
    navigate(path);
  };

  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title="Pencarian Cepat JENJARA"
      description="Temukan pengajuan berdasarkan nomor, judul, pemohon, unit, atau lompat ke halaman lain."
      size="lg"
    >
      <div className="space-y-5">
        <div className="relative">
          <Search
            className="w-4 h-4 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="global-search-input"
            name="globalSearch"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ketik nomor PJ-2026-012, nama pemohon, atau nama halaman..."
            className="glass-input w-full h-11 pl-10 pr-4 rounded-xl text-sm text-ink placeholder:text-ink-subtle"
            aria-label="Kata kunci pencarian global"
          />
        </div>

        {/* Submissions Results */}
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle mb-2">
            Pengajuan ({matchingSubmissions.length})
          </div>
          {matchingSubmissions.length === 0 ? (
            <div className="rounded-xl bg-surface-soft border border-border-soft p-4 text-xs text-ink-muted text-center">
              Tidak ada pengajuan yang cocok dengan "{query}".
            </div>
          ) : (
            <div className="space-y-1.5">
              {matchingSubmissions.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => goTo(`/pengajuan/${sub.id}`)}
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-xl glass-subtle hover:border-primary text-left transition-all cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-primary-deep">{sub.submissionNumber}</span>
                      <span className="text-sm font-semibold text-ink truncate">
                        {sub.title}
                      </span>
                    </div>
                    <div className="text-xs text-ink-muted mt-0.5">
                      {sub.applicantName} • {sub.unitName} • {formatRupiah(sub.amount)}
                    </div>
                  </div>
                  <StatusBadge status={sub.status} size="xs" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Quick Navigation */}
        {matchingRoutes.length > 0 && (
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle mb-2">
              Navigasi Halaman
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {matchingRoutes.map((r) => {
                const Icon = r.icon;
                return (
                  <button
                    key={r.to}
                    type="button"
                    onClick={() => goTo(r.to)}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl glass-subtle hover:border-primary text-left transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 text-xs font-semibold text-ink">
                      <Icon className="w-4 h-4 text-primary-strong" />
                      {r.label}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-ink-subtle" />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
