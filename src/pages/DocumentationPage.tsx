import {
  BookOpen,
  CheckCircle2,
  Database,
  GitBranch,
  Layers,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import {
  PRODUCTION_ROLES,
  ROLE_PERMISSION_SPECS,
  type PermissionKey,
} from '../core/accessControl';
import { canUseDemoRoleSwitcher, isDemoMode, resolveAuthRuntimeConfig } from '../core/authConfig';
import { formatRupiah } from '../core/formatters';
import { ROLE_DEFINITIONS } from '../core/seedData';
import { PageTransition, StaggerContainer, StaggerItem } from '../motion';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { LinkButton } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';

export function DocumentationPage() {
  const rules = useWorkspaceStore((s) => s.rules);
  const authConfig = resolveAuthRuntimeConfig();
  const demoActive = isDemoMode();
  const demoSwitcherActive = canUseDemoRoleSwitcher();

  const matrixRows: Array<{ key: PermissionKey; label: string }> = [
    { key: 'submission:create', label: 'Buat pengajuan' },
    { key: 'submission:view_own', label: 'Lihat pengajuan sendiri' },
    { key: 'approval:step_1', label: 'Approve tahap 1 (Kepala Unit)' },
    { key: 'approval:step_2', label: 'Approve tahap 2 (Manajer)' },
    { key: 'approval:step_3', label: 'Approve tahap 3 (Direktur)' },
    { key: 'account:manage', label: 'Kelola akun (Admin khusus)' },
  ];

  return (
    <PageTransition className="space-y-6">
      {/* 1. Heading */}
      <StaggerItem className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-lavender text-[#5B4BB8] text-xs font-semibold mb-2">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Dokumentasi Sistem • JENJARA v2.0.0</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#25354C] tracking-tight">
            Dokumentasi & Arsitektur
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Ringkasan produk, alur kerja persetujuan, konfigurasi aturan demo, peran pengguna, dan
            panduan penggunaan sistem.
          </p>
        </div>

        <LinkButton
          to="/simulator-jalur"
          variant="primary"
          leftIcon={<SlidersHorizontal className="w-4 h-4" />}
        >
          Uji di Simulator Jalur
        </LinkButton>
      </StaggerItem>

      {/* 2. Product Overview & Core Principles */}
      <StaggerContainer className="grid grid-cols-1 lg:grid-cols-12 gap-5" staggerDelay={0.07}>
        <StaggerItem className="lg:col-span-7">
          <GlassCard variant="elevated" padding="lg" className="h-full space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-powder text-primary-deep flex items-center justify-center">
                <Layers className="w-5 h-5" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#25354C]">Product Overview</h2>
            </div>
            <p className="text-sm text-ink leading-relaxed">
              <strong>JENJARA (Intelligent Approval Workspace)</strong> adalah aplikasi pengelolaan
              pengajuan dan persetujuan dokumen secara berjenjang. Sistem ini mengubah proses
              administrasi manual menjadi alur kerja digital yang terstruktur, otomatis, transparan,
              dan dapat dipertanggungjawabkan.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {[
                'Structured Workflow — alur berurutan tanpa lompatan tahap',
                'Automatic Routing — penentuan jenjang berbasis nominal terpusat',
                'Transparent Progress — pemohon selalu tahu pihak yang memproses',
                'Accountable Decisions — setiap keputusan terekam di audit timeline',
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-start gap-2 rounded-xl bg-[#F6FAFF] border border-[#E1EEFC] p-3 text-xs text-ink"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#45BC7E] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </GlassCard>
        </StaggerItem>

        {/* Workflow Steps */}
        <StaggerItem className="lg:col-span-5">
          <GlassCard variant="elevated" padding="lg" className="h-full space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-lavender text-[#6656CC] flex items-center justify-center">
                <GitBranch className="w-5 h-5" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#25354C]">Siklus Workflow</h2>
            </div>
            <ol className="space-y-3 text-xs text-ink">
              {[
                'Validasi input & nominal oleh Routing Engine terpusat.',
                'Pembuatan snapshot jalur persetujuan dan penetapan penyetuju tahap 1.',
                'Pemrosesan persetujuan secara berurutan (tidak boleh melewati tahap atau approval ganda).',
                'Persetujuan tahap akhir mengubah status menjadi Disetujui (Approved).',
                'Penolakan di tahap mana pun wajib menyertakan alasan dan langsung menghentikan workflow.',
              ].map((stepText, idx) => (
                <li key={stepText} className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-powder text-[#2166B3] font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{stepText}</span>
                </li>
              ))}
            </ol>
          </GlassCard>
        </StaggerItem>
      </StaggerContainer>

      {/* 3. Configurable Approval Rules Table */}
      <StaggerItem>
        <GlassCard variant="elevated" padding="lg" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#25354C]">
                Aturan Jalur Persetujuan (Approval Rules)
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Dikelola terpusat pada modul <code className="text-primary-deep">src/core/routingEngine.ts</code>.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#FFF7DE] border border-warning text-[#8F6408] text-[11px] font-bold self-start sm:self-auto">
              Asumsi Konfigurasi Demo AXIS 2026
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F4F9FF] border-b border-powder text-[11px] font-bold uppercase tracking-wider text-[#6F829B]">
                  <th className="py-3 px-4">Nama Aturan</th>
                  <th className="py-3 px-4">Rentang Nominal</th>
                  <th className="py-3 px-4">Jalur Persetujuan</th>
                  <th className="py-3 px-4">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBF3FC] text-xs sm:text-sm">
                {rules.map((rule) => (
                  <tr key={rule.id}>
                    <td className="py-3.5 px-4 font-bold text-[#25354C]">{rule.name}</td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-semibold text-primary-deep">
                      {rule.maxAmount === null
                        ? `≥ ${formatRupiah(rule.minAmount)}`
                        : rule.minAmount === 0
                          ? `< ${formatRupiah(rule.maxAmount)}`
                          : `${formatRupiah(rule.minAmount)} – < ${formatRupiah(rule.maxAmount)}`}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-ink">
                      {rule.steps.map((s) => s.label).join(' → ')}
                    </td>
                    <td className="py-3.5 px-4 text-ink-muted">{rule.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </StaggerItem>

      {/* 4. User Roles Matrix */}
      <StaggerItem className="space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-primary-deep" />
          <h2 className="font-display text-lg font-bold text-[#25354C]">
            Peran Pengguna (Mode Demonstrasi)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {ROLE_DEFINITIONS.map((role) => (
            <GlassCard key={role.id} variant="elevated" padding="md" className="space-y-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#25354C]">{role.label}</h3>
                <p className="text-xs text-ink-muted mt-1 leading-relaxed">{role.description}</p>
              </div>
              <ul className="space-y-1.5 pt-2 border-t border-[#EBF3FC] text-xs text-ink">
                {role.permissions.map((perm) => (
                  <li key={perm} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#45BC7E] shrink-0 mt-0.5" />
                    <span>{perm}</span>
                  </li>
                ))}
              </ul>
            </GlassCard>
          ))}
        </div>
      </StaggerItem>

      {/* 5. Enterprise RBAC Matrix (Production Design vs Demo Mode) */}
      <StaggerItem>
        <GlassCard variant="elevated" padding="lg" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#25354C]">
                Rancangan RBAC Produksi & Pemisahan Mode
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Mode aktif saat ini:{' '}
                <strong className="text-primary-deep uppercase">
                  {demoActive ? 'demo' : authConfig.mode}
                </strong>{' '}
                (Role Switcher {demoSwitcherActive ? 'aktif untuk demo' : 'dinonaktifkan'};
                koneksi Supabase {authConfig.supabaseConfigured ? 'terkonfigurasi' : 'belum dikonfigurasi'}).
                Peran Juri/Pengunjung hanya berlaku di Demo Mode (read-only).
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-powder text-primary-deep text-[11px] font-bold self-start sm:self-auto">
              Rancangan Awal RBAC
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-[#F4F9FF] border-b border-powder text-[11px] font-bold uppercase tracking-wider text-[#6F829B]">
                  <th className="py-3 px-4">Hak Akses</th>
                  {PRODUCTION_ROLES.map((r) => (
                    <th key={r} className="py-3 px-4 text-center">
                      {ROLE_PERMISSION_SPECS[r].label.split(' (')[0]}
                    </th>
                  ))}
                  <th className="py-3 px-4 text-center">Juri (Demo)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBF3FC]">
                {matrixRows.map((row) => (
                  <tr key={row.key}>
                    <td className="py-3 px-4 font-semibold text-[#25354C]">{row.label}</td>
                    {PRODUCTION_ROLES.map((r) => {
                      const val = ROLE_PERMISSION_SPECS[r].permissions[row.key];
                      return (
                        <td key={r} className="py-3 px-4 text-center">
                          {val === true ? (
                            <span className="font-semibold text-success-deep">Ya</span>
                          ) : val === 'policy_dependent' ? (
                            <span className="font-medium text-warning-deep">Sesuai kebijakan</span>
                          ) : (
                            <span className="text-ink-subtle">Tidak</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="py-3 px-4 text-center text-ink-subtle">
                      {ROLE_PERMISSION_SPECS.jury.permissions[row.key] === true
                        ? 'Ya'
                        : 'Tidak (Read-Only)'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </StaggerItem>

      {/* 6. Technical Persistence Note */}
      <StaggerItem>
        <GlassCard variant="subtle" padding="md" className="flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-white text-primary-deep flex items-center justify-center shrink-0 shadow-xs">
            <Database className="w-4 h-4" />
          </div>
          <div className="text-xs text-[#4E6178] leading-relaxed space-y-1">
            <div className="font-bold text-[#25354C]">
              Catatan Arsitektur Persistensi & Keamanan Demo
            </div>
            <p>
              Prototipe ini menggunakan <code>LocalStorage</code> melalui antarmuka terpusat{' '}
              <code>PersistenceAdapter</code> (<code>src/core/persistence.ts</code>) dengan versi
              skema dan fitur Reset Demo. Penyimpanan lokal ini ditujukan untuk kebutuhan
              demonstrasi mandiri dan <strong>tidak diklaim</strong> sebagai database multi-user
              atau sistem autentikasi produksi. Seluruh logika bisnis telah dipisahkan dari UI agar
              siap dihubungkan ke REST API / database backend tanpa mengubah komponen halaman.
            </p>
          </div>
        </GlassCard>
      </StaggerItem>
    </PageTransition>
  );
}
