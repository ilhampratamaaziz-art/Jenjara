import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Compass,
  FilePlus2,
  Inbox,
  RotateCcw,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  UserCircle2,
  Users,
  XCircle,
} from 'lucide-react';
import { clearDemoGuideSeenFlag } from '../core/demoGuideStorage';
import { DEMO_PERSONAS } from '../core/seedData';
import type { SubmissionStatus } from '../core/types';
import { PageTransition } from '../motion';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { Button, LinkButton } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';
import { StatusBadge } from '../components/ui/StatusBadge';

type HelpTab = 'scenarios' | 'personas' | 'guides';

interface DemoScenario {
  step: number;
  title: string;
  startPersona: string;
  nextPersona?: string;
  pageLabel: string;
  to: string;
  action: string;
  expected: string;
}

const DEMO_SCENARIOS: DemoScenario[] = [
  {
    step: 1,
    title: 'Membuat pengajuan baru sebagai Pemohon',
    startPersona: 'Pemohon (Ilham Pratama)',
    pageLabel: 'Buat Pengajuan',
    to: '/pengajuan-saya/baru',
    action:
      'Isi judul, jenis, unit, nominal (misal Rp3.000.000), dan deskripsi. Perhatikan pratinjau jalur otomatis di sisi kanan lalu kirim pengajuan.',
    expected:
      'Pengajuan tersimpan dengan nomor otomatis, status Menunggu, dan jalur persetujuan terkunci sesuai nominal.',
  },
  {
    step: 2,
    title: 'Menyimpan Draft, mengedit Draft, lalu mengirim',
    startPersona: 'Pemohon (Ilham Pratama)',
    pageLabel: 'Buat Pengajuan',
    to: '/pengajuan-saya/baru',
    action:
      'Isi formulir lalu pilih Simpan Draf. Buka kembali dari Pengajuan Saya, klik Edit Draf untuk mengubah nominal/deskripsi, simpan perubahan, lalu klik Kirim ke Jalur Persetujuan.',
    expected:
      'Nomor dokumen tetap sama saat diedit, jalur persetujuan belum aktif selama berstatus Draf, dan baru terkunci ketika dikirim.',
  },
  {
    step: 3,
    title: 'Melihat proses persetujuan berjenjang',
    startPersona: 'Pemohon atau Auditor',
    pageLabel: 'Simulator Jalur & Detail Pengajuan',
    to: '/simulator-jalur',
    action:
      'Coba geser nominal pada Simulator Jalur (di bawah Rp1 juta, Rp1–<5 juta, dan ≥ Rp5 juta) lalu bandingkan dengan pengajuan aktif seperti PJ-2026-012.',
    expected:
      'Nominal kecil melewati 1 tahap (Kepala Unit), menengah 2 tahap (+ Manajer), dan strategis 3 tahap (+ Direktur).',
  },
  {
    step: 4,
    title: 'Melakukan approval dan rejection',
    startPersona: 'Kepala Unit (Dr. Andi Saputra)',
    nextPersona: 'Manajer (Nadia Kusuma, M.M.)',
    pageLabel: 'Approval Inbox',
    to: '/approval-inbox',
    action:
      'Buka pengajuan pada tab Giliran Saya lalu setujui tahap pertama. Coba juga menolak pengajuan lain dengan alasan minimal 5 karakter.',
    expected:
      'Persetujuan memindahkan dokumen ke tahap berikutnya (Dalam Proses) atau Disetujui; penolakan langsung menghentikan alur dan menyimpan alasan resmi.',
  },
  {
    step: 5,
    title: 'Menggunakan Delegasi Kewenangan',
    startPersona: 'Kepala Unit (Dr. Andi Saputra)',
    nextPersona: 'Manajer (Nadia Kusuma, M.M.)',
    pageLabel: 'Delegasi Kewenangan',
    to: '/delegasi',
    action:
      'Pastikan terdapat delegasi aktif dari Kepala Unit ke Manajer untuk unit Teknologi Informasi (atau buat delegasi baru). Beralih ke Manajer lalu buka Approval Inbox.',
    expected:
      'Pengajuan unit terkait muncul dengan penanda Via Delegasi dan keputusan mencatat identitas penerima maupun pemberi delegasi.',
  },
  {
    step: 6,
    title: 'Menguji Maker-Checker perubahan aturan',
    startPersona: 'Manajer (Nadia Kusuma, M.M.)',
    nextPersona: 'Direktur (Ir. Hendra Wijaya)',
    pageLabel: 'Tata Kelola Aturan',
    to: '/governance',
    action:
      'Sebagai Manajer (Maker), ajukan usulan batas nominal baru pada jalur 2 tingkat. Periksa bahwa tombol setujui sendiri tidak tersedia, lalu beralih ke Direktur (Checker).',
    expected:
      'Pengusul tidak dapat menyetujui usulannya sendiri; hanya penyetuju lain yang dapat menyetujui atau menolak (wajib alasan).',
  },
  {
    step: 7,
    title: 'Melihat perubahan aturan yang disetujui',
    startPersona: 'Direktur (Ir. Hendra Wijaya)',
    nextPersona: 'Pemohon (Ilham Pratama)',
    pageLabel: 'Tata Kelola Aturan',
    to: '/governance',
    action:
      'Setujui usulan aturan pada daftar Tata Kelola Aturan, lalu beralih ke Pemohon dan buat pengajuan baru dengan nominal pada rentang baru tersebut.',
    expected:
      'Panel Aturan Aktif langsung menampilkan versi dan rentang baru. Pengajuan baru mengikuti aturan baru, sedangkan pengajuan lama tetap memakai jalur lamanya.',
  },
  {
    step: 8,
    title: 'Memeriksa Audit Trail',
    startPersona: 'Auditor (Dewi Kartika)',
    pageLabel: 'Audit Trail',
    to: '/audit-trail',
    action:
      'Buka menu Audit Trail dan gunakan pencarian atau filter aksi untuk meninjau riwayat pengajuan, persetujuan, penolakan, delegasi, dan perubahan aturan.',
    expected:
      'Seluruh keputusan tampil berurutan lengkap dengan waktu, aktor, peran (termasuk delegasi), perubahan status, dan catatan.',
  },
];

