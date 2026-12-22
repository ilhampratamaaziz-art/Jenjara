import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Loader2 } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { MOTION_EASE } from '../../motion';
import { useTheme } from '../../core/theme/themeContext';
import { DayNightBackdrop } from '../theme/DayNightBackdrop';
import { BRAND_EMBLEM_LAYOUT_ID, BrandLogoMark } from '../ui/BrandLogo';

interface FirstEntryIntroProps {
  /** Called to initialize the app session (Demo Mode or Production entry). Throws on failure. */
  onInitializeAndEnter: () => Promise<void> | void;
  /** Optional hint to warm the workspace chunk on hover/focus before clicking Masuk. */
  onPrefetchWorkspace?: () => void;
}

/**
 * First-Entry Cinematic Intro Screen (shown once per browser session).
 * Flow on click "Masuk":
 *   1. Initialize Demo Mode (or transition into Production gate).
 *   2. Phase A (280ms): Dim focus + soft emerald activation glow & pulse around logo.
 *   3. Phase B/C (720ms+): Unmount Intro -> shared-element Logo flies continuously
 *      into Sidebar top-left -> Energy burst -> Dashboard reveals in staggered sequence.
 */
export function FirstEntryIntro({
  onInitializeAndEnter,
  onPrefetchWorkspace,
}: FirstEntryIntroProps) {
  const prefersReduced = useReducedMotion();
  const { hasManagedBackdrop } = useTheme();
  const [activating, setActivating] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleEnterClick = () => {
    if (activating || completedRef.current) return;
    setInitError(null);

    if (prefersReduced) {
      try {
        completedRef.current = true;
        void Promise.resolve(onInitializeAndEnter()).catch((err: unknown) => {
          completedRef.current = false;
          setInitError(
            err instanceof Error && err.message
              ? err.message
              : 'Gagal menginisialisasi ruang kerja. Silakan coba lagi.',
          );
        });
      } catch (err) {
        completedRef.current = false;
        setInitError(
          err instanceof Error && err.message
            ? err.message
            : 'Gagal menginisialisasi ruang kerja. Silakan coba lagi.',
        );
      }
      return;
    }

    // Phase A: Play crisp 280ms emerald Logo Activation glow while triggering initialization
    setActivating(true);
    timerRef.current = window.setTimeout(() => {
      try {
        const res = onInitializeAndEnter();
        if (res && typeof (res as Promise<void>).catch === 'function') {
          (res as Promise<void>).catch((err: unknown) => {
            setActivating(false);
            setInitError(
              err instanceof Error && err.message
                ? err.message
                : 'Gagal menginisialisasi ruang kerja. Silakan coba lagi.',
            );
          });
        } else {
          completedRef.current = true;
        }
      } catch (err) {
        setActivating(false);
        setInitError(
          err instanceof Error && err.message
            ? err.message
            : 'Gagal menginisialisasi ruang kerja. Silakan coba lagi.',
        );
      }
    }, 290);
  };

  return (
    <div
      data-testid="first-entry-intro"
      data-activating={activating ? 'true' : 'false'}
      className="relative min-h-screen w-full flex flex-col items-center justify-center p-6 overflow-hidden"
    >
      {!hasManagedBackdrop && <DayNightBackdrop />}

      {/* Restrained focal scrim during Phase A Logo Activation */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-1 transition-opacity duration-300 ease-out ${
          activating
            ? 'bg-black/45'
            : 'bg-transparent'
        }`}
      />

      <main className="relative z-10 flex flex-col items-center text-center max-w-sm sm:max-w-[420px] w-full px-4">
        <motion.div
          initial={prefersReduced ? { opacity: 1 } : { opacity: 0, scale: 0.98, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: prefersReduced ? 0.12 : 0.28, ease: MOTION_EASE }}
          className="w-full rounded-2xl glass-card-elevated p-8 sm:p-9 flex flex-col items-center gap-6"
        >
          <div className="relative flex items-center justify-center">
            {activating && !prefersReduced && (
              <motion.span
                aria-hidden="true"
                data-testid="logo-activation-glow"
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: [0.92, 1.18], opacity: [0.65, 0] }}
                transition={{ duration: 0.3, ease: MOTION_EASE }}
                className="pointer-events-none absolute -inset-2.5 rounded-2xl border border-[#D6BD8A]/70"
              />
            )}
            <div className="p-4 rounded-2xl bg-surface-soft border border-border-soft shadow-[inset_0_1px_0_rgba(214,189,138,0.08)] flex items-center justify-center">
              <BrandLogoMark
                sizePx={64}
                layoutId={prefersReduced ? undefined : BRAND_EMBLEM_LAYOUT_ID}
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <h1 className="font-display text-2xl sm:text-[26px] font-semibold tracking-[0.08em] text-ink leading-none">
              JENJARA
            </h1>
            <div className="w-10 h-px bg-[#C5A46D]/60 mx-auto" aria-hidden="true" />
            <p className="text-xs sm:text-[13px] font-medium text-primary-deep leading-snug">
              Sistem Persetujuan Organisasi
            </p>
            <p className="text-xs text-ink-muted leading-relaxed max-w-[32ch] mx-auto">
              Kelola pengajuan, proses persetujuan bertingkat, delegasi wewenang, dan riwayat aktivitas organisasi dalam satu sistem terintegrasi.
            </p>
          </div>

          {initError && (
            <div
              role="alert"
              className="w-full flex items-start gap-2 rounded-lg bg-[#2A1717] border border-[#5C2B2A] px-3.5 py-2.5 text-xs text-danger-deep text-left"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{initError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleEnterClick}
            onPointerEnter={onPrefetchWorkspace}
            onFocus={onPrefetchWorkspace}
            disabled={activating}
            aria-busy={activating}
            className="w-full inline-flex items-center justify-center gap-2 min-h-12 px-6 py-3 rounded-xl bg-linear-to-b from-[#D6BD8A] to-[#B89459] hover:from-[#E0CA9B] hover:to-[#C5A46D] text-[#101010] font-display font-semibold text-sm border border-[#E6D0A3]/35 shadow-sm transition-[transform,background-color] duration-150 active:scale-[0.98] disabled:pointer-events-none cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-[#1E1D1A]"
          >
            {activating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Memuat...</span>
              </>
            ) : (
              <>
                <span>{initError ? 'Coba Lagi' : 'Masuk'}</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </>
            )}
          </button>
        </motion.div>
      </main>
    </div>
  );
}
