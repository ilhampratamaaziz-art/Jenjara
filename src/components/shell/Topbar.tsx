import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Bell,
  CheckCheck,
  ChevronDown,
  HelpCircle,
  Menu,
  Search,
  Settings,
  Shield,
  Sparkles,
  UserCheck,
  UserCircle2,
} from 'lucide-react';
import { formatRelativeTimeID } from '../../core/formatters';
import { DEMO_PERSONAS } from '../../core/seedData';
import {
  DropdownTransition,
  initialShellReducedVariants,
  initialTopbarVariants,
  useInitialLoad,
} from '../../motion';
import { useIsDesktopMd } from '../../core/theme/useIsDesktopMd';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { CinematicLogoBurst } from '../intro/CinematicBurst';
import { BRAND_EMBLEM_LAYOUT_ID, BrandLogoMark } from '../ui/BrandLogo';

export function Topbar() {
  const navigate = useNavigate();
  const activeUser = useWorkspaceStore((s) => s.getActiveUser());
  const setActivePersona = useWorkspaceStore((s) => s.setActivePersona);
  const notifications = useWorkspaceStore((s) => s.notifications);
  const markAllNotificationsRead = useWorkspaceStore((s) => s.markAllNotificationsRead);
  const markNotificationRead = useWorkspaceStore((s) => s.markNotificationRead);
  const setMobileMenuOpen = useWorkspaceStore((s) => s.setMobileMenuOpen);
  const setSearchModalOpen = useWorkspaceStore((s) => s.setSearchModalOpen);
  const setSettingsModalOpen = useWorkspaceStore((s) => s.setSettingsModalOpen);

  const [notifOpen, setNotifOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);
  const isDesktopMd = useIsDesktopMd();
  const prefersReduced = useReducedMotion();
  const isInitialReveal = useInitialLoad();

  const notifRef = useRef<HTMLDivElement>(null);
  const roleRef = useRef<HTMLDivElement>(null);
  const roleTriggerRef = useRef<HTMLButtonElement>(null);
  const roleItemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    if (!roleOpen) return;
    const activeIdx = Math.max(0, DEMO_PERSONAS.findIndex((p) => p.id === activeUser.id));
    const frame = window.requestAnimationFrame(() => {
      roleItemRefs.current[activeIdx]?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [roleOpen, activeUser.id]);

  // Global Ctrl+K / Cmd+K shortcut for search & outside click handler for dropdowns
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchModalOpen(true);
      }
      if (e.key === 'Escape') {
        setNotifOpen(false);
        if (roleOpen) {
          setRoleOpen(false);
          roleTriggerRef.current?.focus();
        }
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (roleRef.current && !roleRef.current.contains(e.target as Node)) {
        setRoleOpen(false);
      }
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

  return (
    <motion.header
      variants={prefersReduced ? initialShellReducedVariants : initialTopbarVariants}
      initial="initial"
      animate="animate"
      className="sticky top-3 z-30 glass-topbar rounded-xl px-2.5 sm:px-4 py-2 flex items-center justify-between gap-2 sm:gap-3"
    >
      {/* Left: Mobile Menu + Global Search Trigger */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 flex-1 min-w-0">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Buka menu navigasi"
          className="md:hidden min-w-11 min-h-11 inline-flex items-center justify-center rounded-xl text-ink-muted hover:bg-surface-hover hover:text-ink transition-colors cursor-pointer shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        {!isDesktopMd && (
          <span className="relative inline-flex items-center justify-center md:hidden shrink-0">
            <CinematicLogoBurst active={isInitialReveal} />
            <BrandLogoMark sizePx={26} layoutId={BRAND_EMBLEM_LAYOUT_ID} className="relative z-10" />
          </span>
        )}

        <button
          type="button"
          onClick={() => setSearchModalOpen(true)}
          className="group flex items-center justify-center lg:justify-between gap-2 lg:gap-3 w-11 h-11 lg:w-auto lg:flex-1 min-w-0 lg:max-w-md lg:h-10 px-0 lg:px-3.5 rounded-xl glass-subtle hover:border-primary/60 text-left transition-[border-color,background-color] duration-150 cursor-pointer overflow-hidden shrink-0 lg:shrink"
          aria-label="Cari pengajuan, nomor, atau pemohon (Ctrl+K)"
        >
          <span className="flex items-center justify-center lg:justify-start gap-2 min-w-0 lg:flex-1 overflow-hidden">
            <Search
              className="w-4 h-4 text-ink-subtle group-hover:text-primary shrink-0 transition-colors"
              aria-hidden="true"
            />
            <span className="text-sm text-ink-subtle truncate hidden lg:inline xl:hidden">
              Cari pengajuan
            </span>
            <span className="text-sm text-ink-subtle truncate hidden xl:inline">
              Cari pengajuan, user, atau dokumen
            </span>
          </span>
          <kbd className="hidden lg:inline-flex items-center px-2 py-0.5 text-[11px] font-semibold text-ink-muted bg-surface border border-border-soft rounded-md shrink-0">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Right: Notification, Help, Settings, Profile + Role Switcher */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Notifications */}
        <div className="sm:relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setRoleOpen(false);
            }}
            aria-label={`Notifikasi${unreadCount > 0 ? `, ${unreadCount} belum dibaca` : ''}`}
            aria-expanded={notifOpen}
            className="relative min-w-11 min-h-11 md:min-w-0 md:min-h-0 md:p-2 inline-flex items-center justify-center rounded-xl text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <Bell className="w-4.75 h-4.75" />
            {unreadCount > 0 && (
              <span
                className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-primary ring-2 ring-[#181714]"
                aria-hidden="true"
              />
            )}
          </button>

          <AnimatePresence>
            {notifOpen && (
              <DropdownTransition className="absolute inset-x-0 top-full mt-2.5 w-auto sm:inset-x-auto sm:right-0 sm:top-auto sm:w-90 glass-dropdown rounded-2xl overflow-hidden z-40">
                <div className="flex items-center justify-between px-4 py-3 border-b border-border-soft">
                  <div>
                    <h3 className="font-display text-sm font-bold text-ink">Notifikasi</h3>
                    <p className="text-[11px] text-ink-muted">
                      {unreadCount > 0 ? `${unreadCount} pembaruan belum dibaca` : 'Semua sudah dibaca'}
                    </p>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary-deep hover:underline cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Tandai dibaca
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-border-soft">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-ink-muted">
                      Belum ada notifikasi aktivitas.
                    </div>
                  ) : (
                    notifications.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(item.id);
                          setNotifOpen(false);
                          if (item.submissionId) {
                            navigate(`/pengajuan/${item.submissionId}`);
                          }
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-surface-hover transition-colors flex items-start gap-3 cursor-pointer ${
                          !item.read ? 'bg-powder/45' : ''
                        }`}
                      >
                        <span
                          className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                            item.tone === 'success'
                              ? 'bg-success'
                              : item.tone === 'danger'
                                ? 'bg-danger'
                                : item.tone === 'warning'
                                  ? 'bg-warning'
                                  : 'bg-primary'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-ink leading-snug">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-ink-muted mt-0.5 line-clamp-2">
                            {item.message}
                          </p>
                          <p className="text-[10px] font-medium text-ink-subtle mt-1">
                            {formatRelativeTimeID(item.timestamp)}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </DropdownTransition>
            )}
          </AnimatePresence>
        </div>

        {/* Help shortcut */}
        <button
          type="button"
          onClick={() => navigate('/bantuan')}
          aria-label="Bantuan dan panduan"
          title="Bantuan & Panduan"
          className="hidden sm:inline-flex p-2 rounded-xl text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors cursor-pointer"
        >
          <HelpCircle className="w-4.75 h-4.75" />
        </button>

        {/* Settings Trigger */}
        <button
          type="button"
          onClick={() => setSettingsModalOpen(true)}
          aria-label="Pengaturan workspace"
          title="Pengaturan"
          className="min-w-11 min-h-11 md:min-w-0 md:min-h-0 md:p-2 inline-flex items-center justify-center rounded-xl text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors cursor-pointer"
        >
          <Settings className="w-4.75 h-4.75" />
        </button>

        {/* Divider */}
        <div className="hidden sm:block h-6 w-px bg-border-soft" aria-hidden="true" />

        {/* Profile & Role Switcher */}
        <div className="relative" ref={roleRef}>
          <button
            ref={roleTriggerRef}
            type="button"
            onClick={() => {
              setRoleOpen((v) => !v);
              setNotifOpen(false);
            }}
            aria-expanded={roleOpen}
            aria-haspopup="menu"
            aria-controls="role-switcher-menu"
            aria-label="Ganti peran dan profil pengguna"
            className="flex items-center gap-1 sm:gap-2.5 min-h-11 md:min-h-0 pl-1.5 pr-1.5 sm:pl-1.5 sm:pr-2.5 py-1 rounded-xl glass-subtle hover:border-border-strong transition-colors cursor-pointer"
          >
            <div className="w-7.5 h-7.5 sm:w-8 sm:h-8 rounded-full bg-[#242019] border border-[#5E4B2C]/80 text-[#D6BD8A] font-display font-semibold text-xs flex items-center justify-center shrink-0">
              {activeUser.avatarInitials}
            </div>
            <div className="hidden sm:block text-left leading-tight max-w-35">
              <div className="text-xs font-medium text-ink truncate">{activeUser.name}</div>
              <div className="text-[11px] font-normal text-ink-muted truncate">
                {activeUser.title}
              </div>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-ink-subtle transition-transform duration-200 ${
                roleOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          <AnimatePresence>
            {roleOpen && (
              <DropdownTransition className="absolute right-0 mt-2.5 w-72.5 sm:w-80 glass-dropdown rounded-2xl overflow-hidden z-40">
                <div className="px-4 py-3 border-b border-border-soft bg-surface-soft">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
                    <Sparkles className="w-3.5 h-3.5 text-primary-deep" />
                    Ganti Peran
                  </div>
                  <p className="text-[11px] text-ink-muted mt-0.5">
                    Pilih peran untuk meninjau alur pengajuan dan persetujuan berjenjang.
                  </p>
                </div>

                <div
                  id="role-switcher-menu"
                  role="menu"
                  aria-label="Pilih peran"
                  onKeyDown={handleRoleMenuKeyDown}
                  className="p-2 space-y-1"
                >
                  {DEMO_PERSONAS.map((persona, idx) => {
                    const isSelected = persona.id === activeUser.id;
                    const RoleIcon =
                      persona.role === 'approver'
                        ? UserCheck
                        : persona.role === 'jury'
                          ? Shield
                          : UserCircle2;
                    return (
                      <button
                        key={persona.id}
                        ref={(el) => {
                          roleItemRefs.current[idx] = el;
                        }}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isSelected}
                        onClick={() => {
                          setActivePersona(persona.id);
                          setRoleOpen(false);
                          roleTriggerRef.current?.focus();
                        }}
                        className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-powder border border-primary/35'
                            : 'hover:bg-surface-hover border border-transparent'
                        }`}
                      >
                        <div className="w-9 h-9 rounded-lg bg-surface-soft border border-border-strong text-ink font-display font-medium text-xs flex items-center justify-center shrink-0">
                          {persona.avatarInitials}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-ink truncate flex items-center gap-1.5">
                            <span>{persona.name}</span>
                          </div>
                          <div className="text-[11px] text-ink-muted truncate flex items-center gap-1">
                            <RoleIcon className="w-3 h-3 shrink-0" />
                            <span>{persona.title}</span>
                          </div>
                        </div>
                        {isSelected && (
                          <span className="px-2 py-0.5 rounded-full bg-primary text-[#101010] text-[10px] font-bold shrink-0">
                            Aktif
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="px-4 py-2.5 border-t border-border-soft bg-surface-soft text-[10px] text-ink-subtle">
                  Simulasi peran lokal untuk meninjau alur kerja organisasi.
                </div>
              </DropdownTransition>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.header>
  );
}