interface PersonaGuideItem {
  id: string;
  roleTitle: string;
  personaName: string;
  badge: string;
  summary: string;
  pages: string[];
  actions: string[];
  limits: string[];
}

const PERSONA_GUIDES: PersonaGuideItem[] = [
  {
    id: 'usr-app-01',
    roleTitle: 'Pemohon',
    personaName: 'Ilham Pratama',
    badge: 'Pengaju',
    summary: 'Membuat dan memantau pengajuan kebutuhan unit serta mengelola draf sebelum dikirim.',
    pages: ['Dashboard', 'Pengajuan Saya', 'Buat / Edit Pengajuan', 'Riwayat Persetujuan', 'Simulator Jalur', 'Audit Trail'],
    actions: [
      'Membuat pengajuan baru dan menyimpan sebagai Draf',
      'Mengedit Draf milik sendiri dan mengirim ke jalur persetujuan',
      'Membatalkan pengajuan Draf atau Menunggu milik sendiri',
      'Memantau status persetujuan dan menggunakan Simulator Jalur',
    ],
    limits: [
      'Tidak dapat menyetujui atau menolak pengajuan',
      'Tidak dapat membuat atau mencabut delegasi kewenangan',
      'Tidak dapat mengusulkan atau menyetujui perubahan aturan (Maker/Checker)',
    ],
  },
  {
    id: 'usr-ku-01',
    roleTitle: 'Kepala Unit',
    personaName: 'Dr. Andi Saputra',
    badge: 'Approver 1 · Maker/Checker',
    summary: 'Penyetuju tahap pertama untuk memverifikasi kelayakan pengajuan tingkat unit.',
    pages: ['Dashboard', 'Approval Inbox', 'Pengajuan Saya', 'Riwayat Persetujuan', 'Delegasi Kewenangan', 'Tata Kelola Aturan', 'Audit Trail'],
    actions: [
      'Menyetujui atau menolak pengajuan pada giliran tahap 1 (Kepala Unit)',
      'Mendelegasikan kewenangan tahap 1 ke approver lain sesuai cakupan unit',
      'Mengusulkan perubahan aturan (Maker) atau memutuskan usulan approver lain (Checker)',
      'Membuat pengajuan dalam simulasi demo bila diperlukan',
    ],
    limits: [
      'Tidak dapat memproses tahap 2 (Manajer) atau tahap 3 (Direktur) tanpa delegasi aktif',
      'Tidak dapat menyetujui usulan perubahan aturan yang dibuatnya sendiri',
      'Tidak dapat mendelegasikan jenjang kewenangan yang lebih tinggi dari miliknya',
    ],
  },
  {
    id: 'usr-mgr-01',
    roleTitle: 'Manajer',
    personaName: 'Nadia Kusuma, M.M.',
    badge: 'Approver 2 · Maker/Checker',
    summary: 'Penyetuju tahap kedua untuk pengajuan bernilai menengah dan strategis.',
    pages: ['Dashboard', 'Approval Inbox', 'Pengajuan Saya', 'Riwayat Persetujuan', 'Delegasi Kewenangan', 'Tata Kelola Aturan', 'Audit Trail'],
    actions: [
      'Menyetujui atau menolak pengajuan pada giliran tahap 2 (Manajer)',
      'Menerima delegasi aktif (mis. tahap 1 Kepala Unit) pada unit yang ditetapkan',
      'Mendelegasikan kewenangan tahap 2 sesuai batas waktu maksimal 90 hari',
      'Bertindak sebagai Maker atau Checker perubahan aturan (terpisah dari pengusul)',
    ],
    limits: [
      'Tidak dapat melewati urutan persetujuan sebelum tahap 1 selesai',
      'Tidak dapat menyetujui usulan aturan milik sendiri',
      'Tidak dapat menyetujui pengajuan milik sendiri meskipun memiliki delegasi',
    ],
  },
  {
    id: 'usr-dir-01',
    roleTitle: 'Direktur',
    personaName: 'Ir. Hendra Wijaya',
    badge: 'Approver 3 · Maker/Checker',
    summary: 'Penyetuju akhir untuk pengajuan strategis atau bernilai tinggi.',
    pages: ['Dashboard', 'Approval Inbox', 'Pengajuan Saya', 'Riwayat Persetujuan', 'Delegasi Kewenangan', 'Tata Kelola Aturan', 'Audit Trail'],
    actions: [
      'Memberikan keputusan akhir (tahap 3) pada pengajuan bernilai tinggi',
      'Mencabut delegasi aktif maupun terjadwal demi pengendalian tata kelola',
      'Bertindak sebagai Maker atau Checker perubahan aturan (bukan usulan sendiri)',
      'Melihat seluruh riwayat persetujuan dan audit trail',
    ],
    limits: [
      'Tidak dapat menyetujui tahap 3 sebelum tahap 1 dan tahap 2 disetujui',
      'Tidak dapat menyetujui usulan perubahan aturan yang dibuatnya sendiri',
      'Penolakan tetap wajib disertai alasan minimal 5 karakter',
    ],
  },
  {
    id: 'usr-jury-01',
    roleTitle: 'Auditor / Peninjau',
    personaName: 'Dewi Kartika',
    badge: 'Read-Only',
    summary: 'Peran peninjauan khusus demo untuk memeriksa alur kerja, tata kelola, dan jejak audit tanpa mengubah data.',
    pages: ['Dashboard', 'Approval Inbox (baca saja)', 'Riwayat Persetujuan', 'Delegasi Kewenangan (baca saja)', 'Tata Kelola Aturan (baca saja)', 'Audit Trail', 'Simulator Jalur'],
    actions: [
      'Meninjau seluruh pengajuan, status persetujuan, delegasi, dan aturan aktif',
      'Menelusuri catatan lengkap pada Audit Trail',
      'Menguji ambang nominal menggunakan Simulator Jalur tanpa mengubah data',
    ],
    limits: [
      'Tidak dapat membuat, mengedit, membatalkan, menyetujui, atau menolak pengajuan',
      'Tidak dapat membuat atau mencabut delegasi kewenangan',
      'Tidak dapat mengusulkan atau memutuskan perubahan aturan (Maker/Checker)',
    ],
  },
];

