import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { MOTION_EASE } from '../../motion';
import { useTheme } from '../../core/theme/themeContext';
import { DayNightBackdrop } from '../theme/DayNightBackdrop';
import { ThemeToggle } from '../theme/ThemeToggle';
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

      {/* Atmospheric focal scrim: gently dims further during Phase A Logo Activation */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-1 transition-all duration-300 ease-out ${
          activating
            ? 'bg-slate-950/38 dark:bg-slate-950/60 backdrop-blur-[2px]'
            : 'bg-[radial-gradient(circle_at_center,rgba(240,250,255,0.42)_0%,rgba(240,250,255,0.08)_46%,transparent_72%)] dark:bg-[radial-gradient(circle_at_center,rgba(7,20,38,0.52)_0%,rgba(7,20,38,0.16)_46%,transparent_72%)]'
        }`}
      />

      {/* Discreet Day/Night toggle reachable on intro */}
      <div
        className={`fixed top-5 right-5 z-20 transition-opacity duration-200 ${
          activating ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        <ThemeToggle />
      </div>

      <main className="relative z-10 flex flex-col items-center text-center max-w-md w-full px-4">
        <motion.div
          initial={prefersReduced ? { opacity: 1 } : { opacity: 1, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: prefersReduced ? 0.12 : 0.36, ease: MOTION_EASE }}
          className="flex flex-col items-center"
        >
          {/* Logo container + Phase A Soft Emerald Activation Glow */}
          <div className="relative mb-5 flex items-center justify-center">
            {activating && !prefersReduced && (
              <>
                {/* Soft emerald activation aura */}
                <motion.span
                  aria-hidden="true"
                  data-testid="logo-activation-glow"
                  initial={{ scale: 0.78, opacity: 0 }}
                  animate={{ scale: [0.78, 1.32, 1.18], opacity: [0, 0.9, 0.75] }}
                  transition={{ duration: 0.3, ease: MOTION_EASE }}
                  className="pointer-events-none absolute -inset-5 rounded-full bg-radial from-emerald-400/55 via-emerald-300/25 to-transparent blur-md"
                />
                {/* Subtle pulsing emerald activation ring */}
                <motion.span
                  aria-hidden="true"
                  initial={{ scale: 0.92, opacity: 0 }}
                  animate={{ scale: [0.92, 1.24], opacity: [0.85, 0] }}
                  transition={{ duration: 0.3, ease: MOTION_EASE }}
                  className="pointer-events-none absolute -inset-2 rounded-3xl border-2 border-emerald-400/80"
                />
              </>
            )}

            <motion.button
              type="button"
              onClick={handleEnterClick}
              onPointerEnter={onPrefetchWorkspace}
              onFocus={onPrefetchWorkspace}
              disabled={activating}
              aria-label="Masuk ke JENJARA"
              animate={
                activating && !prefersReduced
                  ? {
                      scale: [1, 1.08, 1.04],
                      boxShadow:
                        '0 0 36px rgba(16, 185, 129, 0.65), 0 0 72px rgba(52, 211, 153, 0.38)',
                    }
                  : { scale: 1 }
              }
              whileHover={activating || prefersReduced ? undefined : { scale: 1.04 }}
              whileTap={activating || prefersReduced ? undefined : { scale: 0.96 }}
              transition={{ duration: 0.28, ease: MOTION_EASE }}
              className="p-5 rounded-3xl glass-floating cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 disabled:pointer-events-none"
            >
              <BrandLogoMark
                sizePx={72}
                layoutId={prefersReduced ? undefined : BRAND_EMBLEM_LAYOUT_ID}
                glow
              />
            </motion.button>
          </div>

          <motion.div
            animate={
              activating && !prefersReduced
                ? { opacity: 0, y: 6, scale: 0.97 }
                : { opacity: 1, y: 0, scale: 1 }
            }
            transition={{ duration: 0.2, ease: MOTION_EASE }}
            className="flex flex-col items-center"
          >
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0B2239] dark:text-white drop-shadow-[0_2px_14px_rgba(255,255,255,0.75)] dark:drop-shadow-[0_2px_20px_rgba(4,12,26,0.92)]">
              JENJARA
            </h1>

            {initError && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2 rounded-xl bg-[#FFF3F5] border border-[#FFC4CE] px-3.5 py-2.5 text-xs text-danger-deep text-left"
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
              className="mt-8 inline-flex items-center justify-center gap-2.5 min-h-12 px-9 py-3 rounded-full bg-linear-to-r from-primary to-secondary hover:from-primary-strong hover:to-cyan-600 text-white font-display font-bold text-base shadow-[0_14px_34px_-8px_rgba(14,165,233,0.65),inset_0_1px_0_rgba(255,255,255,0.45)] border border-white/40 transition-all duration-200 hover:-translate-y-0.5 active:scale-95 disabled:pointer-events-none cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2"
            >
              <span>{initError ? 'Coba Lagi' : 'Masuk'}</span>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </motion.div>
        </motion.div>
      </main>
    </div>
  );
}
