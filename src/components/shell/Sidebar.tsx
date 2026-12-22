import React, { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileText,
  HelpCircle,
  History,
  Home,
  Inbox,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  X,
} from 'lucide-react';
import { canApproverActOnSubmission } from '../../core/routingEngine';
import { MOTION_EASE, MOTION_TIMINGS, NavigationIndicator, useInitialLoad } from '../../motion';
import { useIsDesktopMd } from '../../core/theme/useIsDesktopMd';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { CinematicLogoBurst } from '../intro/CinematicBurst';
import { BRAND_EMBLEM_LAYOUT_ID, BrandLogo } from '../ui/BrandLogo';

interface NavItemConfig {
  id: string;
  label: string;
  to: string;
  icon: typeof Home;
  badge?: number;
  matchPrefixes: string[];
}

interface FloatingTooltipState {
  label: string;
  sublabel?: string;
  top: number;
}

export function Sidebar() {
  const location = useLocation();
  const prefersReduced = useReducedMotion();
  const submissions = useWorkspaceStore((s) => s.submissions);
  const delegations = useWorkspaceStore((s) => s.delegations);
  const activeUser = useWorkspaceStore((s) => s.getActiveUser());
  const collapsed = useWorkspaceStore((s) => s.sidebarCollapsed);
  const toggleCollapsed = useWorkspaceStore((s) => s.toggleSidebarCollapsed);
  const mobileOpen = useWorkspaceStore((s) => s.mobileMenuOpen);
  const setMobileOpen = useWorkspaceStore((s) => s.setMobileMenuOpen);
  const setSettingsModalOpen = useWorkspaceStore((s) => s.setSettingsModalOpen);

  const asideRef = useRef<HTMLElement | null>(null);
  const [tooltip, setTooltip] = useState<FloatingTooltipState | null>(null);
  const isDesktopMd = useIsDesktopMd();
  const isInitialReveal = useInitialLoad();

  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 1023px)');
    const handleChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        // Auto-collapse in memory when resizing below lg (<1024px) without overwriting user preference.
        useWorkspaceStore.setState({ sidebarCollapsed: true });
      } else {
        let saved: string | null = null;
        try {
          saved = window.localStorage.getItem('jenjara_sidebar_collapsed_v1');
        } catch {
          saved = null;
        }
        useWorkspaceStore.setState({ sidebarCollapsed: saved === 'true' });
      }
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  React.useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    // Warm lazy route chunks while mobile drawer opens so navigation feels instant.
    void import('../../pages/HelpPage');
    void import('../../pages/MySubmissionsPage');
    void import('../../pages/ApprovalInboxPage');
    void import('../../pages/ApprovalHistoryPage');
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen, setMobileOpen]);

  const inboxCount = React.useMemo(() => {
    if (activeUser.role !== 'approver') return 0;
    return submissions.filter((sub) => canApproverActOnSubmission(sub, activeUser, delegations))
      .length;
  }, [submissions, activeUser, delegations]);

  const primaryItems: NavItemConfig[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      to: '/',
      icon: Home,
      matchPrefixes: ['/'],
    },
    {
      id: 'submissions',
      label: 'Pengajuan Saya',
      to: '/pengajuan-saya',
      icon: FileText,
      matchPrefixes: ['/pengajuan-saya', '/pengajuan/'],
    },
    {
      id: 'inbox',
      label: 'Approval Inbox',
      to: '/approval-inbox',
      icon: Inbox,
      badge: inboxCount,
      matchPrefixes: ['/approval-inbox'],
    },
    {
      id: 'history',
      label: 'Riwayat Persetujuan',
      to: '/riwayat-persetujuan',
      icon: History,
      matchPrefixes: ['/riwayat-persetujuan'],
    },
    {
      id: 'simulator',
      label: 'Simulator Jalur',
      to: '/simulator-jalur',
      icon: SlidersHorizontal,
      matchPrefixes: ['/simulator-jalur'],
    },
  ];

  const governanceItems: NavItemConfig[] = [
    {
      id: 'delegations',
      label: 'Delegasi Kewenangan',
      to: '/delegasi',
      icon: UserCheck,
      matchPrefixes: ['/delegasi'],
    },
    {
      id: 'governance',
      label: 'Tata Kelola Aturan',
      to: '/governance',
      icon: ShieldCheck,
      matchPrefixes: ['/governance'],
    },
    {
      id: 'audit-trail',
      label: 'Audit Trail',
      to: '/audit-trail',
      icon: ClipboardList,
      matchPrefixes: ['/audit-trail'],
    },
  ];

  const supportItems: NavItemConfig[] = [
    {
      id: 'help',
      label: 'Bantuan',
      to: '/bantuan',
      icon: HelpCircle,
      matchPrefixes: ['/bantuan'],
    },
    {
      id: 'docs',
      label: 'Dokumentasi',
      to: '/dokumentasi',
      icon: BookOpen,
      matchPrefixes: ['/dokumentasi'],
    },
  ];

  const isRouteActive = (item: NavItemConfig) => {
    if (item.to === '/') {
      return location.pathname === '/';
    }
    return item.matchPrefixes.some((prefix) => location.pathname.startsWith(prefix));
  };

  const showCollapsedTooltip = (
    el: HTMLElement | null,
    label: string,
    sublabel?: string,
  ) => {
    if (!collapsed || !el || !asideRef.current) return;
    const asideRect = asideRef.current.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const centerTop = elRect.top - asideRect.top + elRect.height / 2;
    setTooltip({ label, sublabel, top: centerTop });
  };

  const hideCollapsedTooltip = () => setTooltip(null);

  const renderNavList = (
    items: NavItemConfig[],
    layoutIdSuffix: string,
    isCollapsedView: boolean,
  ) => (
    <ul className="space-y-1" role="list">
      {items.map((item) => {
        const active = isRouteActive(item);
        const Icon = item.icon;
        return (
          <li key={item.id}>
            <Link
              to={item.to}
              onClick={() => {
                setMobileOpen(false);
                hideCollapsedTooltip();
              }}
              onMouseEnter={(e) =>
                isCollapsedView &&
                showCollapsedTooltip(
                  e.currentTarget,
                  item.label,
                  item.badge && item.badge > 0 ? `${item.badge} antrean` : undefined,
                )
              }
              onMouseLeave={hideCollapsedTooltip}
              onFocus={(e) =>
                isCollapsedView &&
                showCollapsedTooltip(
                  e.currentTarget,
                  item.label,
                  item.badge && item.badge > 0 ? `${item.badge} antrean` : undefined,
                )
              }
              onBlur={hideCollapsedTooltip}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
              className={`group relative flex items-center gap-2.5 rounded-lg pl-3 pr-2.5 text-[13px] transition-colors duration-150 select-none ${
                layoutIdSuffix === 'mobile' ? 'min-h-11 py-2' : 'py-1.5'
              } ${
                active
                  ? 'text-ink font-medium'
                  : 'text-ink-muted font-normal hover:text-ink hover:bg-surface-hover'
              }`}
            >
              {active &&
                (layoutIdSuffix === 'mobile' ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-lg bg-linear-to-r from-[#2D2518] via-[#241E15] to-[#1D1A15] border border-[#C5A46D]/60 shadow-[inset_0_1px_0_rgba(214,189,138,0.18)]"
                  />
                ) : (
                  <NavigationIndicator
                    layoutId={`jenjara-sidebar-active-${layoutIdSuffix}`}
                    className="absolute inset-0 rounded-lg bg-linear-to-r from-[#2D2518] via-[#241E15] to-[#1D1A15] border border-[#C5A46D]/60 shadow-[inset_0_1px_0_rgba(214,189,138,0.18)]"
                  />
                ))}
              <span className="relative z-10 w-5 shrink-0 flex items-center justify-center">
                <Icon
                  strokeWidth={1.75}
                  className={`w-4 h-4 transition-colors duration-150 ${
                    active ? 'text-[#D6BD8A]' : 'text-ink-muted group-hover:text-ink'
                  }`}
                  aria-hidden="true"
                />
                {isCollapsedView && typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full text-[9px] font-bold flex items-center justify-center ${
                      active
                        ? 'bg-[#D6BD8A] text-[#101010]'
                        : 'bg-primary text-[#101010] ring-2 ring-[#171715]'
                    }`}
                    aria-hidden="true"
                  >
                    {item.badge}
                  </span>
                )}
              </span>

              <AnimatePresence initial={false}>
                {!isCollapsedView && (
                  <motion.span
                    key="nav-label"
                    initial={prefersReduced ? { opacity: 1 } : { opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -6 }}
                    transition={{ duration: 0.18, ease: MOTION_EASE }}
                    className="relative z-10 truncate whitespace-nowrap flex-1"
                  >
                    {item.label}
                  </motion.span>
                )}
              </AnimatePresence>

              <AnimatePresence initial={false}>
                {!isCollapsedView && typeof item.badge === 'number' && item.badge > 0 && (
                  <motion.span
                    key="nav-badge"
                    initial={prefersReduced ? { opacity: 1 } : { opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.16 }}
                    className={`relative z-10 min-w-5 h-5 px-1.5 rounded-md text-[11px] font-semibold tabular-nums flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-[#C5A46D]/25 text-[#D6BD8A] border border-[#C5A46D]/45'
                        : 'bg-[#2A241B] text-[#D6BD8A] border border-[#5E4B2C]/65'
                    }`}
                  >
                    {item.badge}
                  </motion.span>
                )}
              </AnimatePresence>
            </Link>
          </li>
        );
      })}
    </ul>
  );

  const sidebarInner = (isMobileDrawer: boolean) => {
    const isCollapsedView = !isMobileDrawer && collapsed;
    const layoutSuffix = isMobileDrawer ? 'mobile' : 'desktop';

    return (
      <div className="flex flex-col h-full">
        {/* Brand Header & Top Toggle */}
        <div
          className={`flex items-center ${
            isCollapsedView ? 'justify-between px-2.5 gap-1' : 'justify-between px-4 gap-2'
          } pt-4 pb-3 border-b border-border-soft`}
        >
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            onMouseEnter={(e) =>
              isCollapsedView &&
              showCollapsedTooltip(e.currentTarget, 'JENJARA', 'Approval Workspace')
            }
            onMouseLeave={hideCollapsedTooltip}
            className="relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong rounded-xl min-w-0"
          >
            {!isMobileDrawer && isDesktopMd && <CinematicLogoBurst active={isInitialReveal} />}
            <BrandLogo
              collapsed={isCollapsedView}
              size={isCollapsedView ? 'sm' : 'md'}
              emblemLayoutId={!isMobileDrawer && isDesktopMd ? BRAND_EMBLEM_LAYOUT_ID : undefined}
            />
          </Link>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Tutup navigasi"
              className="min-w-11 min-h-11 inline-flex items-center justify-center rounded-xl text-ink-muted hover:bg-surface-hover hover:text-ink cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                hideCollapsedTooltip();
                toggleCollapsed();
              }}
              aria-label={isCollapsedView ? 'Perluas sidebar' : 'Kecilkan sidebar'}
              aria-expanded={!isCollapsedView}
              title={isCollapsedView ? 'Perluas sidebar' : 'Kecilkan sidebar'}
              className="p-1.5 rounded-xl text-ink-muted hover:text-ink hover:bg-surface-hover border border-transparent transition-colors cursor-pointer hidden md:inline-flex shrink-0"
            >
              {isCollapsedView ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Navigation Links (Desktop uses LayoutGroup for layoutId indicator; Mobile skips LayoutGroup to avoid measureScroll reflow) */}
        {(() => {
          const navEl = (
            <nav aria-label="Navigasi utama" className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-3 space-y-3">
              {renderNavList(primaryItems, layoutSuffix, isCollapsedView)}
              <div className="border-t border-border-soft pt-3">
                <AnimatePresence initial={false}>
                  {!isCollapsedView && (
                    <motion.div
                      initial={prefersReduced ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.16 }}
                      className="px-3 pb-1.5 text-xs font-medium text-ink-subtle whitespace-nowrap"
                    >
                      Tata Kelola
                    </motion.div>
                  )}
                </AnimatePresence>
                {renderNavList(governanceItems, layoutSuffix, isCollapsedView)}
              </div>
              <div className="border-t border-border-soft pt-3">
                <AnimatePresence initial={false}>
                  {!isCollapsedView && (
                    <motion.div
                      initial={prefersReduced ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.16 }}
                      className="px-3 pb-1.5 text-xs font-medium text-ink-subtle whitespace-nowrap"
                    >
                      Panduan
                    </motion.div>
                  )}
                </AnimatePresence>
                {renderNavList(supportItems, layoutSuffix, isCollapsedView)}
              </div>
            </nav>
          );
          return layoutSuffix === 'mobile' ? (
            navEl
          ) : (
            <LayoutGroup id={`jenjara-nav-group-${layoutSuffix}`}>{navEl}</LayoutGroup>
          );
        })()}

        {/* Bottom User Profile & Settings Footer (Horalo-aligned bottom anchor) */}
        <div className="relative mt-auto border-t border-border-soft p-3">
          {!isCollapsedView ? (
            <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#242019] border border-[#5E4B2C]/80 text-[#D6BD8A] font-display font-semibold text-xs flex items-center justify-center shrink-0">
                  {activeUser.avatarInitials}
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="text-xs font-medium text-ink truncate">{activeUser.name}</div>
                  <div className="text-[11px] text-ink-muted truncate">{activeUser.title}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setSettingsModalOpen(true);
                }}
                aria-label="Pengaturan"
                title="Pengaturan"
                className={`rounded-lg text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors cursor-pointer shrink-0 inline-flex items-center justify-center ${
                  isMobileDrawer ? 'min-w-10 min-h-10' : 'p-1.5'
                }`}
              >
                <Settings className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div
                tabIndex={0}
                onMouseEnter={(e) =>
                  showCollapsedTooltip(e.currentTarget, activeUser.name, `Peran: ${activeUser.title}`)
                }
                onMouseLeave={hideCollapsedTooltip}
                onFocus={(e) =>
                  showCollapsedTooltip(e.currentTarget, activeUser.name, `Peran: ${activeUser.title}`)
                }
                onBlur={hideCollapsedTooltip}
                aria-label={`Peran aktif: ${activeUser.name} (${activeUser.title})`}
                className="w-9 h-9 rounded-lg bg-surface border border-border-strong text-ink font-display font-medium text-[11px] flex items-center justify-center cursor-default"
              >
                {activeUser.avatarInitials}
              </div>
              <button
                type="button"
                onClick={() => setSettingsModalOpen(true)}
                onMouseEnter={(e) => showCollapsedTooltip(e.currentTarget, 'Pengaturan')}
                onMouseLeave={hideCollapsedTooltip}
                aria-label="Pengaturan"
                className="w-9 h-9 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-hover flex items-center justify-center transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop & Tablet Sidebar (Full 100dvh viewport height; opacity: 1 immediately so layoutId logo flies cleanly) */}
      <motion.aside
        ref={asideRef}
        initial={
          prefersReduced
            ? { opacity: 1, width: collapsed ? 76 : 228 }
            : { opacity: 1, x: -16, width: collapsed ? 76 : 228 }
        }
        animate={{ opacity: 1, x: 0, width: collapsed ? 76 : 228 }}
        transition={{
          x: { duration: 0.36, ease: MOTION_EASE },
          width: {
            duration: prefersReduced ? 0.08 : MOTION_TIMINGS.sidebarResize,
            ease: MOTION_EASE,
          },
        }}
        className="hidden md:flex flex-col shrink-0 sticky top-0 h-dvh z-20 glass-sidebar"
      >
        <div className="relative h-full overflow-hidden">
          {/* Subtle champagne-gold contour dune art at bottom of sidebar */}
          <svg
            aria-hidden="true"
            viewBox="0 0 228 180"
            fill="none"
            className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-44 opacity-80"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="sidebar-gold-hill" x1="0" y1="80" x2="228" y2="180" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#262016" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#141311" stopOpacity="0.95" />
              </linearGradient>
              <linearGradient id="sidebar-gold-stroke" x1="0" y1="0" x2="228" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#C5A46D" stopOpacity="0.45" />
                <stop offset="55%" stopColor="#D6BD8A" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#C5A46D" stopOpacity="0.06" />
              </linearGradient>
            </defs>
            <path
              d="M0 180 L0 112 C44 82, 108 118, 168 74 C196 54, 214 58, 228 66 L228 180 Z"
              fill="url(#sidebar-gold-hill)"
            />
            <path
              d="M0 114 C44 84, 108 120, 168 76 C196 56, 214 60, 228 68"
              stroke="url(#sidebar-gold-stroke)"
              strokeWidth="1"
            />
            <path
              d="M0 128 C52 102, 114 134, 178 96 C202 82, 216 86, 228 92"
              stroke="url(#sidebar-gold-stroke)"
              strokeWidth="0.8"
              strokeDasharray="2 3"
            />
            <path
              d="M0 144 C56 122, 124 148, 188 116 C208 106, 219 109, 228 114"
              stroke="url(#sidebar-gold-stroke)"
              strokeWidth="0.7"
            />
          </svg>
          <div className="relative z-10 h-full">{sidebarInner(false)}</div>
        </div>

        {/* Floating Glass Tooltip for Collapsed Mode (rendered outside overflow-hidden so never clipped) */}
        <AnimatePresence>
          {collapsed && tooltip && (
            <motion.div
              role="tooltip"
              initial={{ opacity: 0, x: -4, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -4, scale: 0.96 }}
              transition={{ duration: 0.14, ease: MOTION_EASE }}
              style={{ top: tooltip.top, transform: 'translateY(-50%)' }}
              className="pointer-events-none absolute left-[calc(100%+10px)] z-50 glass-floating rounded-xl px-3 py-1.5 whitespace-nowrap"
            >
              <div className="text-xs font-bold text-ink">{tooltip.label}</div>
              {tooltip.sublabel && (
                <div className="text-[11px] font-medium text-ink-muted">{tooltip.sublabel}</div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.aside>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-ink/38"
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: MOTION_EASE }}
              className="relative z-10 w-70 max-w-[85vw] h-full p-3"
              aria-label="Menu navigasi seluler"
            >
              <div className="glass-sidebar relative rounded-2xl h-full overflow-hidden">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 228 180"
                  fill="none"
                  className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-44 opacity-80"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M0 180 L0 112 C44 82, 108 118, 168 74 C196 54, 214 58, 228 66 L228 180 Z"
                    fill="#1C1914"
                    opacity="0.85"
                  />
                  <path
                    d="M0 114 C44 84, 108 120, 168 76 C196 56, 214 60, 228 68"
                    stroke="#C5A46D"
                    strokeOpacity="0.4"
                    strokeWidth="1"
                  />
                  <path
                    d="M0 128 C52 102, 114 134, 178 96 C202 82, 216 86, 228 92"
                    stroke="#D6BD8A"
                    strokeOpacity="0.25"
                    strokeWidth="0.8"
                    strokeDasharray="2 3"
                  />
                </svg>
                <div className="relative z-10 h-full">{sidebarInner(true)}</div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