const GUIDE_ITEMS = [
  {
    id: 'create',
    title: 'Cara Membuat & Mengedit Pengajuan',
    summary: 'Langkah membuat dokumen baru, menyimpan draf, mengedit, dan mengirim ke jalur otomatis.',
    steps: [
      'Buka menu Pengajuan Saya atau klik tombol Buat Pengajuan pada Dashboard.',
      'Isi Judul, Jenis Pengajuan, Unit/Divisi, Nominal (Rp), Deskripsi kebutuhan, dan lampiran opsional.',
      'Perhatikan panel Jalur Persetujuan (Otomatis) di sisi kanan yang langsung menyesuaikan jenjang berdasarkan nominal dan aturan aktif.',
      'Pilih Simpan Draf bila masih ingin direvisi (bisa diedit ulang melalui tombol Edit Draf), atau Kirim Pengajuan untuk mengunci jalur.',
    ],
  },
  {
    id: 'approve',
    title: 'Cara Menyetujui Pengajuan',
    summary: 'Alur verifikasi dan persetujuan berjenjang oleh Penyetuju (termasuk delegasi aktif).',
    steps: [
      'Pastikan persona aktif di kanan atas adalah Penyetuju sesuai jenjang (Kepala Unit, Manajer, atau Direktur).',
      'Buka Approval Inbox dan periksa tab Giliran Saya (termasuk dokumen berlabel Via Delegasi jika ada).',
      'Klik Tinjau untuk memeriksa rincian dokumen, lampiran, dan riwayat tahap sebelumnya.',
      'Tambahkan catatan persetujuan (opsional), lalu klik Setujui Tahap Ini.',
    ],
  },
  {
    id: 'reject',
    title: 'Cara Menolak Pengajuan',
    summary: 'Aturan wajib alasan dan penghentian alur saat pengajuan ditolak.',
    steps: [
      'Pada halaman Detail Approval, pastikan pengajuan memang sedang menjadi giliran Anda.',
      'Tuliskan alasan penolakan yang jelas (minimal 5 karakter).',
      'Klik Tolak Pengajuan. Alur otomatis dihentikan dan alasan dicatat permanen pada Audit Trail.',
    ],
  },
  {
    id: 'routing',
    title: 'Cara Kerja Routing Otomatis & Pembaruan Aturan',
    summary: 'Bagaimana JENJARA menentukan urutan penyetuju secara konsisten.',
    steps: [
      'JENJARA memakai satu mesin aturan terpusat untuk Dashboard, Formulir Pengajuan, dan Simulator Jalur.',
      'Secara awal: < Rp1.000.000 (1 tingkat), Rp1.000.000 – < Rp5.000.000 (2 tingkat), dan ≥ Rp5.000.000 (3 tingkat).',
      'Bila perubahan aturan disetujui melalui Maker-Checker, pengajuan baru langsung mengikuti aturan terbaru.',
      'Pengajuan lama tetap menyimpan salinan jalur saat dokumen dikirim agar riwayat keputusan tidak berubah.',
    ],
  },
];

