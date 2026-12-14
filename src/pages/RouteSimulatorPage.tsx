import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FilePlus2,
  Info,
  RotateCcw,
  SlidersHorizontal,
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
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-lavender/80 text-[#5B4BB8] text-xs font-semibold mb-2">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Simulasi Real-Time Tanpa Mengubah Data Asli</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#25354C] tracking-tight">
            Simulator Jalur Persetujuan
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Ubah nominal pengajuan untuk melihat bagaimana JENJARA Routing Engine menentukan jenjang
            persetujuan secara otomatis.
          </p>
        </div>

        <LinkButton
          to={`/pengajuan-saya/baru?nominal=${Math.max(1_000, amount || 1_000)}`}
          variant="primary"
          size="lg"
          leftIcon={<FilePlus2 className="w-4 h-4" />}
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
                  className="text-sm font-bold text-[#25354C]"
                >
                  Nominal Pengajuan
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
                  className="glass-input w-full h-12 pl-12 pr-4 rounded-2xl font-display text-lg font-extrabold text-[#25354C]"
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
                    background: `linear-gradient(to right, #509FEB 0%, #78BDF5 ${sliderPct}%, #DCEEFF ${sliderPct}%, #DCEEFF 100%)`,
                  }}
                />
                <div className="flex items-center justify-between text-xs font-medium text-[#70829A]">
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

              {/* Preset Test Buttons matching Section 17.1 */}
              <div className="space-y-2 pt-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
                  Nominal Uji Cepat
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRESETS.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => setAmount(p.value)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        amount === p.value
                          ? 'bg-powder text-[#2166B3] border-primary'
                          : 'bg-white/80 text-[#4A5A71] border-powder hover:bg-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Aturan Contoh Info Box */}
            <div className="rounded-2xl bg-[#F4F9FF] border border-[#D4E6FA] p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#2166B3]">
                <Info className="w-4 h-4" />
                Aturan Contoh (Konfigurasi Demo)
              </div>
              <ul className="text-xs text-[#4E6178] space-y-1.5 leading-relaxed">
                <li>
                  • <strong>&lt; Rp1.000.000</strong> → Kepala Unit
                </li>
                <li>
                  • <strong>Rp1.000.000 – &lt; Rp5.000.000</strong> → Kepala Unit → Manajer
                </li>
                <li>
                  • <strong>≥ Rp5.000.000</strong> → Kepala Unit → Manajer → Direktur
                </li>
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
                  <h2 className="font-display text-lg font-bold text-[#25354C]">
                    Jalur Persetujuan yang Dihasilkan
                  </h2>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Untuk nominal <strong>{formatRupiahSpaced(Math.max(1000, amount))}</strong>
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-powder text-[#2166B3] text-xs font-bold">
                  {result.steps.length} Tingkat Persetujuan
                </span>
              </div>

              <div className="rounded-3xl bg-linear-to-br from-[#F4F9FF] via-white/90 to-[#F3F0FF] border border-powder p-6">
                <ApprovalFlowStepper steps={result.steps} />
              </div>

              {/* Detailed Step Breakdown */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {result.steps.map((st) => (
                  <div
                    key={st.id}
                    className="rounded-2xl bg-white/85 border border-[#E1EEFC] p-3.5 space-y-1"
                  >
                    <div className="text-[11px] font-bold text-primary-deep">
                      Tahap {st.stepOrder}
                    </div>
                    <div className="text-sm font-bold text-[#25354C]">{st.roleLabel}</div>
                    <div className="text-xs text-ink-muted">{st.approverName}</div>
                    <div className="text-[11px] text-ink-subtle pt-1">{st.subtitle}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Result Summary Banner */}
            <div className="rounded-2xl bg-linear-to-r from-[#EBF5FF] via-[#F2F6FF] to-[#EFEBFF] border border-[#C6E1FA] p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-white text-primary-deep flex items-center justify-center shrink-0 shadow-xs">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-[#25354C]">
                  Hasil: {result.steps.length} tingkat persetujuan — {result.rule.name}
                </div>
                <p className="text-xs text-[#4E6178] mt-1 leading-relaxed">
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
