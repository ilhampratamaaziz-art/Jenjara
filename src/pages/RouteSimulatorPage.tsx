import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FilePlus2,
  Info,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { formatRupiah, formatRupiahSpaced } from '../core/formatters';
import { generateApprovalRoute } from '../core/routingEngine';
import { PageTransition, StaggerContainer, StaggerItem } from '../motion';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { ApprovalFlowStepper } from '../components/ui/ApprovalFlowStepper';
import { LinkButton } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';

const MIN_SIM = 100_000;
const MAX_SIM = 15_000_000;

const PRESETS = [
  { label: 'Rp500.000', value: 500_000 },
  { label: 'Rp999.999', value: 999_999 },
  { label: 'Rp1.000.000', value: 1_000_000 },
  { label: 'Rp3.000.000', value: 3_000_000 },
  { label: 'Rp4.999.999', value: 4_999_999 },
  { label: 'Rp5.000.000', value: 5_000_000 },
  { label: 'Rp7.500.000', value: 7_500_000 },
];

export function RouteSimulatorPage() {
  const [searchParams] = useSearchParams();
  const initialParam = Number(searchParams.get('nominal'));
  const rules = useWorkspaceStore((s) => s.rules);

  const [amount, setAmount] = useState<number>(
    Number.isFinite(initialParam) && initialParam >= MIN_SIM
      ? Math.min(MAX_SIM, initialParam)
      : 7_500_000,
  );

  const clampedForSlider = Math.min(MAX_SIM, Math.max(MIN_SIM, amount));
  const sliderPct = ((clampedForSlider - MIN_SIM) / (MAX_SIM - MIN_SIM)) * 100;

  const result = useMemo(() => {
    const safeAmount = Math.max(1_000, amount || 1_000);
    return generateApprovalRoute(safeAmount, {
      rules,
      asDraft: false,
      idPrefix: 'standalone-sim',
    });
  }, [amount, rules]);

  return (
    <PageTransition className="space-y-6">
      {/* 1. Heading */}
      <StaggerItem className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-medium text-ink leading-tight">
            Simulator Jalur Persetujuan
          </h1>
          <p className="text-sm text-ink-muted mt-1 leading-relaxed">
            Uji penentuan jenjang berdasarkan nominal tanpa mengubah data.
          </p>
        </div>

        <LinkButton
          to={`/pengajuan-saya/baru?nominal=${Math.max(1_000, amount || 1_000)}`}
          variant="primary"
          size="md"
          leftIcon={<FilePlus2 className="w-4 h-4" strokeWidth={1.75} />}
        >
          Buat Pengajuan dengan Nominal Ini
        </LinkButton>
      </StaggerItem>

      {/* 2. Interactive Controls + Live Visualization */}
      <StaggerContainer className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch" staggerDelay={0.08}>
        {/* Left: Input & Slider */}
        <StaggerItem className="lg:col-span-5">
          <GlassCard variant="elevated" padding="lg" className="h-full flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="sim-nominal-input"
                  className="text-sm font-medium text-ink"
                >
                  Nominal pengajuan
                </label>
                <button
                  type="button"
                  onClick={() => setAmount(7_500_000)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted hover:text-primary-deep cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset
                </button>
              </div>

              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-base font-bold text-ink-muted">
                  Rp
                </span>
                <input
                  id="sim-nominal-input"
                  type="text"
                  inputMode="numeric"
                  value={amount > 0 ? new Intl.NumberFormat('id-ID').format(amount) : ''}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^\d]/g, '');
                    const parsed = raw ? Number.parseInt(raw, 10) : 0;
                    setAmount(Math.min(1_000_000_000, parsed));
                  }}
                  className="glass-input w-full h-12 pl-12 pr-4 rounded-xl font-display text-lg font-medium text-ink tabular-nums"
                />
              </div>

              <div className="space-y-2 pt-2">
                <input
                  id="sim-nominal-range"
                  name="simNominalRange"
                  type="range"
                  min={MIN_SIM}
                  max={MAX_SIM}
                  step={50_000}
                  value={clampedForSlider}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  aria-label="Slider nominal simulasi jalur"
                  className="jenjara-slider w-full"
                  style={{
                    background: `linear-gradient(to right, var(--color-primary) 0%, var(--color-primary) ${sliderPct}%, var(--color-border-soft) ${sliderPct}%, var(--color-border-soft) 100%)`,
                  }}
                />
                <div className="flex items-center justify-between text-xs font-medium text-ink-muted tabular-nums">
                  <button
                    type="button"
                    onClick={() => setAmount(MIN_SIM)}
                    className="hover:text-primary-deep cursor-pointer"
                  >
                    Min: {formatRupiah(MIN_SIM)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAmount(MAX_SIM)}
                    className="hover:text-primary-deep cursor-pointer"
                  >
                    Maks: {formatRupiah(MAX_SIM)}
                  </button>
                </div>
              </div>

              {/* Preset Test Buttons */}
              <div className="space-y-2 pt-2">
                <div className="text-xs font-medium text-ink-subtle">
                  Nominal uji cepat
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRESETS.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => setAmount(p.value)}
                      className={`min-h-10 sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer tabular-nums ${
                        amount === p.value
                          ? 'bg-powder text-primary-deep border-primary'
                          : 'bg-surface-soft text-ink-muted border-border-soft hover:bg-surface-hover hover:text-ink'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Active Rules Info Box */}
            <div className="rounded-xl bg-surface-soft border border-border-soft p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
                <Info className="w-4 h-4 text-ink-muted" strokeWidth={1.75} />
                Aturan aktif (sesuai tata kelola)
              </div>
              <ul className="text-xs text-ink-muted space-y-1.5 leading-relaxed tabular-nums">
                {rules.map((rule) => {
                  const rangeLabel =
                    rule.maxAmount === null
                      ? `≥ ${formatRupiah(rule.minAmount)}`
                      : rule.minAmount === 0
                        ? `< ${formatRupiah(rule.maxAmount)}`
                        : `${formatRupiah(rule.minAmount)} – < ${formatRupiah(rule.maxAmount)}`;
                  return (
                    <li key={rule.id}>
                      • <strong>{rangeLabel}</strong> →{' '}
                      {rule.steps.map((s) => s.label).join(' → ')}
                      {rule.version && rule.version > 1 ? ` (v${rule.version})` : ''}
                    </li>
                  );
                })}
              </ul>
            </div>
          </GlassCard>
        </StaggerItem>

        {/* Right: Generated Route Visual + Result Banner */}
        <StaggerItem className="lg:col-span-7">
          <GlassCard variant="elevated" padding="lg" className="h-full flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h2 className="font-display text-lg font-medium text-ink">
                    Jalur persetujuan yang dihasilkan
                  </h2>
                  <p className="text-xs text-ink-muted mt-0.5 tabular-nums">
                    Untuk nominal <strong className="font-medium text-ink">{formatRupiahSpaced(Math.max(1000, amount))}</strong>
                  </p>
                </div>
                <span className="px-3 py-1 rounded-lg bg-powder text-primary-deep text-xs font-medium tabular-nums">
                  {result.steps.length} tingkat persetujuan
                </span>
              </div>

              <div className="rounded-xl glass-subtle p-4 sm:p-5">
                <ApprovalFlowStepper steps={result.steps} />
              </div>

              {/* Detailed Step Breakdown */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {result.steps.map((st) => (
                  <div
                    key={st.id}
                    className="rounded-xl bg-surface-soft border border-border-soft p-3.5 space-y-1"
                  >
                    <div className="text-xs font-medium text-primary-deep tabular-nums">
                      Tahap {st.stepOrder}
                    </div>
                    <div className="text-sm font-medium text-ink">{st.roleLabel}</div>
                    <div className="text-xs text-ink-muted">{st.approverName}</div>
                    <div className="text-[11px] text-ink-subtle pt-1">{st.subtitle}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Result Summary Banner */}
            <div className="rounded-xl bg-surface-soft border border-border-soft p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-surface border border-border-soft text-primary-deep flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div>
                <div className="text-sm font-medium text-ink">
                  Hasil: {result.steps.length} tingkat persetujuan — {result.rule.name}
                </div>
                <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                  {result.rule.description} Simulasi ini sepenuhnya terisolasi dan tidak mengubah
                  data pengajuan yang sedang berjalan.
                </p>
              </div>
            </div>
          </GlassCard>
        </StaggerItem>
      </StaggerContainer>
    </PageTransition>
  );
}
