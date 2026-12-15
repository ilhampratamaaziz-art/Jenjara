import { lazy, Suspense, useCallback, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { AppShell } from './components/shell/AppShell';
import { BrandLogo } from './components/ui/BrandLogo';
import { GlassCard } from './components/ui/GlassCard';
import { resolveAppMode } from './core/appMode';
import { InitialLoadProvider } from './motion';
import { useWorkspaceStore } from './store/useWorkspaceStore';
import { ApprovalDetailPage } from './pages/ApprovalDetailPage';
import { ApprovalHistoryPage } from './pages/ApprovalHistoryPage';
import { ApprovalInboxPage } from './pages/ApprovalInboxPage';
import { AuditTrailPage } from './pages/AuditTrailPage';
import { CreateSubmissionPage } from './pages/CreateSubmissionPage';
import { DashboardPage } from './pages/DashboardPage';
import { DelegationsPage } from './pages/DelegationsPage';
import { DocumentationPage } from './pages/DocumentationPage';
import { GovernancePage } from './pages/GovernancePage';
import { HelpPage } from './pages/HelpPage';
import { MySubmissionsPage } from './pages/MySubmissionsPage';
import { RouteSimulatorPage } from './pages/RouteSimulatorPage';
import { SubmissionDetailPage } from './pages/SubmissionDetailPage';

const LazyProductionApp = lazy(() => import('./ProductionApp'));
const DEMO_ENTRY_SESSION_KEY = 'jenjara_demo_entry_v1';

function readDemoEntryFlag(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return window.sessionStorage.getItem(DEMO_ENTRY_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function AnimatedRoutes() {
  const location = useLocation();
  const activePersonaId = useWorkspaceStore((s) => s.activePersonaId);

  return (
    <AnimatePresence
      mode="wait"
      onExitComplete={() => {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }}
    >
      <Routes location={location} key={`${location.pathname}:${activePersonaId}`}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/pengajuan-saya" element={<MySubmissionsPage />} />
        <Route path="/pengajuan-saya/baru" element={<CreateSubmissionPage />} />
        <Route path="/pengajuan/:id" element={<SubmissionDetailPage />} />
        <Route path="/approval-inbox" element={<ApprovalInboxPage />} />
        <Route path="/approval-inbox/:id" element={<ApprovalDetailPage />} />
        <Route path="/riwayat-persetujuan" element={<ApprovalHistoryPage />} />
        <Route path="/delegasi" element={<DelegationsPage />} />
        <Route path="/governance" element={<GovernancePage />} />
        <Route path="/audit-trail" element={<AuditTrailPage />} />
        <Route path="/simulator-jalur" element={<RouteSimulatorPage />} />
        <Route path="/bantuan" element={<HelpPage />} />
        <Route path="/dokumentasi" element={<DocumentationPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
}

export function App() {
  const appMode = resolveAppMode();
  const [demoOverride, setDemoOverride] = useState<boolean>(() => readDemoEntryFlag());

  const handleEnterDemo = useCallback(() => {
    useWorkspaceStore.getState().resetDemoEntryPersona();
    try {
      window.sessionStorage.setItem(DEMO_ENTRY_SESSION_KEY, '1');
    } catch {
      // Ignore storage errors in restricted browsing contexts.
    }
    setDemoOverride(true);
  }, []);

  if (appMode.mode === 'production_misconfigured' && !demoOverride) {
    return (
      <MotionConfig reducedMotion="user">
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
      </MotionConfig>
    );
  }

  if (appMode.mode === 'production' && !demoOverride) {
    return (
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <InitialLoadProvider>
            <Suspense
              fallback={
                <div className="min-h-screen flex items-center justify-center p-6">
                  <GlassCard variant="elevated" padding="lg" className="text-center space-y-3">
                    <div className="flex justify-center">
                      <BrandLogo size="md" />
                    </div>
                    <p className="text-sm font-medium text-ink-muted">Memuat ruang kerja...</p>
                  </GlassCard>
                </div>
              }
            >
              <LazyProductionApp onTryDemo={handleEnterDemo} />
            </Suspense>
          </InitialLoadProvider>
        </BrowserRouter>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <InitialLoadProvider>
          <AppShell>
            <AnimatedRoutes />
          </AppShell>
        </InitialLoadProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}

export default App;
