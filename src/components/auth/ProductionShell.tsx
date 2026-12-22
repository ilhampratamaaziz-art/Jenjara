import { useState, type ReactNode } from 'react';
import { LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import { Link, useLocation } from 'react-router-dom';
import {
  BookOpen,
  FilePlus2,
  FileText,
  HelpCircle,
  History,
  Home,
  Inbox,
  LogOut,
  Menu,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useAuth } from '../../core/auth/useAuth';
import { useTheme } from '../../core/theme/themeContext';
import { useIsDesktopMd } from '../../core/theme/useIsDesktopMd';
import {
  MOTION_EASE,
  NavigationIndicator,
  initialTopbarVariants,
  initialShellReducedVariants,
  useInitialLoad,
} from '../../motion';
import { isProductionNavItemActive } from './navMatch';
import { CinematicLogoBurst, DashboardRevealWave } from '../intro/CinematicBurst';
import { DayNightBackdrop } from '../theme/DayNightBackdrop';
import { BRAND_EMBLEM_LAYOUT_ID, BrandLogo, BrandLogoMark } from '../ui/BrandLogo';
import { Button } from '../ui/Button';

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/', icon: Home },
  { label: 'Pengajuan Saya', to: '/pengajuan-saya', icon: FileText },
  { label: 'Buat Pengajuan', to: '/pengajuan-saya/baru', icon: FilePlus2 },
  { label: 'Approval Inbox', to: '/approval-inbox', icon: Inbox },
  { label: 'Riwayat Persetujuan', to: '/riwayat-persetujuan', icon: History },
  { label: 'Simulator Jalur', to: '/simulator-jalur', icon: SlidersHorizontal },
];

const GOVERNANCE_ITEMS = [
  { label: 'Governance Control Center', to: '/tata-kelola/aturan', icon: ShieldCheck },
];

const SUPPORT_ITEMS = [
  { label: 'Bantuan', to: '/bantuan', icon: HelpCircle },
  { label: 'Dokumentasi', to: '/dokumentasi', icon: BookOpen },
];

/**
 * Production shell mirroring the existing Bright Premium Glassmorphism layout.
 * Contains NO Demo Role Switcher and displays server-verified identity + roles only.
 */
function formatServerRoleLabel(role: string): string {
  const labels: Record<string, string> = {
    applicant: 'Pemohon',
    kepala_unit: 'Kepala Unit',
    manajer: 'Manajer',
    direktur: 'Direktur',
    executive_authority: 'Executive Authority',
    tech_admin: 'Tech Admin',
    business_policy_admin: 'Business Policy Admin',
    compliance_auditor: 'Compliance Auditor',
  };
  return labels[role] ?? role.replace(/_/g, ' ');
}

