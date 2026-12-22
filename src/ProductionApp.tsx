import { AnimatePresence } from 'framer-motion';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ProductionGuard } from './components/auth/ProductionGuard';
import { ProductionShell } from './components/auth/ProductionShell';
import { AuthProvider } from './core/auth/AuthProvider';
import { DocumentationPage } from './pages/DocumentationPage';
import { HelpPage } from './pages/HelpPage';
import { ProductionApprovalDetailPage } from './pages/production/ProductionApprovalDetailPage';
import { ProductionApprovalHistoryPage } from './pages/production/ProductionApprovalHistoryPage';
import { ProductionApprovalInboxPage } from './pages/production/ProductionApprovalInboxPage';
import { ProductionCreateSubmissionPage } from './pages/production/ProductionCreateSubmissionPage';
import { ProductionDashboardPage } from './pages/production/ProductionDashboardPage';
import { ProductionGovernanceControlCenterPage } from './pages/production/ProductionGovernanceControlCenterPage';
import { ProductionMySubmissionsPage } from './pages/production/ProductionMySubmissionsPage';
import { ProductionSubmissionDetailPage } from './pages/production/ProductionSubmissionDetailPage';
import { RouteSimulatorPage } from './pages/RouteSimulatorPage';

function AnimatedProductionRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence
      mode="wait"
      onExitComplete={() => {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }}
    >
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<ProductionDashboardPage />} />
        <Route path="/pengajuan-saya" element={<ProductionMySubmissionsPage />} />
        <Route path="/pengajuan-saya/baru" element={<ProductionCreateSubmissionPage />} />
        <Route path="/pengajuan/:id/edit" element={<ProductionCreateSubmissionPage />} />
        <Route path="/pengajuan/:id" element={<ProductionSubmissionDetailPage />} />
        <Route path="/approval-inbox" element={<ProductionApprovalInboxPage />} />
        <Route path="/approval-inbox/:id" element={<ProductionApprovalDetailPage />} />
        <Route path="/riwayat-persetujuan" element={<ProductionApprovalHistoryPage />} />
        <Route path="/tata-kelola/aturan" element={<ProductionGovernanceControlCenterPage />} />
        <Route path="/simulator-jalur" element={<RouteSimulatorPage />} />
        <Route path="/bantuan" element={<HelpPage />} />
        <Route path="/dokumentasi" element={<DocumentationPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
}

export interface ProductionAppProps {
  onTryDemo?: () => void;
}

/**
 * Lazy-loaded Production Mode entry bundle.
 * Keeps Supabase Auth, typed services, and Production pages completely out of
 * the default Demo Mode initial JavaScript chunk.
 */
export function ProductionApp({ onTryDemo }: ProductionAppProps = {}) {
  return (
    <AuthProvider>
      <ProductionGuard onTryDemo={onTryDemo}>
        <ProductionShell>
          <AnimatedProductionRoutes />
        </ProductionShell>
      </ProductionGuard>
    </AuthProvider>
  );
}

export default ProductionApp;
