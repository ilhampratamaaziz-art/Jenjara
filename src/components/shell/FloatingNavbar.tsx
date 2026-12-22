import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import {
  Bell,
  BookOpen,
  CheckCheck,
  ChevronDown,
  ClipboardList,
  FileText,
  HelpCircle,
  History,
  Home,
  Inbox,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  UserCircle2,
  X,
} from 'lucide-react';
import { canApproverActOnSubmission } from '../../core/routingEngine';
import { formatRelativeTimeID } from '../../core/formatters';
import { DEMO_PERSONAS } from '../../core/seedData';
import { useIsDesktopMd } from '../../core/theme/useIsDesktopMd';
import {
  DropdownTransition,
  MOTION_EASE,
  NavigationIndicator,
  useInitialLoad,
} from '../../motion';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { CinematicLogoBurst } from '../intro/CinematicBurst';
import { BRAND_EMBLEM_LAYOUT_ID, BrandLogo, BrandLogoMark } from '../ui/BrandLogo';

const MAKER_PERSONA_ID = 'usr-ku-01'; // Dr. Andi Saputra (Kepala Unit)
const CHECKER_PERSONA_ID = 'usr-dir-01'; // Ir. Hendra Wijaya (Direktur)

interface NavItem {
  id: string;
  label: string;
  shortLabel?: string;
  to: string;
  icon: typeof Home;
  matchPrefixes: string[];
  badge?: number;
}

/**
 * Floating Top Navigation for Demo Mode.
 * Replaces the left sidebar with a translucent glass navbar floating near the top edge.
 * Does NOT affect Production Mode (`ProductionShell.tsx`).
 */