export function ProductionShell({ children }: { children: ReactNode }) {
  const { context, signOut } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isDesktopMd = useIsDesktopMd();
  const prefersReduced = useReducedMotion();
  const isInitialReveal = useInitialLoad();
  const { hasManagedBackdrop } = useTheme();

  const rolesLabel = context?.roleAssignments.map((r) => formatServerRoleLabel(r.role)).join(', ') ?? '';
  const canAccessGovernance = Boolean(
    context?.roleAssignments.some(
      (r) =>
        r.isActive &&
        !r.revokedAt &&
        (r.role === 'business_policy_admin' || r.role === 'compliance_auditor'),
    ),
  );
  const displayName = context?.profile?.fullName ?? context?.email ?? 'Pengguna';
  const initials = context?.profile?.avatarInitials || displayName.slice(0, 2).toUpperCase();

  const renderLinks = (items: typeof NAV_ITEMS) => (
    <ul className="space-y-1.5" role="list">
      {items.map((item) => {
        const active = isProductionNavItemActive(item.to, location.pathname);
        const Icon = item.icon;
        return (
          <li key={item.to}>
            <Link
              to={item.to}
              onClick={() => setMobileOpen(false)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition-colors ${
                active
                  ? 'text-ink font-medium'
                  : 'text-ink-muted font-normal hover:text-ink hover:bg-surface-hover'
              }`}
            >
              {active && (
                <NavigationIndicator
                  layoutId="jenjara-production-sidebar-indicator"
                  className="absolute inset-0 rounded-lg bg-linear-to-r from-[#2D2518] via-[#241E15] to-[#1D1A15] border border-[#C5A46D]/60"
                />
              )}
              <Icon
                className={`relative z-10 w-4.5 h-4.5 shrink-0 ${
                  active ? 'text-[#D6BD8A]' : ''
                }`}
                aria-hidden="true"
              />
              <span className="relative z-10 truncate">{item.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full p-3 gap-4">
      <div className="flex items-center justify-between px-2 pt-2">
        <Link to="/" onClick={() => setMobileOpen(false)} className="relative inline-flex items-center">
          {isDesktopMd && <CinematicLogoBurst active={isInitialReveal} />}
          <BrandLogo size="md" emblemLayoutId={isDesktopMd ? BRAND_EMBLEM_LAYOUT_ID : undefined} />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Tutup navigasi"
          className="md:hidden p-2 rounded-xl text-ink-muted hover:bg-surface-hover hover:text-ink"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="rounded-xl bg-surface-soft border border-border-soft px-3.5 py-2.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
          Peran Aktif
        </div>
        <div className="text-xs font-bold text-ink truncate mt-0.5">{rolesLabel}</div>
        <div className="text-[11px] text-ink-muted truncate mt-0.5">{context?.unit?.name}</div>
      </div>

      <nav aria-label="Navigasi utama" className="flex-1 overflow-y-auto space-y-5">
        <LayoutGroup id="jenjara-production-nav">
          {renderLinks(NAV_ITEMS)}
          {canAccessGovernance && (
            <div className="border-t border-border-soft pt-4 space-y-2 mt-5">
              <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                Tata Kelola
              </div>
              {renderLinks(GOVERNANCE_ITEMS)}
            </div>
          )}
          <div className="border-t border-border-soft pt-4 space-y-2 mt-5">
            <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
              Panduan
            </div>
            {renderLinks(SUPPORT_ITEMS)}
          </div>
        </LayoutGroup>
      </nav>
    </div>
  );

  return (
    <>
      {!hasManagedBackdrop && <DayNightBackdrop />}
      <DashboardRevealWave active={isInitialReveal} />
      <div className="relative z-10 min-h-dvh w-full flex items-stretch">
      <motion.aside
        initial={prefersReduced ? { opacity: 1 } : { opacity: 1, x: -16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{
          x: { duration: 0.48, delay: 0.08, ease: MOTION_EASE },
        }}
        className="hidden md:flex flex-col w-57 shrink-0 sticky top-0 h-dvh glass-sidebar overflow-hidden"
      >
        {sidebarContent}
      </motion.aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-ink/38"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-70 max-w-[85vw] h-full p-3">
            <div className="glass-sidebar rounded-2xl h-full overflow-hidden">
              {sidebarContent}
            </div>
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col gap-4 px-3 sm:px-6 lg:px-8 py-4 sm:py-5 max-w-360 mx-auto">
        <motion.header
          variants={prefersReduced ? initialShellReducedVariants : initialTopbarVariants}
          initial="initial"
          animate="animate"
          className="sticky top-4 z-30 glass-topbar rounded-2xl px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="md:hidden p-2 rounded-xl text-ink-muted hover:bg-surface-hover hover:text-ink"
            >
              <Menu className="w-5 h-5" />
            </button>
            {!isDesktopMd && (
              <span className="relative inline-flex items-center justify-center md:hidden shrink-0">
                <CinematicLogoBurst active={isInitialReveal} />
                <BrandLogoMark sizePx={28} layoutId={BRAND_EMBLEM_LAYOUT_ID} className="relative z-10" />
              </span>
            )}
            <div className="min-w-0">
              <div className="text-xs font-bold text-ink truncate">{displayName}</div>
              <div className="text-[11px] text-ink-muted truncate">{context?.email}</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-powder border border-primary/40 text-primary-deep font-display font-bold text-xs flex items-center justify-center">
              {initials}
            </div>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<LogOut className="w-3.5 h-3.5" />}
              onClick={() => void signOut()}
            >
              Keluar
            </Button>
          </div>
        </motion.header>

        <main id="main-content" className="flex-1 min-w-0">
          {children}
        </main>
      </div>
      </div>
    </>
  );
}
