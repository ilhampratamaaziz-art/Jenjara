import { lazy, Suspense } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { AppShell } from './components/shell/AppShell';
import { BrandLogo } from './components/ui/BrandLogo';
import { GlassCard } from './components/ui/GlassCard';
import { resolveAppMode } from './core/appMode';
import { InitialLoadProvider } from './motion';
import { ApprovalDetailPage } from './pages/ApprovalDetailPage';
import { ApprovalHistoryPage } from './pages/ApprovalHistoryPage';
import { ApprovalInboxPage } from './pages/ApprovalInboxPage';
import { CreateSubmissionPage } from './pages/CreateSubmissionPage';
import { DashboardPage } from './pages/DashboardPage';
import { DocumentationPage } from './pages/DocumentationPage';
import { HelpPage } from './pages/HelpPage';
import { MySubmissionsPage } from './pages/MySubmissionsPage';
import { RouteSimulatorPage } from './pages/RouteSimulatorPage';
import { SubmissionDetailPage } from './pages/SubmissionDetailPage';

const LazyProductionApp = lazy(() => import('./ProductionApp'));

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence
      mode="wait"
      onExitComplete={() => {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }}
    >
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/pengajuan-saya" element={<MySubmissionsPage />} />
        <Route path="/pengajuan-saya/baru" element={<CreateSubmissionPage />} />
        <Route path="/pengajuan/:id" element={<SubmissionDetailPage />} />
        <Route path="/approval-inbox" element={<ApprovalInboxPage />} />
        <Route path="/approval-inbox/:id" element={<ApprovalDetailPage />} />
        <Route path="/riwayat-persetujuan" element={<ApprovalHistoryPage />} />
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

  if (appMode.mode === 'production_misconfigured') {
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

  if (appMode.mode === 'production') {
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
                    <p className="text-sm font-medium text-ink-muted">Memuat ruang kerja produksi...</p>
                  </GlassCard>
                </div>
              }
            >
              <LazyProductionApp />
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
