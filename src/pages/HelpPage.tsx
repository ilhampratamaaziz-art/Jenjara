import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronDown,
  FilePlus2,
  HelpCircle,
  Inbox,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import type { SubmissionStatus } from '../core/types';
import { PageTransition, StaggerContainer, StaggerItem } from '../motion';
import { LinkButton } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';
import { StatusBadge } from '../components/ui/StatusBadge';

const GUIDE_ITEMS = [
  {
    id: 'create',
    title: 'Cara Membuat Pengajuan Baru',
    summary: 'Langkah membuat dokumen pengajuan dan melihat jalur otomatis.',
    steps: [
      'Buka menu Pengajuan Saya atau klik tombol Buat Pengajuan pada Dashboard.',
      'Isi Judul, Jenis Pengajuan, Unit/Divisi, Nominal (Rp), Deskripsi kebutuhan, dan lampiran opsional.',
      'Perhatikan panel Jalur Persetujuan (Otomatis) di sisi kanan yang langsung menyesuaikan jenjang berdasarkan nominal.',
      'Klik Lanjut ke Konfirmasi untuk meninjau ulang, lalu klik Kirim Pengajuan (atau Simpan Draf jika belum siap).',
    ],
  },
  {
    id: 'approve',
    title: 'Cara Menyetujui Pengajuan',
    summary: 'Alur verifikasi dan persetujuan berjenjang oleh Penyetuju.',
    steps: [
      'Pastikan peran aktif pada Role Switcher di kanan atas adalah Penyetuju sesuai jenjang (Kepala Unit, Manajer, atau Direktur).',
      'Buka menu Approval Inbox dan lihat tab Giliran Saya.',
      'Klik Tinjau untuk memeriksa rincian dokumen, lampiran, dan riwayat tahap sebelumnya.',
      'Tambahkan catatan persetujuan (opsional), lalu klik Setujui Tahap Ini. Jika masih ada tahap lanjutan, dokumen otomatis berpindah ke penyetuju berikutnya.',
    ],
  },
  {
    id: 'reject',
    title: 'Cara Menolak Pengajuan',
    summary: 'Aturan wajib alasan dan penghentian workflow saat ditolak.',
    steps: [
      'Pada Approval Inbox atau Detail Approval, pastikan pengajuan memang sedang menjadi giliran jenjang Anda.',
      'Tuliskan alasan penolakan yang jelas dan konstruktif (minimal 5 karakter).',
      'Klik Tolak Pengajuan. Sistem akan segera menghentikan workflow, menandai tahap berikutnya sebagai dihentikan, dan mencatat alasan pada Audit Timeline.',
    ],
  },
  {
    id: 'routing',
    title: 'Cara Kerja Routing Otomatis',
    summary: 'Bagaimana JENJARA menentukan urutan penyetuju secara konsisten.',
    steps: [
      'JENJARA menggunakan satu Routing Engine terpusat untuk Dashboard, Formulir Pengajuan, dan Simulator Jalur.',
      'Nominal < Rp1.000.000: 1 tingkat (Kepala Unit).',
      'Nominal Rp1.000.000 hingga < Rp5.000.000: 2 tingkat (Kepala Unit → Manajer).',
      'Nominal ≥ Rp5.000.000: 3 tingkat (Kepala Unit → Manajer → Direktur).',
      'Saat pengajuan dikirim, jalur disimpan sebagai snapshot permanen agar histori dokumen lama tidak berubah meski kebijakan diperbarui.',
    ],
  },
];

const STATUS_EXPLANATIONS: Array<{ status: SubmissionStatus; meaning: string }> = [
  { status: 'Draft', meaning: 'Pengajuan tersimpan sementara dan belum dikirim ke penyetuju.' },
  { status: 'Pending', meaning: 'Pengajuan baru dikirim dan menunggu tinjauan penyetuju tahap pertama.' },
  { status: 'In Review', meaning: 'Sebagian tahap telah disetujui dan sedang diproses pada jenjang berikutnya.' },
  { status: 'Approved', meaning: 'Seluruh jenjang persetujuan telah menyetujui dokumen secara lengkap.' },
  { status: 'Rejected', meaning: 'Pengajuan ditolak oleh salah satu penyetuju beserta alasan resmi; workflow berhenti.' },
  { status: 'Cancelled', meaning: 'Pengajuan dibatalkan oleh pemohon sebelum proses persetujuan berlanjut.' },
];