export function FloatingNavbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const prefersReduced = useReducedMotion();
  const isDesktopMd = useIsDesktopMd();
  const isInitialReveal = useInitialLoad();

  const submissions = useWorkspaceStore((s) => s.submissions);
  const delegations = useWorkspaceStore((s) => s.delegations);
  const ruleChangeRequests = useWorkspaceStore((s) => s.ruleChangeRequests);
  const notifications = useWorkspaceStore((s) => s.notifications);
  const activeUser = useWorkspaceStore((s) => s.getActiveUser());
  const setActivePersona = useWorkspaceStore((s) => s.setActivePersona);
  const markAllNotificationsRead = useWorkspaceStore((s) => s.markAllNotificationsRead);
  const markNotificationRead = useWorkspaceStore((s) => s.markNotificationRead);
  const mobileOpen = useWorkspaceStore((s) => s.mobileMenuOpen);
  const setMobileOpen = useWorkspaceStore((s) => s.setMobileMenuOpen);
  const setSearchModalOpen = useWorkspaceStore((s) => s.setSearchModalOpen);
  const setSettingsModalOpen = useWorkspaceStore((s) => s.setSettingsModalOpen);

  const [moreOpen, setMoreOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);

  const moreRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const roleRef = useRef<HTMLDivElement>(null);
  const roleTriggerRef = useRef<HTMLButtonElement>(null);
  const roleItemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const inboxCount = useMemo(() => {
    if (activeUser.role !== 'approver') return 0;
    return submissions.filter((sub) => canApproverActOnSubmission(sub, activeUser, delegations))
      .length;
  }, [submissions, activeUser, delegations]);

  const pendingPolicyCount = useMemo(
    () => ruleChangeRequests.filter((r) => r.status === 'PENDING').length,
    [ruleChangeRequests],
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const primaryItems: NavItem[] = useMemo(
    () => [
      { id: 'dashboard', label: 'Dashboard', to: '/', icon: Home, matchPrefixes: ['/'] },
      {
        id: 'submissions',
        label: 'Pengajuan Saya',
        shortLabel: 'Pengajuan',
        to: '/pengajuan-saya',
        icon: FileText,
        matchPrefixes: ['/pengajuan-saya', '/pengajuan/'],
      },
      {
        id: 'inbox',
        label: 'Approval Inbox',
        shortLabel: 'Inbox',
        to: '/approval-inbox',
        icon: Inbox,
        matchPrefixes: ['/approval-inbox'],
        badge: inboxCount > 0 ? inboxCount : undefined,
      },
      {
        id: 'history',
        label: 'Riwayat Persetujuan',
        shortLabel: 'Riwayat',
        to: '/riwayat-persetujuan',
        icon: History,
        matchPrefixes: ['/riwayat-persetujuan'],
      },
      {
        id: 'governance',
        label: 'Governance Control Center',
        shortLabel: 'Governance',
        to: '/tata-kelola/aturan',
        icon: ShieldCheck,
        matchPrefixes: ['/tata-kelola/aturan', '/governance'],
        badge: pendingPolicyCount > 0 && activeUser.role === 'approver' ? pendingPolicyCount : undefined,
      },
    ],
    [inboxCount, pendingPolicyCount, activeUser.role],
  );

  const secondaryGovernanceItems: NavItem[] = useMemo(
    () => [
      {
        id: 'delegations',
        label: 'Delegasi Kewenangan',
        to: '/delegasi',
        icon: UserCheck,
        matchPrefixes: ['/delegasi'],
      },
      {
        id: 'audit-trail',
        label: 'Audit Trail',
        to: '/audit-trail',
        icon: ClipboardList,
        matchPrefixes: ['/audit-trail'],
      },
    ],
    [],
  );

  const supportItems: NavItem[] = useMemo(
    () => [
      {
        id: 'simulator',
        label: 'Simulator Jalur',
        to: '/simulator-jalur',
        icon: SlidersHorizontal,
        matchPrefixes: ['/simulator-jalur'],
      },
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
    ],
    [],
  );

  const isActive = (item: NavItem) => {
    if (item.to === '/') return location.pathname === '/';
    return item.matchPrefixes.some((p) => location.pathname.startsWith(p));
  };

  const isMoreActive = [...secondaryGovernanceItems, ...supportItems].some(isActive);

  useEffect(() => {
    if (!roleOpen) return;
    const activeIdx = Math.max(0, DEMO_PERSONAS.findIndex((p) => p.id === activeUser.id));
    const frame = window.requestAnimationFrame(() => {
      roleItemRefs.current[activeIdx]?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [roleOpen, activeUser.id]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('keydown', onEsc);
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen, setMobileOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchModalOpen(true);
      }
      if (e.key === 'Escape') {
        setMoreOpen(false);
        setNotifOpen(false);
        if (roleOpen) {
          setRoleOpen(false);
          roleTriggerRef.current?.focus();
        }
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (moreRef.current && !moreRef.current.contains(target)) setMoreOpen(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (roleRef.current && !roleRef.current.contains(target)) setRoleOpen(false);
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [setSearchModalOpen, roleOpen]);

  const handleRoleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const count = DEMO_PERSONAS.length;
    if (count === 0) return;
    const currentIdx = roleItemRefs.current.findIndex((el) => el === document.activeElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      roleItemRefs.current[(currentIdx + 1) % count]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      roleItemRefs.current[(currentIdx - 1 + count) % count]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      roleItemRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      roleItemRefs.current[count - 1]?.focus();
    } else if (e.key === 'Tab') {
      setRoleOpen(false);
    }
  };

  const isMakerQuickActive = activeUser.id === MAKER_PERSONA_ID;
  const isCheckerQuickActive = activeUser.id === CHECKER_PERSONA_ID;

  const roleSummaryBadge =
    activeUser.id === MAKER_PERSONA_ID
      ? 'Maker'
      : activeUser.id === CHECKER_PERSONA_ID
        ? 'Checker'
        : activeUser.role === 'jury'
          ? 'Auditor'
          : activeUser.role === 'approver'
            ? 'Approver'
            : 'Pemohon';

  return (
    <>
      <div className="fixed inset-x-0 top-3 sm:top-4 lg:top-5 z-30 flex justify-center px-3 sm:px-5 lg:px-6 pointer-events-none">
        <motion.header
          initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: MOTION_EASE }}
          className="pointer-events-auto relative w-full max-w-[1280px] h-14 px-2.5 sm:px-3.5 lg:px-4 rounded-full bg-[#181714]/78 backdrop-blur-lg border border-border-strong/80 shadow-[0_14px_38px_-10px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(214,189,138,0.12)] flex items-center justify-between gap-2 lg:gap-3"
        >
          {/* Left: Mobile Menu Toggle + Brand */}
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              aria-expanded={mobileOpen}
              className="lg:hidden min-w-10 min-h-10 inline-flex items-center justify-center rounded-full text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <Link
              to="/"
              className="relative inline-flex items-center gap-2 rounded-full pl-0.5 pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shrink-0"
            >
              {isDesktopMd ? (
                <>
                  <CinematicLogoBurst active={isInitialReveal} />
                  <BrandLogoMark
                    sizePx={30}
                    layoutId={BRAND_EMBLEM_LAYOUT_ID}
                    className="relative z-10"
                  />
                  <span className="leading-tight min-w-0">
                    <span className="block font-display font-bold text-sm tracking-tight text-ink">
                      JENJARA
                    </span>
                    <span className="hidden 2xl:block text-[10px] font-normal text-ink-muted whitespace-nowrap">
                      Sistem Persetujuan Organisasi
                    </span>
                  </span>
                </>
              ) : (
                <>
                  <CinematicLogoBurst active={isInitialReveal} />
                  <BrandLogoMark
                    sizePx={28}
                    layoutId={BRAND_EMBLEM_LAYOUT_ID}
                    className="relative z-10"
                  />
                  <span className="font-display font-bold text-sm tracking-tight text-ink">
                    JENJARA
                  </span>
                </>
              )}
            </Link>
          </div>

          {/* Center: Desktop Floating Horizontal Nav */}
          <nav
            aria-label="Navigasi utama"
            className="hidden lg:flex items-center gap-1 min-w-0"
          >
            <LayoutGroup id="jenjara-floating-nav">
              {primaryItems.map((item) => {
                const active = isActive(item);
                const Icon = item.icon;
                // Keep 1024px capsule spacious by folding Riwayat into Lainnya below xl (1280px).
                const visibilityClass = item.id === 'history' ? 'hidden xl:inline-flex' : 'inline-flex';
                return (
                  <Link
                    key={item.id}
                    to={item.to}
                    aria-label={item.label}
                    aria-current={active ? 'page' : undefined}
                    className={`relative px-2.5 xl:px-3 py-1.5 rounded-full text-xs xl:text-[13px] whitespace-nowrap ${visibilityClass} items-center gap-1.5 transition-colors duration-150 select-none ${
                      active
                        ? 'text-ink font-semibold'
                        : 'text-ink-muted font-medium hover:text-ink hover:bg-surface-hover/70'
                    }`}
                  >
                    {active && (
                      <NavigationIndicator
                        layoutId="jenjara-floating-nav-indicator"
                        className="absolute inset-0 rounded-full bg-linear-to-b from-[#2E2619] to-[#211C13] border border-primary/50 shadow-[inset_0_1px_0_rgba(214,189,138,0.14)]"
                      />
                    )}
                    <Icon
                      className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                        active ? 'text-primary-deep' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span className="relative z-10">{item.shortLabel ?? item.label}</span>
                    {item.badge !== undefined && (
                      <span
                        className={`relative z-10 min-w-4.5 h-4.5 px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center ${
                          active
                            ? 'bg-primary text-canvas'
                            : 'bg-surface-soft text-primary-deep border border-border-strong'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}

              {/* Grouped "Lainnya" Dropdown */}
              <div ref={moreRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen((v) => !v);
                    setNotifOpen(false);
                    setRoleOpen(false);
                  }}
                  aria-haspopup="menu"
                  aria-expanded={moreOpen}
                  className={`relative px-2.5 xl:px-3 py-1.5 rounded-full text-xs xl:text-[13px] whitespace-nowrap inline-flex items-center gap-1 transition-colors duration-150 cursor-pointer select-none ${
                    isMoreActive
                      ? 'text-ink font-semibold bg-[#2A2317] border border-primary/45'
                      : 'text-ink-muted font-medium hover:text-ink hover:bg-surface-hover/70 border border-transparent'
                  }`}
                >
                  <span>Lainnya</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      moreOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                <AnimatePresence>
                  {moreOpen && (
                    <DropdownTransition className="absolute left-0 top-full mt-3 w-60 rounded-2xl glass-dropdown p-2 z-40 space-y-2">
                      <div role="menu" aria-label="Menu tambahan">
                        <Link
                          role="menuitem"
                          to="/riwayat-persetujuan"
                          onClick={() => setMoreOpen(false)}
                          aria-current={location.pathname.startsWith('/riwayat-persetujuan') ? 'page' : undefined}
                          className={`xl:hidden flex items-center gap-2.5 px-2.5 py-2 mb-1.5 rounded-xl text-xs font-medium transition-colors ${
                            location.pathname.startsWith('/riwayat-persetujuan')
                              ? 'bg-[#2B2316] text-primary-deep border border-primary/40'
                              : 'text-ink hover:bg-surface-hover border border-transparent'
                          }`}
                        >
                          <History className="w-4 h-4 shrink-0 text-primary" aria-hidden="true" />
                          <span>Riwayat Persetujuan</span>
                        </Link>
                        <div className="px-2.5 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                          Tata Kelola
                        </div>
                        {secondaryGovernanceItems.map((item) => {
                          const active = isActive(item);
                          const Icon = item.icon;
                          return (
                            <Link
                              key={item.id}
                              role="menuitem"
                              to={item.to}
                              onClick={() => setMoreOpen(false)}
                              aria-current={active ? 'page' : undefined}
                              className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                                active
                                  ? 'bg-[#2B2316] text-primary-deep border border-primary/40'
                                  : 'text-ink hover:bg-surface-hover border border-transparent'
                              }`}
                            >
                              <Icon className="w-4 h-4 shrink-0 text-primary" aria-hidden="true" />
                              <span>{item.label}</span>
                            </Link>
                          );
                        })}

                        <div className="border-t border-border-soft my-1.5" />

                        <div className="px-2.5 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                          Panduan &amp; Alat
                        </div>
                        {supportItems.map((item) => {
                          const active = isActive(item);
                          const Icon = item.icon;
                          return (
                            <Link
                              key={item.id}
                              role="menuitem"
                              to={item.to}
                              onClick={() => setMoreOpen(false)}
                              aria-current={active ? 'page' : undefined}
                              className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                                active
                                  ? 'bg-[#2B2316] text-primary-deep border border-primary/40'
                                  : 'text-ink hover:bg-surface-hover border border-transparent'
                              }`}
                            >
                              <Icon className="w-4 h-4 shrink-0 text-ink-muted" aria-hidden="true" />
                              <span>{item.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    </DropdownTransition>
                  )}
                </AnimatePresence>
              </div>
            </LayoutGroup>
          </nav>

          {/* Right: Actions + Maker/Checker Switcher */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Search trigger */}
            <button
              type="button"
              onClick={() => setSearchModalOpen(true)}
              aria-label="Cari pengajuan, user, atau dokumen"
              title="Pencarian cepat (Ctrl+K)"
              className="min-w-10 min-h-10 sm:min-w-9 sm:min-h-9 inline-flex items-center justify-center rounded-full text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
            </button>

            {/* Notifications Dropdown */}
            <div ref={notifRef} className="sm:relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setRoleOpen(false);
                  setMoreOpen(false);
                }}
                aria-label="Notifikasi"
                aria-expanded={notifOpen}
                className="relative min-w-10 min-h-10 sm:min-w-9 sm:min-h-9 inline-flex items-center justify-center rounded-full text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-4 h-4 px-1 rounded-full bg-danger text-white text-[9px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <DropdownTransition className="absolute inset-x-0 top-full mt-3 sm:inset-x-auto sm:right-0 w-auto sm:w-90 rounded-2xl glass-dropdown z-40 overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-border-soft">
                      <div>
                        <div className="font-display text-sm font-bold text-ink">Notifikasi</div>
                        <div className="text-[11px] text-ink-muted">
                          {unreadCount > 0 ? `${unreadCount} belum dibaca` : 'Semua sudah dibaca'}
                        </div>
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-deep hover:underline cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          Tandai semua
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-border-soft">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-ink-muted">
                          Belum ada notifikasi.
                        </div>
                      ) : (
                        notifications.slice(0, 8).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              markNotificationRead(n.id);
                              setNotifOpen(false);
                              if (n.submissionId) navigate(`/pengajuan/${n.submissionId}`);
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-surface-hover transition-colors cursor-pointer ${
                              !n.read ? 'bg-[#211E17]' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-semibold text-ink">{n.title}</span>
                              <span className="text-[10px] text-ink-subtle whitespace-nowrap">
                                {formatRelativeTimeID(n.timestamp)}
                              </span>
                            </div>
                            <p className="text-[11px] text-ink-muted mt-0.5 line-clamp-2">
                              {n.message}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </DropdownTransition>
                )}
              </AnimatePresence>
            </div>

            {/* Settings button (sm+) */}
            <button
              type="button"
              onClick={() => setSettingsModalOpen(true)}
              aria-label="Pengaturan"
              title="Pengaturan Demo"
              className="hidden sm:inline-flex min-w-9 min-h-9 items-center justify-center rounded-full text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="hidden sm:block w-px h-5 bg-border-soft mx-0.5" aria-hidden="true" />

            {/* Role Switcher (with Maker/Checker Quick Controls) */}
            <div ref={roleRef} className="relative">
              <button
                ref={roleTriggerRef}
                type="button"
                onClick={() => {
                  setRoleOpen((v) => !v);
                  setNotifOpen(false);
                  setMoreOpen(false);
                }}
                aria-haspopup="menu"
                aria-controls="role-switcher-menu"
                aria-expanded={roleOpen}
                className="min-h-10 sm:min-h-9 pl-1 pr-2.5 py-1 rounded-full bg-surface-soft/90 hover:bg-surface-hover border border-border-soft hover:border-primary/50 inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-full bg-powder border border-primary/45 text-primary-deep font-display font-bold text-[11px] flex items-center justify-center shrink-0">
                  {activeUser.avatarInitials}
                </span>
                <span className="hidden xl:flex flex-col items-start leading-tight max-w-28 min-w-0">
                  <span className="text-[11px] font-semibold text-ink truncate w-full text-left">
                    {activeUser.name}
                  </span>
                  <span className="text-[10px] font-medium text-primary-deep truncate w-full text-left">
                    {roleSummaryBadge} • Demo
                  </span>
                </span>
                <span className="hidden sm:inline xl:hidden text-[11px] font-semibold text-primary-deep">
                  {roleSummaryBadge}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-ink-muted transition-transform duration-150 ${
                    roleOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              <AnimatePresence>
                {roleOpen && (
                  <DropdownTransition className="absolute right-0 top-full mt-3 w-[min(92vw,300px)] rounded-2xl glass-dropdown z-40 p-2.5 space-y-2.5">
                    {/* Quick Maker / Checker Toggle */}
                    <div className="rounded-xl bg-surface-soft border border-border-soft p-2 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 px-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                          Simulasi Governance
                        </span>
                        <span className="text-[9px] font-semibold text-primary-deep inline-flex items-center gap-1">
                          <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                          Frontend
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setActivePersona(MAKER_PERSONA_ID);
                            setRoleOpen(false);
                            roleTriggerRef.current?.focus();
                          }}
                          className={`min-h-9 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                            isMakerQuickActive
                              ? 'bg-primary text-canvas border-primary'
                              : 'bg-surface text-ink-muted border-border-soft hover:text-ink hover:border-primary/50'
                          }`}
                        >
                          Maker
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActivePersona(CHECKER_PERSONA_ID);
                            setRoleOpen(false);
                            roleTriggerRef.current?.focus();
                          }}
                          className={`min-h-9 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                            isCheckerQuickActive
                              ? 'bg-primary text-canvas border-primary'
                              : 'bg-surface text-ink-muted border-border-soft hover:text-ink hover:border-primary/50'
                          }`}
                        >
                          Checker
                        </button>
                      </div>
                    </div>

                    {/* All Demo Personas */}
                    <div
                      id="role-switcher-menu"
                      role="menu"
                      aria-label="Pilih persona simulasi"
                      onKeyDown={handleRoleMenuKeyDown}
                      className="space-y-1"
                    >
                      <div className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle flex items-center gap-1">
                        <UserCircle2 className="w-3 h-3" aria-hidden="true" />
                        Ganti Persona Demo
                      </div>
                      {DEMO_PERSONAS.map((persona, idx) => {
                        const selected = persona.id === activeUser.id;
                        return (
                          <button
                            key={persona.id}
                            ref={(el) => {
                              roleItemRefs.current[idx] = el;
                            }}
                            type="button"
                            role="menuitemradio"
                            aria-checked={selected}
                            onClick={() => {
                              setActivePersona(persona.id);
                              setRoleOpen(false);
                              roleTriggerRef.current?.focus();
                            }}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer border ${
                              selected
                                ? 'bg-[#2B2316] border-primary/50 text-ink'
                                : 'bg-transparent border-transparent text-ink-muted hover:bg-surface-hover hover:text-ink'
                            }`}
                          >
                            <span className="w-7 h-7 rounded-lg bg-surface-soft border border-border-soft text-[11px] font-bold text-primary-deep flex items-center justify-center shrink-0">
                              {persona.avatarInitials}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-xs font-semibold text-ink truncate">
                                {persona.name}
                              </span>
                              <span className="block text-[10px] text-ink-muted truncate">
                                {persona.title}
                              </span>
                            </span>
                            {selected && (
                              <span className="text-[10px] font-bold text-primary-deep shrink-0">
                                Aktif
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </DropdownTransition>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.header>
      </div>

      {/* Mobile & Tablet Navigation Sheet */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-black/70"
              aria-hidden="true"
            />
            <motion.aside
              initial={prefersReduced ? { opacity: 1 } : { x: '-100%' }}
              animate={{ x: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { x: '-100%' }}
              transition={{ duration: 0.24, ease: MOTION_EASE }}
              className="relative z-10 w-75 max-w-[88vw] h-full p-3"
              aria-label="Menu navigasi seluler"
            >
              <div className="h-full rounded-2xl glass-floating flex flex-col overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3.5 border-b border-border-soft">
                  <BrandLogo size="sm" />
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label="Tutup navigasi"
                    className="min-w-11 min-h-11 inline-flex items-center justify-center rounded-xl text-ink-muted hover:text-ink hover:bg-surface-hover cursor-pointer"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                {/* Quick Maker / Checker Switch */}
                <div className="px-4 py-3 border-b border-border-soft space-y-2 bg-surface-soft/60">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                    Simulasi Maker / Checker
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActivePersona(MAKER_PERSONA_ID);
                        setMobileOpen(false);
                      }}
                      className={`min-h-10 rounded-xl text-xs font-semibold border cursor-pointer ${
                        isMakerQuickActive
                          ? 'bg-primary text-canvas border-primary'
                          : 'bg-surface text-ink-muted border-border-soft'
                      }`}
                    >
                      Maker
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePersona(CHECKER_PERSONA_ID);
                        setMobileOpen(false);
                      }}
                      className={`min-h-10 rounded-xl text-xs font-semibold border cursor-pointer ${
                        isCheckerQuickActive
                          ? 'bg-primary text-canvas border-primary'
                          : 'bg-surface text-ink-muted border-border-soft'
                      }`}
                    >
                      Checker
                    </button>
                  </div>
                </div>

                {/* Links */}
                <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
                  <div className="space-y-1">
                    <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                      Menu Utama
                    </div>
                    {primaryItems.map((item) => {
                      const active = isActive(item);
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.id}
                          to={item.to}
                          onClick={() => setMobileOpen(false)}
                          aria-current={active ? 'page' : undefined}
                          className={`min-h-11 px-3 py-2 rounded-xl flex items-center gap-2.5 text-sm font-medium border transition-colors ${
                            active
                              ? 'bg-[#2B2316] border-primary/50 text-ink'
                              : 'border-transparent text-ink-muted hover:bg-surface-hover hover:text-ink'
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 shrink-0 ${active ? 'text-primary-deep' : ''}`}
                            aria-hidden="true"
                          />
                          <span className="flex-1 truncate">{item.label}</span>
                          {item.badge !== undefined && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary text-canvas">
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>

                  <div className="border-t border-border-soft pt-3 space-y-1">
                    <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                      Tata Kelola
                    </div>
                    {secondaryGovernanceItems.map((item) => {
                      const active = isActive(item);
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.id}
                          to={item.to}
                          onClick={() => setMobileOpen(false)}
                          aria-current={active ? 'page' : undefined}
                          className={`min-h-11 px-3 py-2 rounded-xl flex items-center gap-2.5 text-sm font-medium border transition-colors ${
                            active
                              ? 'bg-[#2B2316] border-primary/50 text-ink'
                              : 'border-transparent text-ink-muted hover:bg-surface-hover hover:text-ink'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0 text-primary" aria-hidden="true" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>

                  <div className="border-t border-border-soft pt-3 space-y-1">
                    <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                      Panduan &amp; Alat
                    </div>
                    {supportItems.map((item) => {
                      const active = isActive(item);
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.id}
                          to={item.to}
                          onClick={() => setMobileOpen(false)}
                          aria-current={active ? 'page' : undefined}
                          className={`min-h-11 px-3 py-2 rounded-xl flex items-center gap-2.5 text-sm font-medium border transition-colors ${
                            active
                              ? 'bg-[#2B2316] border-primary/50 text-ink'
                              : 'border-transparent text-ink-muted hover:bg-surface-hover hover:text-ink'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>

                {/* Footer: Active User + Settings */}
                <div className="px-4 py-3 border-t border-border-soft flex items-center justify-between gap-2 bg-surface-soft/60">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-ink truncate">
                      {activeUser.name}
                    </div>
                    <div className="text-[11px] text-ink-muted truncate">
                      {activeUser.title}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      setSettingsModalOpen(true);
                    }}
                    aria-label="Pengaturan"
                    className="min-w-10 min-h-10 inline-flex items-center justify-center rounded-xl text-ink-muted hover:text-ink hover:bg-surface-hover cursor-pointer"
                  >
                    <Settings className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
