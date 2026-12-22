import { lazy, Suspense } from 'react';
import { AnimatePresence } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/shell/AppShell';
import { InitialLoadProvider } from './motion';
import { DashboardPage } from './pages/DashboardPage';
import { useWorkspaceStore } from './store/useWorkspaceStore';

const LazyMySubmissionsPage = lazy(() =>
  import('./pages/MySubmissionsPage').then((m) => ({ default: m.MySubmissionsPage })),
);
const LazyCreateSubmissionPage = lazy(() =>
  import('./pages/CreateSubmissionPage').then((m) => ({ default: m.CreateSubmissionPage })),
);
const LazySubmissionDetailPage = lazy(() =>
  import('./pages/SubmissionDetailPage').then((m) => ({ default: m.SubmissionDetailPage })),
);
const LazyApprovalInboxPage = lazy(() =>
  import('./pages/ApprovalInboxPage').then((m) => ({ default: m.ApprovalInboxPage })),
);
const LazyApprovalDetailPage = lazy(() =>
  import('./pages/ApprovalDetailPage').then((m) => ({ default: m.ApprovalDetailPage })),
);
const LazyApprovalHistoryPage = lazy(() =>
  import('./pages/ApprovalHistoryPage').then((m) => ({ default: m.ApprovalHistoryPage })),
);
const LazyDelegationsPage = lazy(() =>
  import('./pages/DelegationsPage').then((m) => ({ default: m.DelegationsPage })),
);
const LazyDemoGovernanceControlCenterPage = lazy(() =>
  import('./pages/DemoGovernanceControlCenterPage').then((m) => ({
    default: m.DemoGovernanceControlCenterPage,
  })),
);
const LazyAuditTrailPage = lazy(() =>
  import('./pages/AuditTrailPage').then((m) => ({ default: m.AuditTrailPage })),
);
const LazyRouteSimulatorPage = lazy(() =>
  import('./pages/RouteSimulatorPage').then((m) => ({ default: m.RouteSimulatorPage })),
);
const LazyHelpPage = lazy(() =>
  import('./pages/HelpPage').then((m) => ({ default: m.HelpPage })),
);
const LazyDocumentationPage = lazy(() =>
  import('./pages/DocumentationPage').then((m) => ({ default: m.DocumentationPage })),
);

function RouteFallback() {
  return (
    <div className="min-h-60 flex items-center justify-center p-6">
      <div className="glass-card rounded-2xl px-6 py-4 text-sm font-medium text-ink-muted">
        Memuat halaman...
      </div>
    </div>
  );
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
      <Suspense fallback={<RouteFallback />}>
        <Routes location={location} key={`${location.pathname}:${activePersonaId}`}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/pengajuan-saya" element={<LazyMySubmissionsPage />} />
          <Route path="/pengajuan-saya/baru" element={<LazyCreateSubmissionPage />} />
          <Route path="/pengajuan/:id/edit" element={<LazyCreateSubmissionPage />} />
          <Route path="/pengajuan/:id" element={<LazySubmissionDetailPage />} />
          <Route path="/approval-inbox" element={<LazyApprovalInboxPage />} />
          <Route path="/approval-inbox/:id" element={<LazyApprovalDetailPage />} />
          <Route path="/riwayat-persetujuan" element={<LazyApprovalHistoryPage />} />
          <Route path="/delegasi" element={<LazyDelegationsPage />} />
          <Route path="/governance" element={<LazyDemoGovernanceControlCenterPage />} />
          <Route path="/tata-kelola/aturan" element={<LazyDemoGovernanceControlCenterPage />} />
          <Route path="/audit-trail" element={<LazyAuditTrailPage />} />
          <Route path="/simulator-jalur" element={<LazyRouteSimulatorPage />} />
          <Route path="/bantuan" element={<LazyHelpPage />} />
          <Route path="/dokumentasi" element={<LazyDocumentationPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AnimatePresence>
  );
}

export default function DemoWorkspace({ freshIntroEntry }: { freshIntroEntry: boolean }) {
  return (
    <BrowserRouter>
      <InitialLoadProvider forceReveal={freshIntroEntry}>
        <AppShell>
          <AnimatedRoutes />
        </AppShell>
      </InitialLoadProvider>
    </BrowserRouter>
  );
}
