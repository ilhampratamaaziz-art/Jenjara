import { Navigate, Route, Routes } from 'react-router-dom';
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
import { ProductionMySubmissionsPage } from './pages/production/ProductionMySubmissionsPage';
import { ProductionSubmissionDetailPage } from './pages/production/ProductionSubmissionDetailPage';
import { RouteSimulatorPage } from './pages/RouteSimulatorPage';

/**
 * Lazy-loaded Production Mode entry bundle.
 * Keeps Supabase Auth, typed services, and Production pages completely out of
 * the default Demo Mode initial JavaScript chunk.
 */
export function ProductionApp() {
  return (
    <AuthProvider>
      <ProductionGuard>
        <ProductionShell>
          <Routes>
            <Route path="/" element={<ProductionDashboardPage />} />
            <Route path="/pengajuan-saya" element={<ProductionMySubmissionsPage />} />
            <Route path="/pengajuan-saya/baru" element={<ProductionCreateSubmissionPage />} />
            <Route path="/pengajuan/:id" element={<ProductionSubmissionDetailPage />} />
            <Route path="/approval-inbox" element={<ProductionApprovalInboxPage />} />
            <Route path="/approval-inbox/:id" element={<ProductionApprovalDetailPage />} />
            <Route path="/riwayat-persetujuan" element={<ProductionApprovalHistoryPage />} />
            <Route path="/simulator-jalur" element={<RouteSimulatorPage />} />
            <Route path="/bantuan" element={<HelpPage />} />
            <Route path="/dokumentasi" element={<DocumentationPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ProductionShell>
      </ProductionGuard>
    </AuthProvider>
  );
}

export default ProductionApp;
