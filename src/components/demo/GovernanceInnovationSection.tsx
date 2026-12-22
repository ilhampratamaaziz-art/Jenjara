import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  FileText,
  GraduationCap,
  Inbox,
  Info,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';

const CORE_VALUES = [
  'Governance',
  'Transparency',
  'Accountability',
  'Administrative Efficiency',
] as const;

const COMPARISON_ROWS = [
  {
    dimension: 'Pengajuan',
    conventional: 'Dokumen atau komunikasi terpisah di chat dan surel.',
    jenjara: 'Pengajuan terpusat dengan validasi input, draf, dan pengajuan ulang.',
    module: 'Request Management',
    benefit: 'Mengurangi risiko berkas tercecer dan duplikasi revisi.',
  },
  {
    dimension: 'Koordinasi & Jalur',
    conventional: 'Meneruskan dokumen secara manual kepada pihak terkait.',
    jenjara: 'Rute berjenjang dihitung otomatis dari ambang nominal dan dikunci saat dikirim.',
    module: 'Approval Workflow',
    benefit: 'Memperjelas urutan penanggung jawab pada tiap nominal.',
  },
  {
    dimension: 'Pemeriksaan Kebijakan',
    conventional: 'Batas kewenangan diubah informal tanpa tinjauan pihak kedua.',
    jenjara: 'Pemisahan Maker-Checker, larangan self-approval, dan penomoran versi aturan.',
    module: 'Governance Control Center',
    benefit: 'Menjaga konsistensi kebijakan sebelum berlaku pada pengajuan baru.',
  },
  {
    dimension: 'Pemantauan',
    conventional: 'Konfirmasi status secara berulang kepada setiap penyetuju.',
    jenjara: 'Status, tahap aktif, dan progres persetujuan terlihat langsung.',
    module: 'Approval Workflow',
    benefit: 'Mengurangi tindak lanjut manual yang berulang.',
  },
  {
    dimension: 'Dokumentasi',
    conventional: 'Arsip keputusan dan alasan penolakan tersebar di banyak kanal.',
    jenjara: 'Riwayat pengajuan, keputusan, dan perubahan aturan tercatat kronologis.',
    module: 'Audit Trail',
    benefit: 'Mempermudah penelusuran siapa memutuskan apa dan alasannya.',
  },
  {
    dimension: 'Kewenangan',
    conventional: 'Pelimpahan informal saat penyetuju berhalangan hadir.',
    jenjara: 'Delegasi berbatas waktu dan lingkup unit dengan atribusi pemberi serta pelaksana.',
    module: 'Authority Delegation',
    benefit: 'Menjaga kelancaran proses tanpa mengaburkan akuntabilitas.',
  },
] as const;

const TRACEABLE_LIFECYCLE = [
  {
    stage: 'Pengajuan',
    control: 'Validasi data & snapshot rute terkunci',
  },
  {
    stage: 'Pemeriksaan',
    control: 'Cek giliran jenjang & blok self-approval',
  },
  {
    stage: 'Persetujuan',
    control: 'Berurutan per tingkat atau delegasi aktif',
  },
  {
    stage: 'Keputusan',
    control: 'Status akhir & alasan penolakan tercatat',
  },
  {
    stage: 'Audit Trail',
    control: 'Jejak kronologis aktor, waktu & perubahan',
  },
] as const;

const ECOSYSTEM_MODULES = [
  {
    step: '01',
    title: 'Request Management',
    summary: 'Pembuatan draf, validasi input, dan pengiriman pengajuan terpusat.',
    to: '/pengajuan-saya',
    Icon: FileText,
  },
  {
    step: '02',
    title: 'Approval Workflow',
    summary: 'Penentuan jalur otomatis sesuai nominal dan eksekusi keputusan berurutan.',
    to: '/approval-inbox',
    Icon: Inbox,
  },
  {
    step: '03',
    title: 'Authority Delegation',
    summary: 'Pelimpahan wewenang sementara dengan atribusi pemberi dan pelaksana.',
    to: '/delegasi',
    Icon: UserCheck,
  },
  {
    step: '04',
    title: 'Governance Control Center',
    summary: 'Pembaruan aturan persetujuan melalui pemisahan peran Maker dan Checker.',
    to: '/tata-kelola/aturan',
    Icon: ShieldCheck,
  },
  {
    step: '05',
    title: 'Audit Trail & Transparency',
    summary: 'Pencatatan keputusan, revisi aturan, dan riwayat aktivitas untuk penelusuran.',
    to: '/audit-trail',
    Icon: ClipboardList,
  },
] as const;

