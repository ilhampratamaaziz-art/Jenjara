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
import { ThemeToggle } from '../theme/ThemeToggle';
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
              className={`relative flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? 'text-white font-semibold'
                  : 'text-[#4A5A71] hover:text-[#25354C] hover:bg-white/55'
              }`}
            >
              {active && (
                <NavigationIndicator
                  layoutId="jenjara-production-sidebar-indicator"
                  className="absolute inset-0 rounded-2xl bg-linear-to-r from-primary-strong via-primary to-accent shadow-[0_10px_24px_-6px_rgba(14,165,233,0.52)] border border-white/35"
                />
              )}
              <Icon className="relative z-10 w-4.5 h-4.5 shrink-0" aria-hidden="true" />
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
          className="md:hidden p-2 rounded-xl text-ink-muted hover:bg-white/70"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="rounded-xl bg-white/65 border border-[#DCE8F6] px-3.5 py-2.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6D819B]">
          Peran Aktif
        </div>
        <div className="text-xs font-bold text-[#25354C] truncate mt-0.5">{rolesLabel}</div>
        <div className="text-[11px] text-ink-muted truncate mt-0.5">{context?.unit?.name}</div>
      </div>

      <nav aria-label="Navigasi utama" className="flex-1 overflow-y-auto space-y-5">
        <LayoutGroup id="jenjara-production-nav">
          {renderLinks(NAV_ITEMS)}
          <div className="border-t border-white/70 pt-4 space-y-2 mt-5">
            <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#7A8DA4]">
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
      <div className="relative z-10 min-h-screen w-full flex gap-4 p-3 sm:p-5 lg:px-10 max-w-360 mx-auto">
      <motion.aside
        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{
          opacity: { duration: prefersReduced ? 0.12 : 0.28, delay: prefersReduced ? 0 : 0.12 },
          x: { duration: 0.48, delay: 0.16, ease: MOTION_EASE },
        }}
        className="hidden md:flex flex-col w-65 shrink-0 sticky top-4 h-[calc(100vh-2rem)] glass-sidebar rounded-3xl overflow-hidden"
      >
        {sidebarContent}
      </motion.aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-ink/22 backdrop-blur-[5px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-70 max-w-[85vw] h-full p-3">
            <div className="glass-floating rounded-3xl h-full overflow-hidden">
              {sidebarContent}
            </div>
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col gap-4">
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
              className="md:hidden p-2 rounded-xl text-[#4A5A71] hover:bg-powder/70"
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
              <div className="text-xs font-bold text-[#25354C] truncate">{displayName}</div>
              <div className="text-[11px] text-ink-muted truncate">{context?.email}</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggle compact />
            <div className="w-8 h-8 rounded-xl bg-linear-to-br from-primary to-primary-strong text-white font-display font-bold text-xs flex items-center justify-center">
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
