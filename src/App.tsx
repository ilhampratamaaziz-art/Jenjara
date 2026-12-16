import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { LayoutGroup, MotionConfig } from 'framer-motion';
import { BrowserRouter } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { FirstEntryIntro } from './components/intro/FirstEntryIntro';
import { markIntroSeenFlag, readIntroSeenFlag } from './components/intro/introStorage';
import { BrandLogo } from './components/ui/BrandLogo';
import { GlassCard } from './components/ui/GlassCard';
import { resolveAppMode } from './core/appMode';
import { ThemeProvider } from './core/theme/ThemeProvider';
import { InitialLoadProvider } from './motion';

const LazyProductionApp = lazy(() => import('./ProductionApp'));
const LazyDemoWorkspace = lazy(() => import('./DemoWorkspace'));

const DEMO_ENTRY_SESSION_KEY = 'jenjara_demo_entry_v1';

function WorkspaceFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <GlassCard variant="elevated" padding="lg" className="text-center space-y-3">
        <div className="flex justify-center">
          <BrandLogo size="md" />
        </div>
        <p className="text-sm font-medium text-ink-muted">Memuat ruang kerja...</p>
      </GlassCard>
    </div>
  );
}

export function App() {
  const appMode = resolveAppMode();
  const [demoOverride, setDemoOverride] = useState<boolean>(() => {
    try {
      if (typeof window === 'undefined') return false;
      return window.sessionStorage.getItem(DEMO_ENTRY_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [introSeen, setIntroSeen] = useState<boolean>(() => readIntroSeenFlag());
  const [freshIntroEntry, setFreshIntroEntry] = useState<boolean>(false);

  // Calmly prefetch DemoWorkspace chunk during idle time while on Intro (Demo Mode only).
  // Never eagerly loads ProductionApp or Supabase SDK.
  useEffect(() => {
    if (introSeen || appMode.mode !== 'demo') return;
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(() => void import('./DemoWorkspace'), { timeout: 4500 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(() => void import('./DemoWorkspace'), 2500);
    return () => window.clearTimeout(timer);
  }, [introSeen, appMode.mode]);

  const handlePrefetchWorkspace = useCallback(() => {
    const isDemoTarget = appMode.mode === 'demo' || demoOverride;
    if (isDemoTarget) {
      void import('./DemoWorkspace');
    } else if (appMode.mode === 'production') {
      void import('./ProductionApp');
    }
  }, [appMode.mode, demoOverride]);

  const handleEnterDemo = useCallback(async () => {
    const { useWorkspaceStore } = await import('./store/useWorkspaceStore');
    const store = useWorkspaceStore.getState();
    store.resetDemoEntryPersona();
    const activeUser = useWorkspaceStore.getState().getActiveUser();
    if (!activeUser) {
      throw new Error('Gagal menyiapkan sesi demonstrasi.');
    }
    markIntroSeenFlag();
    try {
      window.sessionStorage.setItem(DEMO_ENTRY_SESSION_KEY, '1');
    } catch {
      // Ignore storage errors in restricted browsing contexts.
    }
    setFreshIntroEntry(true);
    setIntroSeen(true);
    setDemoOverride(true);
  }, []);

  const handleEnterProductionIntro = useCallback(() => {
    markIntroSeenFlag();
    setFreshIntroEntry(true);
    setIntroSeen(true);
  }, []);

  const renderWorkspace = () => {
    if (!introSeen) {
      const isDemoTarget = appMode.mode === 'demo' || demoOverride;
      return (
        <FirstEntryIntro
          onInitializeAndEnter={isDemoTarget ? handleEnterDemo : handleEnterProductionIntro}
          onPrefetchWorkspace={handlePrefetchWorkspace}
        />
      );
    }

    if (appMode.mode === 'production_misconfigured' && !demoOverride) {
      return (
        <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
          <div className="w-full max-w-lg">
            <GlassCard variant="elevated" padding="lg" className="text-center space-y-4">
              <div className="flex justify-center">
                <BrandLogo size="md" />
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#FFF3F5] text-danger-deep flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" aria-hidden="true" />
              </div>
              <h1 className="font-display text-xl font-bold text-[#25354C]">
                Konfigurasi Production Mode Tidak Lengkap
              </h1>
              <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                {appMode.configError} Aplikasi tidak akan berpindah diam-diam ke Demo Mode.
              </p>
            </GlassCard>
          </div>
        </div>
      );
    }

    if (appMode.mode === 'production' && !demoOverride) {
      return (
        <BrowserRouter>
          <InitialLoadProvider forceReveal={freshIntroEntry}>
            <Suspense fallback={<WorkspaceFallback />}>
              <LazyProductionApp onTryDemo={handleEnterDemo} />
            </Suspense>
          </InitialLoadProvider>
        </BrowserRouter>
      );
    }

    return (
      <Suspense fallback={<WorkspaceFallback />}>
        <LazyDemoWorkspace freshIntroEntry={freshIntroEntry} />
      </Suspense>
    );
  };

  return (
    <ThemeProvider withBackdrop>
      <MotionConfig reducedMotion="user">
        <LayoutGroup id="jenjara-brand-shell">{renderWorkspace()}</LayoutGroup>
      </MotionConfig>
    </ThemeProvider>
  );
}

export default App;