const EXPECTED_BENEFITS = [
  'Mengurangi kebutuhan konfirmasi status secara berulang.',
  'Meminimalkan risiko pengajuan tercecer dalam komunikasi terpisah.',
  'Memperjelas tanggung jawab setiap pihak pada tiap jenjang.',
  'Mempermudah penelusuran keputusan dan alasan penolakan.',
  'Mendukung konsistensi proses administrasi organisasi.',
] as const;

const ADOPTION_SEGMENTS = [
  {
    title: 'Organisasi Mahasiswa',
    description:
      'Menertibkan proposal kegiatan, pengadaan perlengkapan, dan pelaporan persetujuan lintas divisi serta pengurus inti.',
    relevantModules: 'Request Management, Approval Workflow, Audit Trail',
    adjustmentNote: 'Penyesuaian ambang nominal kegiatan dan jenjang pengurus.',
    Icon: Users,
  },
  {
    title: 'Lembaga Pendidikan',
    description:
      'Menyederhanakan alur persetujuan operasional unit, anggaran kegiatan, dan administrasi berjenjang antar pimpinan.',
    relevantModules: 'Approval Workflow, Authority Delegation, Audit Trail',
    adjustmentNote: 'Pemetaan unit kerja, batas nominal, dan masa pelimpahan.',
    Icon: GraduationCap,
  },
  {
    title: 'Institusi Formal',
    description:
      'Menyediakan struktur kebijakan, delegasi berbatas waktu, dan jejak audit yang dapat disesuaikan terhadap hierarki organisasi.',
    relevantModules: 'Governance Control Center, Delegation, Audit Trail',
    adjustmentNote: 'Aktivasi autentikasi, otorisasi server, dan kebijakan peran.',
    Icon: Building2,
  },
] as const;

/**
 * Editorial Innovation, Benefit & Feasibility showcase for JENJARA Demo Mode.
 * Purely factual and aligned with actual implemented modules — no fabricated metrics.
 */
