import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowDown, ArrowRight, ChevronDown, ChevronUp, Compass, GitBranch, UserCheck, X } from 'lucide-react';
import {
  markDemoGuideSeenFlag,
  readDemoGuideSeenFlag,
} from '../../core/demoGuideStorage';
import { MOTION_EASE, MOTION_TIMINGS } from '../../motion';
import { Button, LinkButton } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';

const ORIENTATION_ITEMS = [
  {
    title: 'Alur Berjenjang Otomatis',
    description:
      'Jalur persetujuan (Kepala Unit, Manajer, Direktur) ditentukan otomatis dari nominal dan dikunci saat dokumen dikirim.',
    Icon: GitBranch,
  },
  {
    title: 'Fitur yang Dapat Dicoba',
    description:
      'Buat & edit draf, proses persetujuan/penolakan, delegasi wewenang, usulan aturan Maker-Checker, simulator jalur, dan audit trail.',
    Icon: Compass,
  },
  {
    title: 'Cara Ganti Persona',
    description:
      'Klik profil di kanan atas untuk berpindah peran antara Pemohon, Kepala Unit, Manajer, Direktur, dan Auditor tanpa masuk akun.',
    Icon: UserCheck,
  },
] as const;

/**
 * Non-blocking first-entry orientation banner shown once on Dashboard.
 * Uses the project's shared MOTION_EASE & stagger timing and respects prefers-reduced-motion.
 */
export function DemoOrientationBanner() {
  const prefersReduced = useReducedMotion();
  const [visible, setVisible] = useState<boolean>(() => !readDemoGuideSeenFlag());
  const [summaryExpanded, setSummaryExpanded] = useState(false);

  if (!visible) return null;

  const dismiss = () => {
    markDemoGuideSeenFlag();
    setVisible(false);
  };

  const scrollToInnovation = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById('innovation-positioning-heading');
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
    }
  };

  return (
    <motion.div
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.99 }}
      animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: prefersReduced ? 0.12 : 0.34, ease: MOTION_EASE }}
    >
      <GlassCard
        variant="elevated"
        padding="none"
        className="relative overflow-hidden p-3 sm:p-5 border-[#C5A46D]/40 bg-linear-to-br from-[#211C15]/95 via-[#181613]/95 to-[#141311]/95"
        role="region"
        aria-label="Pengenalan singkat JENJARA"
        data-testid="demo-orientation-banner"
      >
        <motion.div
          initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReduced ? 0.1 : 0.28, delay: prefersReduced ? 0 : 0.06, ease: MOTION_EASE }}
          className="flex items-start justify-between gap-2.5 sm:gap-3 mb-2.5 sm:mb-3.5"
        >
          <div className="min-w-0">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#2B2316] border border-[#C5A46D]/45 text-[11px] font-semibold text-[#D6BD8A] mb-1 sm:mb-1.5">
              Mode Simulasi Tanpa Login
            </span>
            <h2 className="font-display text-[15px] sm:text-lg font-semibold text-ink leading-snug">
              Selamat datang di JENJARA — Sistem Persetujuan Organisasi
            </h2>
            <p className="text-xs sm:text-[13px] text-ink-muted mt-1 leading-relaxed max-w-[78ch] line-clamp-2 sm:line-clamp-none">
              JENJARA menertibkan pengajuan dan persetujuan organisasi yang sebelumnya tersebar di
              chat atau berkas terpisah agar keputusan berjalan jelas, berurutan, dan mudah diaudit.
            </p>
          </div>

          <button
            type="button"
            onClick={dismiss}
            aria-label="Lewati pengenalan"
            title="Lewati"
            className="min-w-9 min-h-9 sm:min-w-10 sm:min-h-10 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </motion.div>

        <motion.div
          id="demo-orientation-details"
          initial="initial"
          animate="animate"
          variants={{
            initial: {},
            animate: {
              transition: {
                staggerChildren: prefersReduced ? 0 : MOTION_TIMINGS.staggerDelay,
                delayChildren: prefersReduced ? 0 : 0.12,
              },
            },
          }}
          className={`${summaryExpanded ? 'grid' : 'hidden sm:grid'} grid-cols-1 md:grid-cols-3 gap-2.5 mb-3 sm:mb-3.5`}
        >
          {ORIENTATION_ITEMS.map(({ title, description, Icon }) => (
            <motion.div
              key={title}
              variants={{
                initial: prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8 },
                animate: {
                  opacity: 1,
                  y: 0,
                  transition: { duration: prefersReduced ? 0.1 : 0.26, ease: MOTION_EASE },
                },
              }}
              className="rounded-xl bg-surface-soft/80 border border-border-soft px-3.5 py-2.5 space-y-1"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D6BD8A]">
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{title}</span>
              </div>
              <p className="text-[11px] text-ink-muted leading-relaxed">{description}</p>
            </motion.div>
          ))}
        </motion.div>

        <motion.div
          initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReduced ? 0.1 : 0.24, delay: prefersReduced ? 0 : 0.24, ease: MOTION_EASE }}
          className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 sm:gap-2.5 pt-2 sm:pt-2.5 border-t border-border-soft"
        >
          <div className="hidden sm:flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-subtle">
            <span>
              Anda bebas menjelajahi menu mana pun. Pengenalan ini dapat dibuka kembali melalui halaman Bantuan.
            </span>
            <a
              href="#innovation-positioning-heading"
              onClick={scrollToInnovation}
              className="inline-flex items-center gap-1 text-primary-deep hover:text-ink font-medium transition-colors"
            >
              <span>Mengapa JENJARA?</span>
              <ArrowDown className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSummaryExpanded((prev) => !prev)}
              aria-expanded={summaryExpanded}
              aria-controls="demo-orientation-details"
              className="sm:hidden min-h-9 px-2.5 py-1.5 rounded-lg bg-surface-soft border border-border-soft text-[11px] font-semibold text-primary-deep inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <span>{summaryExpanded ? 'Tutup Ringkasan' : 'Lihat Ringkasan'}</span>
              {summaryExpanded ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <Button variant="ghost" size="sm" onClick={dismiss} className="min-h-9 px-2.5 sm:px-3 text-xs">
                Lewati
              </Button>
              <LinkButton
                to="/bantuan"
                variant="primary"
                size="sm"
                onClick={dismiss}
                className="min-h-9 px-3 text-xs"
                rightIcon={<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                <span className="sm:hidden">Panduan</span>
                <span className="hidden sm:inline">Panduan &amp; Skenario Demo</span>
              </LinkButton>
            </div>
          </div>
        </motion.div>
      </GlassCard>
    </motion.div>
  );
}
