import { useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ExternalLink,
  FilePlus2,
  FileText,
  Hourglass,
  Layers,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import { resolveChartCategoryIndex } from '../core/chartUtils';
import { formatDateTimeID, formatRupiah, formatRupiahSpaced } from '../core/formatters';
import {
  computeDashboardStats,
  generateApprovalRoute,
  getCurrentApproverStep,
} from '../core/routingEngine';
import { MOTION_EASE, PageTransition, StaggerContainer, StaggerItem } from '../motion';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { ArchitecturalHeaderArt } from '../components/dashboard/ArchitecturalHeaderArt';
import { DemoOrientationBanner } from '../components/demo/DemoOrientationBanner';
import { GovernanceInnovationSection } from '../components/demo/GovernanceInnovationSection';
import { AnimatedCounter } from '../components/ui/AnimatedCounter';
import { ApprovalFlowStepper } from '../components/ui/ApprovalFlowStepper';
import { LinkButton } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';
import { StatusBadge } from '../components/ui/StatusBadge';

const formatInteger = (n: number) => Math.round(n).toLocaleString('id-ID');
const formatApprovalRateBadge = (n: number) => `${Math.round(n)}% final`;
const formatCurrencyBadge = (n: number) => formatRupiah(Math.round(n));

const MONTH_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function DashboardPage() {
  const prefersReduced = useReducedMotion();
  const submissions = useWorkspaceStore((s) => s.submissions);
  const auditLogs = useWorkspaceStore((s) => s.auditLogs);
  const rules = useWorkspaceStore((s) => s.rules);
  const activeUser = useWorkspaceStore((s) => s.getActiveUser());

  const [simAmount, setSimAmount] = useState<number>(7_500_000);
  const [hoveredMonthKey, setHoveredMonthKey] = useState<string | null>(null);
  const chartPlotRef = useRef<HTMLDivElement | null>(null);

  const stats = useMemo(() => computeDashboardStats(submissions), [submissions]);
  const recentSubmissions = useMemo(() => submissions.slice(0, 5), [submissions]);
  const recentActivities = useMemo(
    () =>
      [...auditLogs]
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 4),
    [auditLogs],
  );
  const completedCount = stats.approved + stats.rejected;
  const completionPct = stats.total > 0 ? Math.round((completedCount / stats.total) * 100) : 0;

  // Real-data 6-month submission trend derived from actual submission timestamps
  const { monthlyTrend, yAxisMax, peakMonth } = useMemo(() => {
    const timestamps = submissions
      .map((s) => new Date(s.createdAt))
      .filter((d) => !Number.isNaN(d.getTime()));
    const anchor =
      timestamps.length > 0
        ? new Date(Math.max(...timestamps.map((d) => d.getTime())))
        : new Date();

    const buckets: { key: string; label: string; count: number }[] = [];
    for (let i = 5; i >= 0; i -= 1) {
      const dt = new Date(anchor.getFullYear(), anchor.getMonth() - i, 1);
      const key = `${dt.getFullYear()}-${dt.getMonth()}`;
      buckets.push({
        key,
        label: MONTH_SHORT_ID[dt.getMonth()] ?? '',
        count: 0,
      });
    }

    const bucketMap = new Map(buckets.map((b) => [b.key, b]));
    for (const d of timestamps) {
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const match = bucketMap.get(key);
      if (match) match.count += 1;
    }

    const maxCount = Math.max(1, ...buckets.map((b) => b.count));
    const axisMax = Math.max(2, Math.ceil(maxCount / 2) * 2);
    const totalInWindow = Math.max(1, buckets.reduce((acc, b) => acc + b.count, 0));
    const mapped = buckets.map((b, idx) => ({
      ...b,
      isLatest: idx === buckets.length - 1,
      sharePct: Math.round((b.count / totalInWindow) * 100),
      heightPct: b.count > 0 ? Math.max(12, Math.round((b.count / axisMax) * 100)) : 4,
    }));
    const peak = mapped.reduce((best, cur) => (cur.count > best.count ? cur : best), mapped[0]);
    return { monthlyTrend: mapped, yAxisMax: axisMax, peakMonth: peak };
  }, [submissions]);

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

  const statCards = useMemo(
    () => [
      {
        label: 'Total pengajuan',
        value: stats.total,
        metaNode: <AnimatedCounter value={stats.approvalRate} format={formatApprovalRateBadge} />,
        metaTitle: `${stats.approvalRate}% disetujui dari ${completedCount} pengajuan berkeputusan final (${stats.approved}/${completedCount})`,
        pillClass: 'bg-[#2A241B] text-primary-deep border border-[#5E4B2C]/65',
        iconClass: 'text-primary-deep',
        iconBoxClass: 'bg-[#262016] border border-[#5E4B2C]/55',
        topRule: 'border-t-2 border-t-[#C5A46D]/70',
        Icon: FileText,
      },
      {
        label: 'Menunggu persetujuan',
        value: stats.inProgress,
        metaNode: stats.inProgress > 0 ? 'Perlu tinjauan' : 'Tidak ada antrean',
        pillClass: 'bg-[#2B2316] text-primary-deep border border-[#5E4B2C]/75',
        iconClass: 'text-primary',
        iconBoxClass: 'bg-[#262016] border border-[#5E4B2C]/55',
        topRule: 'border-t-2 border-t-[#C5A46D]/45',
        Icon: Hourglass,
      },
      {
        label: 'Disetujui',
        value: stats.approved,
        metaNode: <AnimatedCounter value={stats.totalApprovedAmount} format={formatCurrencyBadge} />,
        pillClass: 'bg-[#16271D] text-[#7CD3A2] border border-[#2C563E]',
        iconClass: 'text-[#4EA875]',
        iconBoxClass: 'bg-[#16271D] border border-[#2C563E]/70',
        topRule: 'border-t-2 border-t-[#4EA875]/65',
        Icon: CheckCircle2,
      },
      {
        label: 'Ditolak',
        value: stats.rejected,
        metaNode: stats.draft > 0 ? `${stats.draft} draf tersimpan` : 'Terdokumentasi',
        pillClass: 'bg-[#2A1717] text-[#E88B87] border border-[#5C2B2A]',
        iconClass: 'text-[#C25E5A]',
        iconBoxClass: 'bg-[#2A1717] border border-[#5C2B2A]/70',
        topRule: 'border-t-2 border-t-[#C25E5A]/65',
        Icon: XCircle,
      },
    ],
    [stats, completedCount],
  );

  // Semantic Donut Chart segments derived strictly from actual stats
  const donutRadius = 44;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const statusBreakdown = useMemo(() => {
    const total = Math.max(1, stats.total);
    return [
      { label: 'Disetujui', count: stats.approved, pct: Math.round((stats.approved / total) * 100), colorVar: 'var(--color-success)', dotClass: 'bg-success' },
      { label: 'Menunggu / proses', count: stats.inProgress, pct: Math.round((stats.inProgress / total) * 100), colorVar: 'var(--color-warning)', dotClass: 'bg-warning' },
      { label: 'Ditolak', count: stats.rejected, pct: Math.round((stats.rejected / total) * 100), colorVar: 'var(--color-danger)', dotClass: 'bg-danger' },
      { label: 'Draf', count: stats.draft, pct: Math.round((stats.draft / total) * 100), colorVar: 'var(--color-ink-subtle)', dotClass: 'bg-ink-subtle' },
    ];
  }, [stats]);

  const donutSegments = useMemo(() => {
    const donutTotal = Math.max(1, statusBreakdown.reduce((acc, s) => acc + s.count, 0));
    let donutOffset = 0;
    return statusBreakdown.map((item) => {
      const frac = item.count / donutTotal;
      const len = frac * donutCircumference;
      const seg = { ...item, len, offset: donutOffset };
      donutOffset += len;
      return seg;
    });
  }, [statusBreakdown, donutCircumference]);

  const activeBar = monthlyTrend.find((b) => b.key === hoveredMonthKey) ?? monthlyTrend[monthlyTrend.length - 1];

  const handlePlotPointerMove = useCallback(
    (clientX: number) => {
      const plotEl = chartPlotRef.current;
      if (!plotEl || monthlyTrend.length === 0) return;
      const rect = plotEl.getBoundingClientRect();
      const idx = resolveChartCategoryIndex(clientX, rect.left, rect.width, monthlyTrend.length);
      const target = monthlyTrend[idx];
      if (target) {
        setHoveredMonthKey((prev) => (prev === target.key ? prev : target.key));
      }
    },
    [monthlyTrend],
  );

  const isApplicantRole = activeUser.role === 'applicant';

  const scrollToInnovation = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      const target = document.getElementById('innovation-positioning-heading');
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
      }
    },
    [prefersReduced],
  );

  return (
    <PageTransition className="space-y-4">
      {/* 1. Welcome Header with Dark Luxury Gold Architectural Office Illustration */}
      <StaggerItem className="oe-dashboard-greeting relative overflow-hidden rounded-xl border border-border-soft bg-linear-to-br from-[#191714] via-[#151412] to-[#11100E] px-4 sm:px-5 py-4 sm:py-4.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 min-h-26">
        <ArchitecturalHeaderArt />

        <div className="relative z-10 min-w-0 space-y-2">
          <h1 className="font-display text-lg sm:text-[22px] font-medium text-ink leading-snug">
            <span className="block text-ink">Selamat datang kembali,</span>
            <span className="block text-[#D6BD8A] font-semibold tracking-tight">
              {activeUser.name}
            </span>
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-surface border border-border-soft text-xs font-medium text-ink-muted">
              {activeUser.title}
            </span>
            {stats.inProgress > 0 && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#2B2316] border border-[#C5A46D]/55 text-[#D6BD8A] text-xs font-medium tabular-nums">
                {stats.inProgress} aktif diproses
              </span>
            )}
            <a
              href="#innovation-positioning-heading"
              onClick={scrollToInnovation}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-xs font-medium text-primary-deep hover:text-ink transition-colors"
            >
              <span>Mengapa JENJARA?</span>
              <ArrowDown className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2 shrink-0">
          <LinkButton
            to={isApplicantRole ? '/pengajuan-saya' : '/approval-inbox'}
            variant="secondary"
            size="sm"
            rightIcon={<ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />}
          >
            {isApplicantRole ? 'Riwayat Pengajuan' : 'Buka inbox'}
          </LinkButton>
          <LinkButton
            to="/pengajuan-saya/baru"
            variant="primary"
            size="sm"
            leftIcon={<FilePlus2 className="w-3.5 h-3.5" strokeWidth={1.75} />}
          >
            Buat pengajuan
          </LinkButton>
        </div>
      </StaggerItem>

      {/* Optional non-blocking orientation banner shown once on first Demo entry */}
      <DemoOrientationBanner />

      {/* 2. Compact Four KPI Cards */}
      <StaggerContainer className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5" staggerDelay={0.045}>
        {statCards.map((card) => {
          const Icon = card.Icon;
          return (
            <GlassCard
              key={card.label}
              stagger
              variant="elevated"
              padding="none"
              className={`p-3.5 sm:p-4 h-full flex flex-col justify-between gap-2.5 ${card.topRule}`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${card.iconBoxClass}`}>
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${card.iconClass}`} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <p className="text-xs font-medium text-ink-muted leading-snug">{card.label}</p>
              </div>

              <div className="flex items-end justify-between gap-2">
                <AnimatedCounter
                  value={card.value}
                  format={formatInteger}
                  className="font-display text-2xl font-semibold text-ink leading-none tabular-nums block"
                />

                <span
                  title={'metaTitle' in card ? card.metaTitle : undefined}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium tabular-nums shrink-0 max-w-32 truncate ${card.pillClass}`}
                >
                  {card.metaNode}
                </span>
              </div>
            </GlassCard>
          );
        })}
      </StaggerContainer>

      {/* 3. Two-Column Analytics Section: 7-col Trend Bar Chart + 5-col Donut Distribution */}
      <StaggerContainer className="grid grid-cols-1 lg:grid-cols-12 gap-3.5" staggerDelay={0.055}>
        <GlassCard stagger variant="elevated" padding="none" className="lg:col-span-7 flex flex-col justify-between overflow-hidden">
          <div className="p-4 sm:p-5 pb-3 flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2.5 min-w-0">
              <BarChart3 className="w-4 h-4 text-primary-deep mt-0.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <div className="min-w-0">
                <h2 className="font-display text-sm sm:text-base font-medium text-ink">
                  Tren pengajuan (6 bulan terakhir)
                </h2>
                <p data-testid="trend-chart-summary" className="text-xs text-ink-muted mt-0.5 tabular-nums">
                  {activeBar
                    ? `${activeBar.label}: ${activeBar.count} pengajuan (${activeBar.sharePct}% dari periode)`
                    : 'Volume dokumen masuk per bulan'}
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-surface-soft border border-border-soft text-xs font-medium text-ink-muted tabular-nums shrink-0">
              {stats.total} dokumen
            </span>
          </div>

          <div className="px-4 sm:px-5">
            <div className="relative h-44 pt-5 flex items-end gap-2.5 border-b border-border-soft">
              {/* Y-Axis Scale Ticks (even intervals) */}
              <div
                aria-hidden="true"
                data-testid="trend-chart-yaxis"
                className="h-full pb-7 flex flex-col justify-between text-[11px] text-ink-subtle tabular-nums pr-1 select-none"
              >
                <span>{yAxisMax}</span>
                <span>{yAxisMax / 2}</span>
                <span>0</span>
              </div>

              {/* Plot Area + Gridlines (seamless column hit targets + X-coordinate nearest-category mapping) */}
              <div
                ref={chartPlotRef}
                data-testid="trend-chart-plot"
                onMouseMove={(e) => handlePlotPointerMove(e.clientX)}
                onPointerMove={(e) => handlePlotPointerMove(e.clientX)}
                onMouseLeave={() => setHoveredMonthKey(null)}
                className="relative flex-1 h-full flex items-end justify-between gap-0"
              >
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 bottom-7 flex flex-col justify-between">
                  <div className="border-b border-dashed border-border-soft" />
                  <div className="border-b border-dashed border-border-soft" />
                  <div className="border-b border-dashed border-border-soft" />
                </div>

                {monthlyTrend.map((bucket, idx) => {
                  const isHighlighted = hoveredMonthKey ? hoveredMonthKey === bucket.key : bucket.isLatest;
                  return (
                    <button
                      key={bucket.key}
                      type="button"
                      onMouseEnter={() => setHoveredMonthKey(bucket.key)}
                      onFocus={() => setHoveredMonthKey(bucket.key)}
                      onBlur={() => setHoveredMonthKey(null)}
                      className="relative z-10 flex-1 px-1 sm:px-2 flex flex-col items-center gap-1.5 h-full justify-end cursor-pointer focus-visible:outline-none"
                      aria-label={`${bucket.label}: ${bucket.count} pengajuan`}
                    >
                      <span
                        className={`text-[11px] font-semibold tabular-nums transition-colors ${
                          isHighlighted
                            ? 'px-2 py-0.5 rounded bg-primary text-canvas'
                            : 'text-ink-muted'
                        }`}
                      >
                        {bucket.count}
                      </span>
                      <div className="w-full max-w-11 h-28 flex items-end justify-center">
                        <motion.div
                          initial={prefersReduced ? false : { scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{
                            duration: 0.42,
                            delay: prefersReduced ? 0 : 0.1 + idx * 0.05,
                            ease: MOTION_EASE,
                          }}
                          style={{ height: `${bucket.heightPct}%`, transformOrigin: 'bottom' }}
                          className={`w-full rounded-t-md transition-colors ${
                            bucket.count === 0
                              ? 'bg-[#25231E]'
                              : isHighlighted
                                ? 'bg-linear-to-b from-[#DFC795] to-[#A6834B]'
                                : 'bg-[#453E34]'
                          }`}
                        />
                      </div>
                      <span
                        className={`text-xs pb-1.5 transition-colors ${
                          isHighlighted ? 'font-medium text-ink' : 'text-ink-muted'
                        }`}
                      >
                        {bucket.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-3 px-4 sm:px-5 py-2.5 bg-surface-soft border-t border-border-soft flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
            <span>
              Puncak periode:{' '}
              <strong className="font-medium text-ink tabular-nums">
                {peakMonth ? `${peakMonth.label} (${peakMonth.count} pengajuan)` : '—'}
              </strong>
            </span>
            <span
              className="tabular-nums"
              title={`Rasio disetujui dari pengajuan berkeputusan final (${stats.approved} dari ${completedCount})`}
            >
              Tingkat persetujuan (final):{' '}
              <strong className="font-medium text-ink">
                {stats.approvalRate}% ({stats.approved}/{completedCount})
              </strong>
            </span>
          </div>
        </GlassCard>

        <GlassCard stagger variant="elevated" padding="none" className="lg:col-span-5 flex flex-col justify-between overflow-hidden">
          <div className="p-4 sm:p-5 pb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Layers className="w-4 h-4 text-primary-deep shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="font-display text-sm sm:text-base font-medium text-ink">
                Distribusi status
              </h2>
            </div>
            <span className="text-[11px] text-ink-subtle tabular-nums shrink-0">
              dari {stats.total} total
            </span>
          </div>

          <div className="px-4 sm:px-5 py-2 flex flex-col sm:flex-row items-center gap-4 my-auto">
            <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle
                  cx="60"
                  cy="60"
                  r={donutRadius}
                  fill="none"
                  stroke="var(--color-border-soft)"
                  strokeWidth="15"
                />
                {donutSegments.map((seg) =>
                  seg.count > 0 ? (
                    <circle
                      key={seg.label}
                      cx="60"
                      cy="60"
                      r={donutRadius}
                      fill="none"
                      stroke={seg.colorVar}
                      strokeWidth="15"
                      strokeDasharray={`${seg.len} ${donutCircumference - seg.len}`}
                      strokeDashoffset={-seg.offset}
                      className="transition-[stroke-dasharray,stroke-dashoffset] duration-500 ease-out"
                    />
                  ) : null,
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center" aria-hidden="true">
                <span className="font-display text-xl font-semibold text-ink leading-none tabular-nums">
                  {formatInteger(stats.total)}
                </span>
                <span className="text-[11px] text-ink-muted mt-0.5">Dokumen</span>
              </div>
            </div>

            <ul className="flex-1 w-full space-y-2.5 text-xs">
              {statusBreakdown.map((item) => (
                <li key={item.label} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-ink">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${item.dotClass}`} aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="text-ink-muted tabular-nums whitespace-nowrap">
                    <strong className="font-medium text-ink">{item.count}</strong> ({item.pct}%)
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="px-4 sm:px-5 py-2.5 bg-surface-soft border-t border-border-soft flex items-center justify-between text-xs text-ink-muted">
            <span>Penyelesaian final</span>
            <span className="font-medium text-ink tabular-nums">
              {completedCount}/{stats.total} ({completionPct}%)
            </span>
          </div>
        </GlassCard>
      </StaggerContainer>

      {/* 4. Compact Horizontal Approval Workflow Strip */}
      <GlassCard stagger variant="elevated" padding="none" className="p-4 sm:p-5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="xl:w-64 shrink-0 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm sm:text-base font-medium text-ink">
                Alur persetujuan bertingkat
              </h2>
              <span className="px-2 py-0.5 rounded-md bg-powder border border-[#5E4B2C]/65 text-primary-deep text-[11px] font-medium tabular-nums shrink-0">
                {simPreview.steps.length} tingkat
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="dash-sim-amount" className="text-xs text-ink-muted">
                Simulasi nominal
              </label>
              <span className="px-2 py-0.5 rounded bg-surface-soft border border-border-soft font-display font-medium text-xs text-ink tabular-nums">
                {formatRupiahSpaced(simAmount)}
              </span>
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
                background: `linear-gradient(to right, var(--color-primary) 0%, var(--color-primary) ${sliderPercent}%, var(--color-border-soft) ${sliderPercent}%, var(--color-border-soft) 100%)`,
              }}
            />
          </div>

          <div className="flex-1 min-w-0 rounded-lg bg-surface-soft border border-border-soft px-3.5 py-3">
            <ApprovalFlowStepper steps={simPreview.steps} compact />
          </div>

          <div className="shrink-0">
            <Link
              to={`/simulator-jalur?nominal=${simAmount}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface-soft hover:bg-surface-hover border border-border-soft text-xs font-medium text-ink transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.75} />
              <span>Buka simulator</span>
              <ExternalLink className="w-3 h-3 text-ink-subtle" strokeWidth={1.75} />
            </Link>
          </div>
        </div>
      </GlassCard>

      {/* 5. Recent Submissions Table + Recent Audit Ledger */}
      <StaggerContainer className="grid grid-cols-1 xl:grid-cols-12 gap-3.5" staggerDelay={0.075}>
        <GlassCard stagger variant="elevated" padding="none" className="xl:col-span-8 h-full flex flex-col overflow-hidden">
          <div className="p-4 sm:p-5 pb-3 flex items-baseline justify-between gap-3">
            <div>
              <h2 className="font-display text-sm sm:text-base font-medium text-ink">
                Pengajuan terbaru
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Daftar dokumen terkini beserta approver dan status persetujuan
              </p>
            </div>
            <Link
              to="/pengajuan-saya"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary-deep hover:underline shrink-0"
            >
              Lihat semua
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </Link>
          </div>

          {/* Mobile-friendly card list */}
          <div className="md:hidden divide-y divide-border-soft flex-1">
            {recentSubmissions.map((sub) => {
              const currentStep = getCurrentApproverStep(sub);
              const approverLabel = currentStep
                ? currentStep.roleLabel
                : sub.status === 'Approved'
                  ? 'Selesai disetujui'
                  : sub.status === 'Rejected'
                    ? 'Ditolak'
                    : '';

              return (
                <div key={`m-${sub.id}`} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/pengajuan/${sub.id}`}
                        className="font-medium text-xs text-primary-deep hover:underline tabular-nums"
                      >
                        {sub.submissionNumber}
                      </Link>
                      <Link
                        to={`/pengajuan/${sub.id}`}
                        className="block font-medium text-sm text-ink hover:text-primary-deep leading-snug mt-0.5"
                      >
                        {sub.title}
                      </Link>
                    </div>
                    <StatusBadge status={sub.status} size="xs" />
                  </div>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    {sub.applicantName} · {sub.unitName}
                    {approverLabel ? ` · ${approverLabel}` : ''}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="font-medium text-sm text-ink tabular-nums">
                      {formatRupiah(sub.amount)}
                    </span>
                    <Link
                      to={`/pengajuan/${sub.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary-deep hover:underline"
                    >
                      Detail
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop & tablet table */}
          <div className="hidden md:block overflow-x-auto w-full flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-soft border-y border-border-soft text-xs font-medium text-ink-subtle">
                  <th className="py-2.5 pl-4 sm:pl-5 pr-2 whitespace-nowrap">No. pengajuan</th>
                  <th className="py-2.5 px-2">Judul & Konteks</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">Nominal</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">Status</th>
                  <th className="py-2.5 pl-2 pr-4 sm:pr-5 text-right whitespace-nowrap hidden lg:table-cell">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-soft text-xs sm:text-sm">
                {recentSubmissions.map((sub) => {
                  const currentStep = getCurrentApproverStep(sub);
                  const approverLabel = currentStep
                    ? currentStep.roleLabel
                    : sub.status === 'Approved'
                      ? 'Selesai disetujui'
                      : sub.status === 'Rejected'
                        ? 'Ditolak'
                        : '';

                  return (
                    <tr
                      key={sub.id}
                      className="group hover:bg-surface-hover focus-within:bg-surface-hover transition-colors"
                    >
                      <td className="py-2.5 pl-4 sm:pl-5 pr-2 whitespace-nowrap align-middle">
                        <Link
                          to={`/pengajuan/${sub.id}`}
                          className="font-medium text-xs text-primary-deep group-hover:underline tabular-nums"
                        >
                          {sub.submissionNumber}
                        </Link>
                      </td>
                      <td className="py-2.5 px-2 max-w-44 sm:max-w-56 md:max-w-52 lg:max-w-72 align-middle">
                        <Link
                          to={`/pengajuan/${sub.id}`}
                          className="font-medium text-xs sm:text-sm text-ink group-hover:text-primary-deep truncate block"
                        >
                          {sub.title}
                        </Link>
                        <div className="text-[11px] text-ink-muted mt-0.5 truncate">
                          {sub.applicantName} · {sub.unitName}
                          {approverLabel ? ` · ${approverLabel}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap font-medium text-xs sm:text-sm text-ink tabular-nums align-middle">
                        {formatRupiah(sub.amount)}
                      </td>
                      <td className="py-2.5 px-2 pr-4 lg:pr-2 text-right whitespace-nowrap align-middle">
                        <StatusBadge status={sub.status} size="xs" />
                      </td>
                      <td className="py-2.5 pl-2 pr-4 sm:pr-5 text-right whitespace-nowrap align-middle hidden lg:table-cell">
                        <Link
                          to={`/pengajuan/${sub.id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-primary-deep hover:underline"
                        >
                          Detail
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </GlassCard>

        <GlassCard stagger variant="elevated" padding="none" className="xl:col-span-4 h-full flex flex-col justify-between overflow-hidden">
          <div className="p-4 sm:p-5 pb-3 flex items-baseline justify-between gap-3">
            <div>
              <h2 className="font-display text-sm sm:text-base font-medium text-ink">
                Aktivitas terbaru
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">Jejak keputusan dan audit</p>
            </div>
            <Link
              to="/riwayat-persetujuan"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary-deep hover:underline shrink-0"
            >
              Riwayat
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </Link>
          </div>

          <ol className="relative space-y-3.5 flex-1 px-4 sm:px-5 pb-3.5">
            {recentActivities.map((log, idx) => {
              const isLast = idx === recentActivities.length - 1;
              const dotClass =
                log.action === 'APPROVED_FINAL' || log.action === 'APPROVED_STEP'
                  ? 'bg-success'
                  : log.action === 'REJECTED'
                    ? 'bg-danger'
                    : log.action === 'CANCELLED'
                      ? 'bg-ink-subtle'
                      : 'bg-primary';

              return (
                <li key={log.id} className="relative flex gap-3">
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className="absolute left-1.25 top-4 -bottom-3.5 w-px bg-border-soft"
                    />
                  )}
                  <span
                    className={`mt-1.5 w-2.5 h-2.5 rounded-full shrink-0 ${dotClass}`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1 pb-0.5">
                    <Link
                      to={`/pengajuan/${log.submissionId}`}
                      className="text-xs sm:text-sm font-medium text-ink hover:text-primary-deep leading-snug block"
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
                    <p className="text-[11px] text-ink-subtle mt-0.5 tabular-nums">
                      {log.actorName} · {formatDateTimeID(log.timestamp)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="px-4 sm:px-5 py-2.5 bg-surface-soft border-t border-border-soft flex items-center justify-between gap-2 text-xs">
            <span className="text-ink-muted">
              Total tercatat: <strong className="font-medium text-ink tabular-nums">{auditLogs.length}</strong> audit
            </span>
            <Link
              to="/audit-trail"
              className="inline-flex items-center gap-1 font-medium text-primary-deep hover:underline"
            >
              Audit trail
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </Link>
          </div>
        </GlassCard>
      </StaggerContainer>

      {/* 7. Innovation, Benefit & Feasibility Positioning (Demo Showcase) */}
      <StaggerItem>
        <GovernanceInnovationSection />
      </StaggerItem>
    </PageTransition>
  );
}