export function GovernanceInnovationSection() {
  return (
    <section
      aria-labelledby="innovation-positioning-heading"
      data-testid="governance-innovation-section"
      className="pt-2"
    >
      <GlassCard variant="elevated" padding="none" className="overflow-hidden">
        {/* A. Innovation Positioning Header */}
        <div className="px-5 sm:px-7 py-6 sm:py-7 border-b border-border-soft bg-linear-to-br from-[#211C15]/90 via-[#1B1915]/95 to-[#161512]">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-2.5 max-w-3xl">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary-deep">
                Digital Organizational Governance Platform
              </div>
              <h2
                id="innovation-positioning-heading"
                className="font-display text-xl sm:text-2xl font-bold text-ink tracking-[-0.02em] leading-snug scroll-mt-24"
              >
                Beyond Digital Approval: Building Accountable Organizational Governance.
              </h2>
              <p className="text-sm text-ink-muted leading-relaxed">
                From fragmented administrative processes to structured, transparent, and accountable
                organizational decision-making. JENJARA bukan sekadar formulir digital, melainkan
                integrasi alur persetujuan bertingkat dan tata kelola kewenangan dalam satu sistem.
              </p>
            </div>
          </div>

          <ul
            className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-4 text-xs font-medium text-ink-muted"
            aria-label="Fokus nilai utama JENJARA"
          >
            {CORE_VALUES.map((val, idx) => (
              <li key={val} className="inline-flex items-center gap-4">
                <span className="text-primary-deep">{val}</span>
                {idx < CORE_VALUES.length - 1 && (
                  <span aria-hidden="true" className="w-1 h-1 rounded-full bg-border-strong" />
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="p-5 sm:p-7 space-y-7">
          {/* B. Traditional vs JENJARA Comparison */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
              <h3 className="font-display text-base font-semibold text-ink">
                Administrasi Konvensional vs. JENJARA
              </h3>
              <p className="text-xs text-ink-muted">
                Relevan bagi organisasi dengan pengajuan berulang dan struktur kewenangan bertingkat.
              </p>
            </div>

            {/* Mobile stacked cards (360px-767px) for effortless vertical reading */}
            <div
              className="md:hidden space-y-2.5"
              aria-label="Ringkasan perbandingan administrasi konvensional dengan JENJARA"
            >
              {COMPARISON_ROWS.map((row) => (
                <div
                  key={row.dimension}
                  className="rounded-xl bg-surface-soft border border-border-soft p-3.5 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-border-soft/80">
                    <span className="font-semibold text-ink">{row.dimension}</span>
                    <span className="text-[10px] font-semibold text-primary-deep px-2 py-0.5 rounded-md bg-surface border border-border-soft shrink-0">
                      {row.module}
                    </span>
                  </div>
                  <div className="space-y-1.5 leading-relaxed">
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-subtle block">
                        Konvensional
                      </span>
                      <span className="text-ink-muted">{row.conventional}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-primary-deep block">
                        JENJARA
                      </span>
                      <span className="text-ink font-medium">{row.jenjara}</span>
                    </div>
                    <div className="pt-1 border-t border-border-soft/60">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-subtle block">
                        Manfaat Operasional
                      </span>
                      <span className="text-ink-muted">{row.benefit}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Tablet & Desktop 5-column comparison table */}
            <div
              tabIndex={0}
              role="region"
              aria-label="Tabel perbandingan administrasi konvensional dengan JENJARA"
              className="hidden md:block overflow-x-auto rounded-xl border border-border-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <table className="w-full min-w-180 text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-surface-soft border-b border-border-soft text-xs font-semibold text-ink-subtle">
                    <th className="py-3 px-4 w-36">Dimensi</th>
                    <th className="py-3 px-4">Konvensional</th>
                    <th className="py-3 px-4 text-primary-deep">JENJARA</th>
                    <th className="py-3 px-4 w-40">Fitur Pendukung</th>
                    <th className="py-3 px-4">Manfaat Operasional</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-soft">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.dimension} className="hover:bg-surface-hover/50 transition-colors">
                      <td className="py-3 px-4 font-semibold text-ink whitespace-nowrap">
                        {row.dimension}
                      </td>
                      <td className="py-3 px-4 text-ink-muted">{row.conventional}</td>
                      <td className="py-3 px-4 font-medium text-ink">{row.jenjara}</td>
                      <td className="py-3 px-4 text-xs text-primary-deep font-medium">
                        {row.module}
                      </td>
                      <td className="py-3 px-4 text-xs text-ink-muted">{row.benefit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="text-[11px] text-ink-subtle leading-relaxed">
              Catatan cakupan: untuk organisasi kecil dengan alur tunggal yang sederhana, koordinasi
              ringan mungkin sudah memadai. Nilai JENJARA paling terasa ketika jumlah pengajuan,
              jenjang kewenangan, dan kebutuhan penelusuran keputusan meningkat.
            </p>
          </div>

          {/* C. Integrated Governance Ecosystem */}
          <div className="space-y-3 border-t border-border-soft pt-6">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
              <h3 className="font-display text-base font-semibold text-ink">
                Ekosistem Tata Kelola Terintegrasi
              </h3>
              <p className="text-xs text-ink-muted">
                Lima modul yang saling terhubung dan seluruhnya dapat dicoba pada Demo Mode ini.
              </p>
            </div>

            <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {ECOSYSTEM_MODULES.map(({ step, title, summary, to, Icon }, idx) => (
                <li key={title} className="relative flex flex-col">
                  <Link
                    to={to}
                    className="group flex-1 rounded-xl bg-surface-soft border border-border-soft hover:border-primary/50 p-3.5 transition-colors flex flex-col justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono font-semibold text-primary-deep">
                          {step}
                        </span>
                        <Icon
                          className="w-4 h-4 text-ink-muted group-hover:text-primary-deep transition-colors"
                          aria-hidden="true"
                        />
                      </div>
                      <div className="text-xs sm:text-[13px] font-semibold text-ink leading-snug">
                        {title}
                      </div>
                      <p className="text-[11px] text-ink-muted leading-relaxed">{summary}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-deep">
                      Buka modul
                      <ArrowRight
                        className="w-3 h-3 transition-transform duration-150 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                  {idx < ECOSYSTEM_MODULES.length - 1 && (
                    <ArrowRight
                      aria-hidden="true"
                      className="hidden lg:block w-3.5 h-3.5 text-border-strong absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none"
                    />
                  )}
                </li>
              ))}
            </ol>

            {/* Traceable Administrative Workflow */}
            <div className="pt-3 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                <h4 className="text-xs font-semibold text-primary-deep uppercase tracking-wider">
                  Alur Akuntabilitas Keputusan
                </h4>
                <span className="text-[11px] text-ink-muted">
                  Setiap tahap menjaga kejelasan tanggung jawab dan mencegah persetujuan sepihak.
                </span>
              </div>
              <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 rounded-xl bg-surface-soft border border-border-soft p-3">
                {TRACEABLE_LIFECYCLE.map(({ stage, control }, idx) => (
                  <li key={stage} className="relative flex flex-col gap-0.5 px-2 py-1">
                    <span className="text-xs font-semibold text-ink">{stage}</span>
                    <span className="text-[11px] text-ink-muted leading-snug">{control}</span>
                    {idx < TRACEABLE_LIFECYCLE.length - 1 && (
                      <ArrowRight
                        aria-hidden="true"
                        className="hidden lg:block w-3 h-3 text-primary-deep/70 absolute -right-1.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      />
                    )}
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* D. Expected Benefits + E. Feasibility & Scalability */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 border-t border-border-soft pt-6">
            <div className="lg:col-span-5 space-y-3">
              <h3 className="font-display text-base font-semibold text-ink">
                Manfaat yang Diharapkan
              </h3>
              <ul className="space-y-2.5">
                {EXPECTED_BENEFITS.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-2.5 text-xs sm:text-[13px] text-ink-muted leading-relaxed">
                    <CheckCircle2
                      className="w-4 h-4 text-success-deep shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-7 space-y-3">
              <div className="space-y-1">
                <h3 className="font-display text-base font-semibold text-ink">
                  Kelayakan &amp; Skalabilitas Implementasi
                </h3>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Arsitektur modular memudahkan penyesuaian ambang nominal, jumlah jenjang, dan peran
                  sesuai struktur kewenangan masing-masing organisasi.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {ADOPTION_SEGMENTS.map(({ title, description, relevantModules, adjustmentNote, Icon }) => (
                  <div
                    key={title}
                    className="rounded-xl bg-surface-soft border border-border-soft p-3.5 flex flex-col justify-between gap-2"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                        <Icon className="w-3.5 h-3.5 text-primary-deep shrink-0" aria-hidden="true" />
                        <span>{title}</span>
                      </div>
                      <p className="text-[11px] text-ink-muted leading-relaxed">{description}</p>
                    </div>
                    <div className="pt-2 border-t border-border-soft/70 space-y-1 text-[10px] leading-snug">
                      <p className="text-ink-muted">
                        <strong className="text-primary-deep">Paling relevan:</strong>{' '}
                        {relevantModules}
                      </p>
                      <p className="text-ink-subtle">
                        <strong className="text-ink-muted">Penyesuaian:</strong> {adjustmentNote}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Demo vs Production Capability Boundary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 border-t border-border-soft pt-5">
            <div className="rounded-xl bg-surface-soft border border-border-soft p-4 space-y-1.5">
              <div className="text-xs font-semibold text-ink">Kapabilitas Demo Saat Ini</div>
              <p className="text-[11px] text-ink-muted leading-relaxed">
                Berjalan frontend-only (Zustand &amp;{' '}
                <code className="text-ink">localStorage</code>) dengan data demonstrasi dan
                pergantian persona tanpa login. Belum menyediakan sinkronisasi multi-pengguna waktu
                nyata sehingga tidak ditujukan sebagai sistem operasional produksi.
              </p>
            </div>
            <div className="rounded-xl bg-surface-soft border border-border-soft p-4 space-y-1.5">
              <div className="text-xs font-semibold text-primary-deep">
                Potensi Kapabilitas Produksi
              </div>
              <p className="text-[11px] text-ink-muted leading-relaxed">
                Memungkinkan pengembangan menuju autentikasi terverifikasi, otorisasi akses di sisi
                server, penyimpanan relasional terpusat, sinkronisasi lintas pengguna, serta jejak
                audit permanen sesuai kebijakan organisasi.
              </p>
            </div>
          </div>

          {/* Concise Role Boundary Evidence Pointer (avoids duplicating HelpPage/DocumentationPage) */}
          <div className="rounded-xl bg-surface-soft/70 border border-border-soft px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-ink-muted leading-relaxed">
            <p>
              <strong className="text-ink">Pemisahan Peran Aktual:</strong> Peran Maker, Checker,
              dan penerima delegasi bukan akun admin terpisah — ketiganya dijalankan oleh peran
              Penyetuju (Kepala Unit, Manajer, Direktur) dengan larangan <em>self-approval</em>{' '}
              dan pencatatan atribusi aktor.
            </p>
            <div className="flex flex-wrap items-center gap-3 shrink-0 font-semibold text-primary-deep">
              <Link to="/bantuan" className="hover:text-ink transition-colors">
                Panduan Persona →
              </Link>
              <Link to="/dokumentasi" className="hover:text-ink transition-colors">
                Matriks RBAC →
              </Link>
            </div>
          </div>

          {/* Transparent Demo Scope Note */}
          <div className="rounded-xl bg-surface-soft border border-border-strong/70 px-4 py-3 flex items-start gap-2.5 text-xs text-ink-muted leading-relaxed">
            <Info className="w-4 h-4 text-primary-deep shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              <strong className="text-ink">Batasan Transparan Demo Mode:</strong> Simulasi ini
              berjalan sepenuhnya di sisi klien menggunakan state lokal (Zustand &amp;{' '}
              <code className="text-ink">localStorage</code>) untuk mendemonstrasikan alur kerja
              antarperan tanpa login. Sinkronisasi multi-pengguna waktu nyata dan kesiapan
              operasional produksi memerlukan aktivasi layanan backend serta validasi server yang
              terpisah.
            </p>
          </div>
        </div>
      </GlassCard>
    </section>
  );
}
