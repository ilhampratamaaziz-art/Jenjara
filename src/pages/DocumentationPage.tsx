import {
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
import { resolveAppMode } from '../core/appMode';
import { formatRupiah } from '../core/formatters';
import { ROLE_DEFINITIONS } from '../core/seedData';
import { PageTransition, StaggerContainer, StaggerItem } from '../motion';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { LinkButton } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';

export function DocumentationPage() {
  const rules = useWorkspaceStore((s) => s.rules);
  const appMode = resolveAppMode();
  const activeModeLabel =
    appMode.mode === 'production'
      ? 'production'
      : appMode.mode === 'production_misconfigured'
        ? 'production (konfigurasi belum lengkap)'
        : 'demo';
  const demoSwitcherActive = appMode.mode === 'demo';
  const supabaseConfigured = appMode.mode === 'production';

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
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-medium text-ink leading-tight">
            Dokumentasi & Arsitektur
          </h1>
          <p className="text-sm text-ink-muted mt-1 leading-relaxed">
            Alur persetujuan, peran pengguna, dan aturan sistem.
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
              <div className="w-9 h-9 rounded-lg bg-powder text-primary-deep flex items-center justify-center">
                <Layers className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <h2 className="font-display text-lg font-medium text-ink">Product overview</h2>
            </div>
            <p className="text-sm text-ink leading-relaxed">
              <strong>JENJARA — Sistem Persetujuan Organisasi</strong> adalah aplikasi untuk
              mengelola pengajuan, proses persetujuan bertingkat, delegasi wewenang, dan riwayat
              aktivitas organisasi dalam satu sistem terintegrasi.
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
                  className="flex items-start gap-2 rounded-lg bg-surface-soft border border-border-soft p-3 text-xs text-ink"
                >
                  <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" strokeWidth={1.75} />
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
              <div className="w-9 h-9 rounded-lg bg-surface-soft border border-border-soft text-ink-muted flex items-center justify-center">
                <GitBranch className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <h2 className="font-display text-lg font-medium text-ink">Siklus workflow</h2>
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
                  <span className="w-5 h-5 rounded-full bg-powder text-primary-deep font-medium flex items-center justify-center shrink-0 tabular-nums">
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
              <h2 className="font-display text-lg font-medium text-ink">
                Aturan jalur persetujuan
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Dikelola terpusat pada{' '}
                <strong className="font-medium text-primary-deep">
                  Modul Aturan Jalur Persetujuan
                </strong>
                .
              </p>
            </div>
            <span className="px-3 py-1 rounded-lg bg-[#2B2316] border border-[#5E4B2C] text-warning-deep text-xs font-medium self-start sm:self-auto">
              Konfigurasi Aturan Jalur Persetujuan
            </span>
          </div>

          <p className="md:hidden text-[11px] text-ink-subtle">
            Geser tabel ke samping untuk melihat seluruh kolom.
          </p>
          <div
            className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 rounded-lg"
            tabIndex={0}
            role="region"
            aria-label="Tabel aturan jalur persetujuan"
          >
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-surface-soft border-b border-border-soft text-xs font-medium text-ink-subtle">
                  <th className="py-3 px-4">Nama aturan</th>
                  <th className="py-3 px-4">Rentang nominal</th>
                  <th className="py-3 px-4">Jalur persetujuan</th>
                  <th className="py-3 px-4">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-soft text-xs sm:text-sm">
                {rules.map((rule) => (
                  <tr key={rule.id}>
                    <td className="py-3.5 px-4 font-medium text-ink">{rule.name}</td>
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
          <Shield className="w-5 h-5 text-primary-deep" strokeWidth={1.75} />
          <h2 className="font-display text-lg font-medium text-ink">
            Peran pengguna
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {ROLE_DEFINITIONS.map((role) => (
            <GlassCard key={role.id} variant="elevated" padding="md" className="space-y-3">
              <div>
                <h3 className="font-display text-base font-medium text-ink">{role.label}</h3>
                <p className="text-xs text-ink-muted mt-1 leading-relaxed">{role.description}</p>
              </div>
              <ul className="space-y-1.5 pt-2 border-t border-border-soft text-xs text-ink">
                {role.permissions.map((perm) => (
                  <li key={perm} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0 mt-0.5" strokeWidth={1.75} />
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
              <h2 className="font-display text-lg font-bold text-ink">
                Matriks Hak Akses &amp; Pemisahan Mode
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Mode aktif saat ini:{' '}
                <strong className="text-primary-deep uppercase">
                  {activeModeLabel}
                </strong>{' '}
                (Pengganti peran {demoSwitcherActive ? 'aktif untuk simulasi lokal' : 'dinonaktifkan'};
                koneksi Supabase {supabaseConfigured ? 'terkonfigurasi' : 'belum dikonfigurasi'}).
                Peran Auditor/Peninjau hanya memiliki akses baca (read-only).
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-powder text-primary-deep text-[11px] font-bold self-start sm:self-auto">
              Role-Based Access Control
            </span>
          </div>

          <p className="md:hidden text-[11px] text-ink-subtle">
            Geser tabel ke samping untuk melihat seluruh kolom.
          </p>
          <div
            className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 rounded-lg"
            tabIndex={0}
            role="region"
            aria-label="Tabel matriks hak akses"
          >
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-surface-soft border-b border-border-soft text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
                  <th className="py-3 px-4">Hak Akses</th>
                  {PRODUCTION_ROLES.map((r) => (
                    <th key={r} className="py-3 px-4 text-center">
                      {ROLE_PERMISSION_SPECS[r].label.split(' (')[0]}
                    </th>
                  ))}
                  <th className="py-3 px-4 text-center">Auditor (Read-Only)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-soft">
                {matrixRows.map((row) => (
                  <tr key={row.key}>
                    <td className="py-3 px-4 font-semibold text-ink">{row.label}</td>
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
          <div className="w-9 h-9 rounded-xl bg-surface text-primary-deep flex items-center justify-center shrink-0 shadow-xs">
            <Database className="w-4 h-4" />
          </div>
          <div className="text-xs text-ink-muted leading-relaxed space-y-1">
            <div className="font-bold text-ink">
              Arsitektur Penyimpanan &amp; Pemisahan Logika Bisnis
            </div>
            <p>
              Penyimpanan lokal menggunakan <code>LocalStorage</code> melalui antarmuka penyimpanan
              terpusat <strong className="font-medium text-ink">PersistenceAdapter</strong> untuk
              kebutuhan simulasi mandiri di peramban. Seluruh logika persetujuan dan aturan
              kewenangan telah dipisahkan dari antarmuka agar terhubung langsung dengan autentikasi
              dan database organisasi.
            </p>
          </div>
        </GlassCard>
      </StaggerItem>
    </PageTransition>
  );
}
