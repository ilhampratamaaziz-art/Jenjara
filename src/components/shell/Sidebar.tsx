import React, { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  FileText,
  HelpCircle,
  History,
  Home,
  Inbox,
  SlidersHorizontal,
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
  const activeUser = useWorkspaceStore((s) => s.getActiveUser());
  const collapsed = useWorkspaceStore((s) => s.sidebarCollapsed);
  const toggleCollapsed = useWorkspaceStore((s) => s.toggleSidebarCollapsed);
  const mobileOpen = useWorkspaceStore((s) => s.mobileMenuOpen);
  const setMobileOpen = useWorkspaceStore((s) => s.setMobileMenuOpen);

  const asideRef = useRef<HTMLElement | null>(null);
  const [tooltip, setTooltip] = useState<FloatingTooltipState | null>(null);
  const isDesktopMd = useIsDesktopMd();
  const isInitialReveal = useInitialLoad();

  React.useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Warm lazy route chunks while mobile drawer opens so navigation feels instant.
    void import('../../pages/HelpPage');
    void import('../../pages/MySubmissionsPage');
    void import('../../pages/ApprovalInboxPage');
    void import('../../pages/ApprovalHistoryPage');
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  const inboxCount = React.useMemo(() => {
    if (activeUser.role === 'approver') {
      return submissions.filter((sub) => canApproverActOnSubmission(sub, activeUser)).length;
    }
    return submissions.filter((sub) => sub.status === 'Pending' || sub.status === 'In Review')
      .length;
  }, [submissions, activeUser]);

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
              className={`group relative flex items-center gap-3 rounded-2xl pl-5 pr-3 py-2 text-sm font-medium transition-colors duration-200 select-none ${
                active
                  ? 'text-white font-semibold'
                  : 'text-[#4A5A71] hover:text-[#25354C] hover:bg-white/55'
              }`}
            >
              {active &&
                (layoutIdSuffix === 'mobile' ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-2xl bg-linear-to-r from-primary-strong/95 via-primary/95 to-accent/95 shadow-[0_10px_26px_-6px_rgba(14,165,233,0.52),inset_0_1px_0_rgba(255,255,255,0.48)] border border-white/35"
                  />
                ) : (
                  <NavigationIndicator layoutId={`jenjara-sidebar-active-${layoutIdSuffix}`} />
                ))}
              <span className="relative z-10 shrink-0 flex items-center justify-center">
                <Icon
                  className={`w-4.75 h-4.75 transition-colors duration-200 ${
                    active ? 'text-white' : 'text-[#5A7A9A] group-hover:text-primary-strong'
                  }`}
                  aria-hidden="true"
                />
                {isCollapsedView && typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full text-[9px] font-bold flex items-center justify-center ${
                      active
                        ? 'bg-white text-primary-deep'
                        : 'bg-primary text-white ring-2 ring-white/80'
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
                    className={`relative z-10 min-w-5.5 h-5.5 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-white/25 text-white border border-white/40'
                        : 'bg-primary text-white shadow-xs'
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
          } pt-5 pb-3`}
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
              className="p-2 rounded-xl text-ink-muted hover:bg-white/70 hover:text-[#25354C] cursor-pointer shrink-0"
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
              className="p-1.5 rounded-xl text-[#637893] hover:text-[#25354C] hover:bg-white/75 border border-transparent hover:border-white/80 transition-all cursor-pointer hidden md:inline-flex shrink-0"
            >
              {isCollapsedView ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Active Role Pill (Adapts smoothly between Expanded and Collapsed) */}
        <div className="px-3 pb-3">
          {isCollapsedView ? (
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
              className="mx-auto w-11 h-11 rounded-2xl glass-subtle flex items-center justify-center relative shadow-2xs cursor-default"
            >
              <div
                className={`w-7 h-7 rounded-xl bg-linear-to-br ${activeUser.avatarBg} text-white font-display font-bold text-[10px] flex items-center justify-center`}
              >
                {activeUser.avatarInitials}
              </div>
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full ring-2 ring-white ${
                  activeUser.role === 'approver'
                    ? 'bg-success'
                    : activeUser.role === 'jury'
                      ? 'bg-secondary'
                      : 'bg-primary'
                }`}
                aria-hidden="true"
              />
            </div>
          ) : (
            <motion.div
              initial={prefersReduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
              className="rounded-xl glass-subtle px-3 py-2 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#5B7290]">
                  Peran Aktif (Demo)
                </div>
                <div className="text-xs font-bold text-[#25354C] truncate">{activeUser.title}</div>
              </div>
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  activeUser.role === 'approver'
                    ? 'bg-success'
                    : activeUser.role === 'jury'
                      ? 'bg-secondary'
                      : 'bg-primary'
                }`}
                aria-hidden="true"
              />
            </motion.div>
          )}
        </div>

        {/* Navigation Links (Desktop uses LayoutGroup for layoutId indicator; Mobile skips LayoutGroup to avoid measureScroll reflow) */}
        {(() => {
          const navEl = (
            <nav aria-label="Navigasi utama" className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-1.5 space-y-3.5">
              {renderNavList(primaryItems, layoutSuffix, isCollapsedView)}
              <div className="border-t border-white/70 pt-3">
                <AnimatePresence initial={false}>
                  {!isCollapsedView && (
                    <motion.div
                      initial={prefersReduced ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.16 }}
                      className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#7A8DA4] whitespace-nowrap"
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

        {/* Bottom Glass Promo Card (compact so all nav items including Dokumentasi fit above fold) */}
        <div className="p-3 pt-1.5">
          {!isCollapsedView ? (
            <motion.div
              initial={prefersReduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
              className="relative overflow-hidden rounded-2xl glass-subtle bg-white/60 dark:bg-transparent p-3 shadow-[0_8px_22px_-10px_rgba(14,116,184,0.20)]"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white/90 border border-powder shadow-xs flex items-center justify-center text-primary-deep shrink-0">
                  <FilePlus2 className="w-4 h-4" />
                </div>
                <p className="text-[11px] font-semibold text-ink leading-snug">
                  Persetujuan lebih terstruktur, transparan, dan cepat.
                </p>
              </div>
              <Link
                to={activeUser.role === 'approver' ? '/approval-inbox' : '/pengajuan-saya/baru'}
                onClick={() => setMobileOpen(false)}
                className="mt-2.5 w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-linear-to-r from-sky-600 to-cyan-600 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:from-sky-700 hover:to-cyan-700 transition-[background-color,box-shadow,transform] duration-150"
              >
                <span>
                  {activeUser.role === 'approver' ? 'Buka Antrean Inbox' : 'Buat Pengajuan'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </motion.div>
          ) : (
            <div className="flex justify-center">
              <Link
                to={activeUser.role === 'approver' ? '/approval-inbox' : '/pengajuan-saya/baru'}
                onMouseEnter={(e) =>
                  showCollapsedTooltip(
                    e.currentTarget,
                    activeUser.role === 'approver' ? 'Buka Antrean Inbox' : 'Buat Pengajuan Baru',
                  )
                }
                onMouseLeave={hideCollapsedTooltip}
                aria-label={
                  activeUser.role === 'approver' ? 'Buka Antrean Inbox' : 'Buat Pengajuan Baru'
                }
                className="w-11 h-11 rounded-2xl bg-linear-to-br from-primary to-secondary text-white flex items-center justify-center shadow-md hover:scale-105 transition-transform"
              >
                <FilePlus2 className="w-5 h-5" />
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop & Tablet Sidebar (Persistent — Stage 1 entrance on mount + smooth width resize) */}
      <motion.aside
        ref={asideRef}
        initial={
          prefersReduced
            ? { opacity: 0, width: collapsed ? 88 : 260 }
            : { opacity: 0, x: -24, width: collapsed ? 88 : 260 }
        }
        animate={{ opacity: 1, x: 0, width: collapsed ? 88 : 260 }}
        transition={{
          opacity: { duration: prefersReduced ? 0.12 : 0.28, delay: prefersReduced ? 0 : 0.12 },
          x: { duration: 0.48, delay: 0.16, ease: MOTION_EASE },
          width: {
            duration: prefersReduced ? 0.08 : MOTION_TIMINGS.sidebarResize,
            ease: MOTION_EASE,
          },
        }}
        className="hidden md:flex flex-col shrink-0 sticky top-4 h-[calc(100vh-2rem)] z-20 glass-sidebar rounded-3xl"
      >
        <div className="rounded-3xl h-full overflow-hidden">
          {sidebarInner(false)}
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
              <div className="text-xs font-bold text-[#25354C]">{tooltip.label}</div>
              {tooltip.sublabel && (
                <div className="text-[11px] font-medium text-[#5B7290]">{tooltip.sublabel}</div>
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
              <div className="glass-floating rounded-3xl h-full overflow-hidden">
                {sidebarInner(true)}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