export function HelpPage() {
  const [openId, setOpenId] = useState<string>('create');

  return (
    <PageTransition className="space-y-6">
      {/* 1. Heading */}
      <StaggerItem className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-powder text-[#2166B3] text-xs font-semibold mb-2">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Pusat Bantuan Pengguna</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#25354C] tracking-tight">
            Bantuan & Panduan Cepat
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Pelajari cara membuat pengajuan, memproses persetujuan, memahami status, dan cara kerja
            routing otomatis.
          </p>
        </div>
        <LinkButton to="/dokumentasi" variant="secondary">
          Lihat Dokumentasi Teknis
        </LinkButton>
      </StaggerItem>

      {/* 2. Quick Action Cards */}
      <StaggerContainer className="grid grid-cols-1 md:grid-cols-3 gap-4" staggerDelay={0.07}>
        {[
          {
            title: 'Coba Buat Pengajuan',
            desc: 'Buat dokumen baru dan lihat jalur persetujuan terbentuk seketika.',
            to: '/pengajuan-saya/baru',
            icon: FilePlus2,
            tint: 'bg-powder text-primary-deep',
          },
          {
            title: 'Uji Approval Inbox',
            desc: 'Ganti peran ke Kepala Unit, Manajer, atau Direktur lalu proses antrean.',
            to: '/approval-inbox',
            icon: Inbox,
            tint: 'bg-[#E5F9EE] text-[#1E7C4C]',
          },
          {
            title: 'Simulasi Nominal',
            desc: 'Eksplorasi batas ambang persetujuan secara aman tanpa mengubah data.',
            to: '/simulator-jalur',
            icon: SlidersHorizontal,
            tint: 'bg-lavender text-[#6656CC]',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <StaggerItem key={card.title}>
              <Link to={card.to} className="block h-full">
                <GlassCard
                  variant="elevated"
                  padding="md"
                  className="h-full hover:-translate-y-0.5 transition-transform duration-200 space-y-2.5"
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.tint}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <h2 className="font-display text-base font-bold text-[#25354C]">{card.title}</h2>
                  <p className="text-xs text-ink-muted leading-relaxed">{card.desc}</p>
                </GlassCard>
              </Link>
            </StaggerItem>
          );
        })}
      </StaggerContainer>

      {/* 3. Accordion Guides + Status Legend */}
      <StaggerContainer className="grid grid-cols-1 lg:grid-cols-12 gap-5" staggerDelay={0.08}>
        <StaggerItem className="lg:col-span-7 space-y-3">
          <h2 className="font-display text-lg font-bold text-[#25354C]">Panduan Langkah demi Langkah</h2>
          {GUIDE_ITEMS.map((item) => {
            const expanded = openId === item.id;
            return (
              <GlassCard key={item.id} variant="elevated" padding="none" className="overflow-hidden">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpenId(expanded ? '' : item.id)}
                  className="w-full flex items-center justify-between gap-4 p-5 text-left hover:bg-[#F4F9FF]/70 transition-colors cursor-pointer"
                >
                  <div>
                    <div className="font-display text-sm sm:text-base font-bold text-[#25354C]">
                      {item.title}
                    </div>
                    <div className="text-xs text-ink-muted mt-0.5">{item.summary}</div>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-[#70829A] shrink-0 transition-transform duration-200 ${
                      expanded ? 'rotate-180 text-primary-deep' : ''
                    }`}
                  />
                </button>
                {expanded && (
                  <div className="px-5 pb-5 pt-1 border-t border-[#EBF3FC]">
                    <ol className="space-y-2.5 pt-3">
                      {item.steps.map((st, idx) => (
                        <li key={`${item.id}-step-${idx + 1}`} className="flex items-start gap-3 text-xs sm:text-sm text-ink">
                          <span className="w-5 h-5 rounded-full bg-powder text-[#2166B3] text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <span className="leading-relaxed">{st}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </GlassCard>
            );
          })}
        </StaggerItem>

        {/* Status Explanations */}
        <StaggerItem className="lg:col-span-5 space-y-3">
          <h2 className="font-display text-lg font-bold text-[#25354C]">Penjelasan Status Dokumen</h2>
          <GlassCard variant="elevated" padding="md" className="space-y-3.5">
            {STATUS_EXPLANATIONS.map((item) => (
              <div
                key={item.status}
                className="rounded-xl bg-white/75 border border-[#E5EFFB] p-3.5 space-y-1.5"
              >
                <StatusBadge status={item.status} size="xs" />
                <p className="text-xs text-[#4E6178] leading-relaxed">{item.meaning}</p>
              </div>
            ))}
            <div className="pt-2 border-t border-[#E5EFFB] flex items-center justify-between text-[11px] text-ink-muted">
              <span className="inline-flex items-center gap-1 text-[#1E7C4C] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" /> Urutan ketat
              </span>
              <span className="inline-flex items-center gap-1 text-danger-deep font-semibold">
                <XCircle className="w-3.5 h-3.5" /> Tolak wajib alasan
              </span>
            </div>
          </GlassCard>
        </StaggerItem>
      </StaggerContainer>
    </PageTransition>
  );
}