const STATUS_EXPLANATIONS: Array<{ status: SubmissionStatus; meaning: string }> = [
  { status: 'Draft', meaning: 'Tersimpan sementara, masih dapat diedit, dan belum masuk antrean penyetuju.' },
  { status: 'Pending', meaning: 'Baru dikirim dan menunggu tinjauan penyetuju tahap pertama.' },
  { status: 'In Review', meaning: 'Sebagian tahap telah disetujui dan sedang diproses pada jenjang berikutnya.' },
  { status: 'Approved', meaning: 'Seluruh jenjang persetujuan telah menyetujui dokumen secara lengkap.' },
  { status: 'Rejected', meaning: 'Ditolak disertai alasan resmi; alur berhenti dan tercatat pada audit trail.' },
  { status: 'Cancelled', meaning: 'Dibatalkan oleh pemohon sebelum proses persetujuan selesai.' },
];

const DELEGATION_STATUSES = [
  { label: 'Aktif', tone: 'bg-success-soft/45 border-success/45 text-success-deep', desc: 'Sedang berlaku hari ini; penerima dapat memproses tahap sesuai cakupan unit dan jenjang.' },
  { label: 'Terjadwal', tone: 'bg-powder border-primary/40 text-primary-deep', desc: 'Sudah dibuat, namun tanggal mulainya belum tiba sehingga belum memberi hak persetujuan.' },
  { label: 'Kedaluwarsa', tone: 'bg-surface-soft border-border-soft text-ink-muted', desc: 'Masa berlaku delegasi sudah berakhir dan kewenangan otomatis kembali ke pemberi.' },
  { label: 'Dicabut', tone: 'bg-[#2A1717] border-[#5C2B2A] text-danger-deep', desc: 'Dihentikan lebih awal oleh pemberi delegasi atau Direktur beserta alasan pencabutan.' },
];

