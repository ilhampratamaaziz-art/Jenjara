import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  FilePlus2,
  FolderOpen,
  Hourglass,
  SlidersHorizontal,
  XCircle,
  Zap,
} from 'lucide-react';
import { formatDateTimeID, formatRupiah, formatRupiahSpaced } from '../core/formatters';
import {
  computeDashboardStats,
  generateApprovalRoute,
  getCurrentApproverStep,
} from '../core/routingEngine';
import { PageTransition, StaggerContainer, StaggerItem } from '../motion';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { AnimatedCounter } from '../components/ui/AnimatedCounter';
import { ApprovalFlowStepper } from '../components/ui/ApprovalFlowStepper';
import { LinkButton } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';
import { StatusBadge } from '../components/ui/StatusBadge';

const formatInteger = (n: number) => Math.round(n).toLocaleString('id-ID');
const formatPercent = (n: number) => `${Math.round(n)}%`;
const formatApprovalRateBadge = (n: number) => `${Math.round(n)}% disetujui`;
const formatCurrencyBadge = (n: number) => formatRupiah(Math.round(n));

export function DashboardPage() {
  const submissions = useWorkspaceStore((s) => s.submissions);
  const auditLogs = useWorkspaceStore((s) => s.auditLogs);
  const rules = useWorkspaceStore((s) => s.rules);
  const activeUser = useWorkspaceStore((s) => s.getActiveUser());

  const [simAmount, setSimAmount] = useState<number>(7_500_000);

  const stats = useMemo(() => computeDashboardStats(submissions), [submissions]);
  const recentSubmissions = useMemo(() => submissions.slice(0, 4), [submissions]);
  const recentActivities = useMemo(
    () =>
      [...auditLogs]
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 4),
    [auditLogs],
  );
  const completedCount = stats.approved + stats.rejected;
  const completionPct = stats.total > 0 ? Math.round((completedCount / stats.total) * 100) : 0;

  const simPreview = useMemo(() => {
    const safeAmount = Math.max(100_000, Math.min(10_000_000, simAmount || 100_000));
    return generateApprovalRoute(safeAmount, {
      rules,
      asDraft: true,
      idPrefix: 'dash-sim',
    });
  }, [simAmount, rules]);

  const sliderPercent = Math.min(
    100,
    Math.max(0, ((simAmount - 100_000) / (10_000_000 - 100_000)) * 100),
  );

  const statCards = [
    {
      label: 'Total Pengajuan',
      value: stats.total,
      badgeNode: <AnimatedCounter value={stats.approvalRate} format={formatApprovalRateBadge} />,
      badgeClass: 'bg-[#E5F9EE] text-[#1F7A4A]',
      iconBg: 'from-powder to-sky-200 text-primary-deep',
      Icon: FolderOpen,
    },
    {
      label: 'Dalam Proses',
      value: stats.inProgress,
      badgeNode: 'Aktif berjalan',
      badgeClass: 'bg-[#FFF6DB] text-warning-deep',
      iconBg: 'from-[#FFF4D1] to-[#FDE7A8] text-[#B37E0D]',
      Icon: Hourglass,
    },
    {
      label: 'Disetujui',
      value: stats.approved,
      badgeNode: <AnimatedCounter value={stats.totalApprovedAmount} format={formatCurrencyBadge} />,
      badgeClass: 'bg-[#E5F9EE] text-[#1F7A4A]',
      iconBg: 'from-[#DCF8E9] to-[#BCEFD4] text-[#1E7C4C]',
      Icon: CheckCircle2,
    },
    {
      label: 'Ditolak',
      value: stats.rejected,
      badgeNode: stats.draft > 0 ? `${stats.draft} draf` : 'Terdokumentasi',
      badgeClass: 'bg-[#FFECEF] text-danger-deep',
      iconBg: 'from-[#FFE5E9] to-[#FFD0D8] text-danger-deep',
      Icon: XCircle,
    },
  ];

  return (
    <PageTransition className="space-y-6">
      {/* 1. Heading & Welcome Banner (transparent glass letting Day/Night environment shine) */}
      <StaggerItem className="relative overflow-hidden rounded-3xl glass-card-elevated min-w-0 w-full px-4 sm:px-8 py-5 sm:py-7">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <StaggerContainer className="max-w-xl min-w-0 space-y-1.5" staggerDelay={0.055}>
            <StaggerItem>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#25354C] tracking-[-0.02em] leading-tight">
                Selamat datang kembali,{' '}
                <span className="text-primary-deep">
                  {activeUser.name}!
                </span>
              </h1>
            </StaggerItem>
            <StaggerItem>
              <p className="text-sm text-[#5C6E86] leading-relaxed">
                Pantau pengajuan, progres persetujuan, dan riwayat audit.
              </p>
            </StaggerItem>
          </StaggerContainer>

          <StaggerItem className="flex flex-wrap items-center gap-2.5 shrink-0">
            <LinkButton
              to="/pengajuan-saya/baru"
              variant="primary"
              size="lg"
              leftIcon={<FilePlus2 className="w-4 h-4" />}
            >
              Buat Pengajuan
            </LinkButton>
            <LinkButton
              to="/approval-inbox"
              variant="secondary"
              size="lg"
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Buka Inbox
            </LinkButton>
          </StaggerItem>
        </div>
      </StaggerItem>

      {/* 2. KPI Summary Cards (Staggered Reveal — backdrop-filter directly on animated card) */}
      <StaggerContainer className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" staggerDelay={0.065}>
        {statCards.map((card) => {
          const Icon = card.Icon;
          return (
            <GlassCard
              key={card.label}
              stagger
              variant="elevated"
              padding="md"
              className="h-full flex items-center gap-4 hover:-translate-y-0.5 transition-transform duration-200"
            >
              <div
                className={`w-13 h-13 rounded-2xl bg-linear-to-br ${card.iconBg} flex items-center justify-center shadow-xs shrink-0`}
              >
                <Icon className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <AnimatedCounter
                    value={card.value}
                    format={formatInteger}
                    className="font-display text-2xl sm:text-[28px] font-extrabold text-[#25354C] leading-none"
                  />
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold truncate max-w-32.5 ${card.badgeClass}`}
                  >
                    {card.badgeNode}
                  </span>
                </div>
                <p className="text-xs font-medium text-ink-muted mt-1.5">{card.label}</p>
              </div>
            </GlassCard>
          );
        })}
      </StaggerContainer>

      {/* 3. Embedded Approval Route Simulator Preview */}
      <GlassCard stagger variant="elevated" padding="lg">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 min-w-0 space-y-4 lg:pr-6 lg:border-r lg:border-powder">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-linear-to-br from-[#6BB6F6] to-primary-strong text-white flex items-center justify-center shadow-sm shrink-0">
                    <Zap className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-[#25354C]">
                      Simulasi Jalur Persetujuan
                    </h2>
                    <p className="text-xs text-ink-muted">
                      Geser nominal untuk melihat jalur otomatis secara langsung.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="dash-sim-amount"
                    className="text-xs font-semibold text-[#4A5A71]"
                  >
                    Nominal Pengajuan
                  </label>
                  <div className="px-3.5 py-1.5 rounded-xl glass-subtle font-display font-bold text-sm text-[#25354C]">
                    {formatRupiahSpaced(simAmount)}
                  </div>
                </div>

                <input
                  id="dash-sim-amount"
                  type="range"
                  min={100_000}
                  max={10_000_000}
                  step={50_000}
                  value={simAmount}
                  onChange={(e) => setSimAmount(Number(e.target.value))}
                  aria-label="Simulasi nominal pengajuan"
                  className="jenjara-slider w-full"
                  style={{
                    background: `linear-gradient(to right, #0284C7 0%, #22D3EE ${sliderPercent}%, rgba(125, 211, 252, 0.34) ${sliderPercent}%, rgba(125, 211, 252, 0.34) 100%)`,
                  }}
                />

                <div className="flex items-center justify-between text-[11px] font-medium text-[#70829A]">
                  <span>Rp100.000</span>
                  <span>Rp1.000.000</span>
                  <span>Rp5.000.000</span>
                  <span>Rp10.000.000</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 min-w-0 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-primary-deep">
                    Jalur Persetujuan Otomatis
                  </span>
                  <p className="text-xs text-ink-muted mt-0.5">{simPreview.rule.description}</p>
                </div>
                <Link
                  to={`/simulator-jalur?nominal=${simAmount}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-deep hover:text-[#1D63B0]"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Buka Simulator Penuh
                </Link>
              </div>

              <div className="rounded-2xl glass-subtle p-4">
                <ApprovalFlowStepper steps={simPreview.steps} compact />
              </div>
            </div>
          </div>
      </GlassCard>

      {/* 4. Bottom Two-Column Section: Pengajuan Terbaru & Aktivitas Terbaru */}
      <StaggerContainer className="grid grid-cols-1 xl:grid-cols-12 gap-5" staggerDelay={0.08}>
        {/* Recent Submissions Table */}
        <GlassCard stagger variant="elevated" padding="md" className="xl:col-span-7 h-full flex flex-col">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-powder text-primary-deep flex items-center justify-center">
                  <FolderOpen className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-[#25354C]">
                    Pengajuan Terbaru
                  </h2>
                  <p className="text-xs text-[#70829A]">
                    Status terkini disinkronkan dengan data aktual
                  </p>
                </div>
              </div>
              <Link
                to="/pengajuan-saya"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary-deep hover:text-[#1D63B0]"
              >
                Lihat Semua
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="overflow-x-auto w-full">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E3EEFA] text-[11px] font-semibold uppercase tracking-wider text-[#7D8EA3]">
                    <th className="py-2.5 pr-3">No. Pengajuan</th>
                    <th className="py-2.5 px-3">Judul</th>
                    <th className="py-2.5 px-3 text-right">Nominal</th>
                    <th className="py-2.5 pl-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF4FC] text-sm">
                  {recentSubmissions.map((sub) => {
                    const currentStep = getCurrentApproverStep(sub);
                    const customStatusLabel =
                      (sub.status === 'Pending' || sub.status === 'In Review') && currentStep
                        ? `Menunggu ${currentStep.roleLabel}`
                        : undefined;

                    return (
                      <tr
                        key={sub.id}
                        className="group hover:bg-[#F1F8FF]/70 transition-colors"
                      >
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <Link
                            to={`/pengajuan/${sub.id}`}
                            className="font-semibold text-xs text-primary-deep group-hover:underline"
                          >
                            {sub.submissionNumber}
                          </Link>
                        </td>
                        <td className="py-3 px-3 min-w-45">
                          <Link
                            to={`/pengajuan/${sub.id}`}
                            className="font-semibold text-xs sm:text-sm text-[#25354C] group-hover:text-primary-deep line-clamp-1"
                          >
                            {sub.title}
                          </Link>
                          <div className="text-[11px] text-[#70829A]">
                            {sub.applicantName} •{' '}
                            {sub.approvalRoute.filter((s) => s.status === 'Approved').length}/
                            {sub.approvalRoute.length} tahap
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap font-semibold text-xs sm:text-sm text-ink">
                          {formatRupiah(sub.amount)}
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <StatusBadge
                            status={sub.status}
                            customLabel={customStatusLabel}
                            size="xs"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="mt-4 pt-3.5 border-t border-[#E5EFFB] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <span className="text-[#5B7290] font-medium">
                Progres penyelesaian keseluruhan:{' '}
                <strong className="text-[#25354C]">
                  {completedCount}/{stats.total} pengajuan selesai
                </strong>{' '}
                ({stats.approvalRate}% tingkat persetujuan)
              </span>
              <div className="flex items-center gap-2 min-w-35">
                <div className="flex-1 h-2 rounded-full bg-powder overflow-hidden">
                  <div
                    className="h-full rounded-full bg-linear-to-r from-primary to-accent transition-all duration-300"
                    style={{ width: `${completionPct}%` }}
                  />
                </div>
                <AnimatedCounter
                  value={completionPct}
                  format={formatPercent}
                  className="font-bold text-[#25354C] w-10 text-right"
                />
              </div>
            </div>
          </GlassCard>

        {/* Recent Activities Timeline */}
        <GlassCard stagger variant="elevated" padding="md" className="xl:col-span-5 h-full flex flex-col">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-lavender text-[#6656CC] flex items-center justify-center">
                  <Activity className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-[#25354C]">
                    Aktivitas Terbaru
                  </h2>
                  <p className="text-xs text-[#70829A]">Jejak keputusan dan perubahan status</p>
                </div>
              </div>
              <Link
                to="/riwayat-persetujuan"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary-deep hover:text-[#1D63B0]"
              >
                Lihat Semua
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <ol className="relative space-y-4 flex-1 pl-1">
              {recentActivities.map((log, idx) => {
                const isLast = idx === recentActivities.length - 1;
                const dotClass =
                  log.action === 'APPROVED_FINAL' || log.action === 'APPROVED_STEP'
                    ? 'bg-success ring-[#DCF8E9]'
                    : log.action === 'REJECTED'
                      ? 'bg-danger ring-[#FFECEF]'
                      : log.action === 'CANCELLED'
                        ? 'bg-secondary ring-[#EFEAFF]'
                        : 'bg-primary ring-powder';

                return (
                  <li key={log.id} className="relative flex gap-3.5">
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className="absolute left-2.75 top-6 -bottom-4.5 w-0.5 bg-linear-to-b from-powder to-lavender"
                      />
                    )}
                    <span
                      className={`mt-1 w-6 h-6 rounded-full ring-4 shrink-0 flex items-center justify-center text-white text-[10px] font-bold ${dotClass}`}
                      aria-hidden="true"
                    >
                      •
                    </span>
                    <div className="min-w-0 flex-1 pb-1">
                      <Link
                        to={`/pengajuan/${log.submissionId}`}
                        className="text-xs sm:text-sm font-semibold text-[#25354C] hover:text-primary-deep leading-snug block"
                      >
                        {log.submissionNumber} —{' '}
                        {log.action === 'APPROVED_FINAL'
                          ? 'Disetujui penuh'
                          : log.action === 'APPROVED_STEP'
                            ? `Disetujui ${log.actorRole}`
                            : log.action === 'REJECTED'
                              ? `Ditolak ${log.actorRole}`
                              : log.action === 'CANCELLED'
                                ? 'Dibatalkan'
                                : 'Pengajuan dikirim'}
                      </Link>
                      <p className="text-xs text-ink-muted mt-0.5 line-clamp-1">{log.note}</p>
                      <p className="text-[11px] text-ink-subtle mt-1">
                        Oleh {log.actorName} • {formatDateTimeID(log.timestamp)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="mt-4 pt-3.5 border-t border-[#E5EFFB] flex items-center justify-between gap-2 text-xs">
              <span className="text-[#5B7290] font-medium">
                Total tercatat:{' '}
                <strong className="text-[#25354C]">{auditLogs.length} aktivitas audit</strong>
              </span>
              <Link
                to="/audit-trail"
                className="inline-flex items-center gap-1 font-semibold text-primary-deep hover:text-[#1D63B0]"
              >
                Buka Audit Trail
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </GlassCard>
      </StaggerContainer>
    </PageTransition>
  );
}