const GOVERNANCE_STATUSES = [
  { label: 'Menunggu Checker', tone: 'bg-[#2B2316] border-[#5E4B2C] text-warning-deep', desc: 'Usulan sudah diajukan oleh Maker dan menunggu tinjauan approver lain.' },
  { label: 'Disetujui', tone: 'bg-success-soft/45 border-success/45 text-success-deep', desc: 'Disetujui Checker dan langsung diterapkan pada aturan jalur aktif untuk pengajuan baru.' },
  { label: 'Ditolak', tone: 'bg-[#2A1717] border-[#5C2B2A] text-danger-deep', desc: 'Ditolak Checker disertai alasan; aturan aktif tetap tidak berubah.' },
];

export function HelpPage() {
  const navigate = useNavigate();
  const activePersonaId = useWorkspaceStore((s) => s.activePersonaId);
  const setActivePersona = useWorkspaceStore((s) => s.setActivePersona);
  const setSettingsModalOpen = useWorkspaceStore((s) => s.setSettingsModalOpen);

  const [activeTab, setActiveTab] = useState<HelpTab>('scenarios');
  const [openId, setOpenId] = useState<string>('create');

  const handleReopenIntro = () => {
    clearDemoGuideSeenFlag();
    navigate('/');
  };

  return (
    <PageTransition className="space-y-5">
      {/* 1. Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-medium text-ink leading-tight">
            Bantuan &amp; Panduan Demo
          </h1>
          <p className="text-sm text-ink-muted mt-1 leading-relaxed">
            Skenario terpandu, penjelasan persona, dan status alur kerja — bebas dijelajahi sesuai urutan pilihan Anda.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Compass className="w-4 h-4" />}
            onClick={handleReopenIntro}
          >
            Tampilkan Pengenalan
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RotateCcw className="w-4 h-4" />}
            onClick={() => setSettingsModalOpen(true)}
          >
            Reset Simulasi
          </Button>
        </div>
      </div>

      {/* 2. Quick Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {[
          {
            title: 'Coba Buat Pengajuan',
            desc: 'Buat dokumen baru atau draf dan lihat jalur persetujuan otomatis.',
            to: '/pengajuan-saya/baru',
            icon: FilePlus2,
            tint: 'bg-powder text-primary-deep',
          },
          {
            title: 'Uji Approval Inbox',
            desc: 'Ganti peran ke Kepala Unit, Manajer, atau Direktur lalu proses antrean.',
            to: '/approval-inbox',
            icon: Inbox,
            tint: 'bg-surface-soft border border-border-soft text-success-deep',
          },
          {
            title: 'Simulasi Nominal',
            desc: 'Uji batas ambang persetujuan secara aman tanpa mengubah data.',
            to: '/simulator-jalur',
            icon: SlidersHorizontal,
            tint: 'bg-surface-soft border border-border-soft text-ink-muted',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.title} to={card.to} className="block h-full">
              <GlassCard
                variant="elevated"
                padding="md"
                className="h-full hover:-translate-y-0.5 transition-transform duration-200 flex items-start gap-3"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.tint}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-sm sm:text-base font-medium text-ink">{card.title}</h2>
                  <p className="text-xs text-ink-muted leading-relaxed mt-0.5">{card.desc}</p>
                </div>
              </GlassCard>
            </Link>
          );
        })}
      </div>

      {/* 3. Section Tabs */}
      <div
        role="tablist"
        aria-label="Kategori panduan"
        className="flex flex-wrap items-center gap-2 border-b border-border-soft pb-3"
      >
        {[
          { id: 'scenarios' as const, label: 'Skenario Demo (8)', icon: ClipboardList },
          { id: 'personas' as const, label: 'Panduan Persona', icon: Users },
          { id: 'guides' as const, label: 'Panduan & Status', icon: BookOpen },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#2B2316] border border-[#C5A46D]/60 text-[#D6BD8A]'
                  : 'bg-surface-soft border border-border-soft text-ink-muted hover:text-ink hover:bg-surface-hover'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 4. Tab Panels */}
      {activeTab === 'scenarios' && (
        <div role="tabpanel" aria-label="Skenario Demo" className="space-y-4">
          <div className="rounded-xl bg-surface-soft border border-border-soft px-4 py-3 text-xs text-ink-muted leading-relaxed">
            Pilih skenario mana pun tanpa harus berurutan. Setiap perubahan tersimpan di peramban
            ini selama sesi berlangsung; Anda dapat mengulangnya kapan saja melalui{' '}
            <button
              type="button"
              onClick={() => setSettingsModalOpen(true)}
              className="text-[#D6BD8A] font-semibold hover:underline cursor-pointer"
            >
              Pengaturan → Reset Data Simulasi
            </button>
            .
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {DEMO_SCENARIOS.map((sc) => (
              <GlassCard key={sc.step} variant="elevated" padding="md" className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-[#2B2316] border border-[#C5A46D]/55 text-[#D6BD8A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {sc.step}
                    </span>
                    <h2 className="font-display text-sm sm:text-[15px] font-semibold text-ink leading-snug">
                      {sc.title}
                    </h2>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="px-2 py-0.5 rounded-md bg-surface-soft border border-border-soft text-ink">
                    {sc.startPersona}
                  </span>
                  {sc.nextPersona && (
                    <>
                      <ArrowRight className="w-3 h-3 text-ink-subtle shrink-0" aria-hidden="true" />
                      <span className="px-2 py-0.5 rounded-md bg-[#2B2316] border border-[#5E4B2C]/70 text-[#D6BD8A]">
                        {sc.nextPersona}
                      </span>
                    </>
                  )}
                </div>

                <div className="space-y-1.5 text-xs leading-relaxed flex-1">
                  <p className="text-ink-muted">
                    <strong className="text-ink">Tindakan:</strong> {sc.action}
                  </p>
                  <p className="text-ink-muted">
                    <strong className="text-success-deep">Hasil:</strong> {sc.expected}
                  </p>
                </div>

                <div className="pt-2 border-t border-border-soft flex items-center justify-between gap-2">
                  <span className="text-[11px] text-ink-subtle truncate">Halaman: {sc.pageLabel}</span>
                  <Link
                    to={sc.to}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#D6BD8A] hover:underline shrink-0"
                  >
                    <span>Buka</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </GlassCard>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'personas' && (
        <div role="tabpanel" aria-label="Panduan Persona" className="space-y-4">
          {/* Maker-Checker clarification callout */}
          <GlassCard
            variant="elevated"
            padding="md"
            className="border-[#C5A46D]/40 bg-[#1D1914]/90 flex items-start gap-3"
          >
            <div className="w-9 h-9 rounded-xl bg-[#2B2316] border border-[#C5A46D]/45 text-[#D6BD8A] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4.5 h-4.5" />
            </div>
            <div className="text-xs leading-relaxed space-y-1">
              <div className="font-display text-sm font-semibold text-ink">
                Tentang Maker &amp; Checker
              </div>
              <p className="text-ink-muted">
                <strong className="text-ink">Maker</strong> dan{' '}
                <strong className="text-ink">Checker</strong> bukan peran akun baru yang terpisah.
                Keduanya adalah kewenangan tata kelola yang dimiliki setiap Penyetuju (
                <strong className="text-[#D6BD8A]">Kepala Unit, Manajer, dan Direktur</strong>):
                pengusul perubahan aturan bertindak sebagai Maker, sedangkan penyetuju lain yang
                berbeda orang bertindak sebagai Checker. Pemohon dan Auditor tidak memiliki
                kewenangan Maker maupun Checker.
              </p>
            </div>
          </GlassCard>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {PERSONA_GUIDES.map((guide) => {
              const personaObj = DEMO_PERSONAS.find((p) => p.id === guide.id);
              const isActive = activePersonaId === guide.id;
              const Icon =
                personaObj?.role === 'approver'
                  ? UserCheck
                  : personaObj?.role === 'jury'
                    ? Shield
                    : UserCircle2;
              return (
                <GlassCard
                  key={guide.id}
                  variant="elevated"
                  padding="md"
                  className={`flex flex-col gap-3.5 ${isActive ? 'border-[#C5A46D]/60' : ''}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-surface-soft border border-border-soft text-[#D6BD8A] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display text-base font-semibold text-ink truncate">
                          {guide.roleTitle}
                        </div>
                        <div className="text-xs text-ink-muted truncate">{guide.personaName}</div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-[#2B2316] border border-[#5E4B2C]/70 text-[10px] font-semibold text-[#D6BD8A] shrink-0">
                      {guide.badge}
                    </span>
                  </div>

                  <p className="text-xs text-ink-muted leading-relaxed">{guide.summary}</p>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                      Halaman yang Dapat Diakses
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {guide.pages.map((pg) => (
                        <span
                          key={pg}
                          className="px-2 py-0.5 rounded-md bg-surface-soft border border-border-soft text-[11px] text-ink"
                        >
                          {pg}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border-soft text-xs">
                    <div className="space-y-1.5">
                      <div className="font-semibold text-success-deep">Aksi Utama</div>
                      <ul className="space-y-1 text-ink-muted leading-relaxed">
                        {guide.actions.map((act) => (
                          <li key={act} className="flex items-start gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0 mt-0.5" />
                            <span>{act}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-1.5">
                      <div className="font-semibold text-danger-deep">Batasan Akses</div>
                      <ul className="space-y-1 text-ink-muted leading-relaxed">
                        {guide.limits.map((lim) => (
                          <li key={lim} className="flex items-start gap-1.5">
                            <XCircle className="w-3.5 h-3.5 text-danger shrink-0 mt-0.5" />
                            <span>{lim}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-border-soft flex justify-end">
                    {isActive ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2B2316] border border-[#C5A46D]/55 text-xs font-semibold text-[#D6BD8A]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Persona Aktif
                      </span>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setActivePersona(guide.id)}
                      >
                        Gunakan Persona Ini
                      </Button>
                    )}
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'guides' && (
        <div role="tabpanel" aria-label="Panduan dan Status" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-display text-lg font-medium text-ink">Panduan langkah demi langkah</h2>
            {GUIDE_ITEMS.map((item) => {
              const expanded = openId === item.id;
              return (
                <GlassCard key={item.id} variant="elevated" padding="none" className="overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setOpenId(expanded ? '' : item.id)}
                    className="w-full flex items-center justify-between gap-4 p-4 sm:p-5 text-left hover:bg-surface-soft transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="font-display text-sm sm:text-base font-bold text-ink">
                        {item.title}
                      </div>
                      <div className="text-xs text-ink-muted mt-0.5">{item.summary}</div>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 text-ink-muted shrink-0 transition-transform duration-200 ${
                        expanded ? 'rotate-180 text-primary-deep' : ''
                      }`}
                    />
                  </button>
                  {expanded && (
                    <div className="px-4 sm:px-5 pb-5 pt-1 border-t border-border-soft">
                      <ol className="space-y-2.5 pt-3">
                        {item.steps.map((st, idx) => (
                          <li key={`${item.id}-step-${idx + 1}`} className="flex items-start gap-3 text-xs sm:text-sm text-ink">
                            <span className="w-5 h-5 rounded-full bg-powder text-primary-deep text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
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

            <div className="pt-1 flex justify-end">
              <LinkButton to="/dokumentasi" variant="secondary" size="sm">
                Buka Ringkasan Aturan &amp; Arsitektur
              </LinkButton>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <GlassCard variant="elevated" padding="md" className="space-y-3">
              <h2 className="font-display text-base font-medium text-ink">Status Pengajuan</h2>
              {STATUS_EXPLANATIONS.map((item) => (
                <div
                  key={item.status}
                  className="rounded-xl bg-surface-soft border border-border-soft p-3 space-y-1"
                >
                  <StatusBadge status={item.status} size="xs" />
                  <p className="text-xs text-ink-muted leading-relaxed">{item.meaning}</p>
                </div>
              ))}
            </GlassCard>

            <GlassCard variant="elevated" padding="md" className="space-y-2.5">
              <h2 className="font-display text-base font-medium text-ink">Status Delegasi</h2>
              {DELEGATION_STATUSES.map((item) => (
                <div key={item.label} className="rounded-xl bg-surface-soft border border-border-soft p-3 space-y-1">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${item.tone}`}>
                    {item.label}
                  </span>
                  <p className="text-xs text-ink-muted leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </GlassCard>

            <GlassCard variant="elevated" padding="md" className="space-y-2.5">
              <h2 className="font-display text-base font-medium text-ink">Status Usulan Aturan</h2>
              {GOVERNANCE_STATUSES.map((item) => (
                <div key={item.label} className="rounded-xl bg-surface-soft border border-border-soft p-3 space-y-1">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${item.tone}`}>
                    {item.label}
                  </span>
                  <p className="text-xs text-ink-muted leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </GlassCard>
          </div>
        </div>
      )}
    </PageTransition>
  );
}
