import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import {
  Bell,
  CheckCheck,
  ChevronDown,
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
import { DropdownTransition } from '../../motion';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';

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

  const notifRef = useRef<HTMLDivElement>(null);
  const roleRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  // Global Ctrl+K / Cmd+K shortcut for search & outside click handler for dropdowns
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchModalOpen(true);
      }
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setRoleOpen(false);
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
  }, [setSearchModalOpen]);

  return (
    <header className="glass-topbar rounded-2xl px-3.5 sm:px-5 py-2.5 flex items-center justify-between gap-3">
      {/* Left: Mobile Menu + Global Search Trigger */}
      <div className="flex items-center gap-2.5 flex-1 min-w-0">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Buka menu navigasi"
          className="md:hidden p-2 rounded-xl text-[#4A5A71] hover:bg-[#DCEEFF]/70 hover:text-[#25354C] transition-colors cursor-pointer shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => setSearchModalOpen(true)}
          className="group flex items-center justify-between gap-2 sm:gap-3 flex-1 min-w-0 max-w-md h-10 px-3 sm:px-3.5 rounded-xl bg-white/75 border border-[#D4E6FA] hover:border-[#78BDF5] hover:bg-white text-left transition-all duration-150 cursor-pointer overflow-hidden"
          aria-label="Cari pengajuan, nomor, atau pemohon (Ctrl+K)"
        >
          <span className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
            <Search
              className="w-4 h-4 text-[#7892B0] group-hover:text-[#4A9AE8] shrink-0 transition-colors"
              aria-hidden="true"
            />
            <span className="text-sm text-[#7E8FA5] truncate sm:hidden">Cari pengajuan...</span>
            <span className="text-sm text-[#7E8FA5] truncate hidden sm:inline">
              Cari pengajuan, nomor, atau pemohon...
            </span>
          </span>
          <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[11px] font-semibold text-[#64748B] bg-[#F1F6FC] border border-[#DCEEFF] rounded-md shrink-0">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Right: Notification, Settings, Profile + Role Switcher */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setRoleOpen(false);
            }}
            aria-label={`Notifikasi${unreadCount > 0 ? `, ${unreadCount} belum dibaca` : ''}`}
            aria-expanded={notifOpen}
            className="relative p-2.5 rounded-xl text-[#4A5A71] hover:text-[#25354C] hover:bg-[#DCEEFF]/65 transition-colors cursor-pointer"
          >
            <Bell className="w-[19px] h-[19px]" />
            {unreadCount > 0 && (
              <span
                className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-[#FF7388] ring-2 ring-white"
                aria-hidden="true"
              />
            )}
          </button>

          <AnimatePresence>
            {notifOpen && (
              <DropdownTransition className="absolute right-0 mt-2.5 w-[320px] sm:w-[360px] glass-floating rounded-2xl overflow-hidden z-40">
                <div className="flex items-center justify-between px-4 py-3 border-b border-[#DCEEFF]/80">
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#25354C]">Notifikasi</h3>
                    <p className="text-[11px] text-[#70829A]">
                      {unreadCount > 0 ? `${unreadCount} pembaruan belum dibaca` : 'Semua sudah dibaca'}
                    </p>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2B7CD3] hover:text-[#1D63B0] cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Tandai dibaca
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-[#E9F2FC]">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#70829A]">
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
                        className={`w-full text-left px-4 py-3 hover:bg-[#DCEEFF]/40 transition-colors flex items-start gap-3 cursor-pointer ${
                          !item.read ? 'bg-[#F1F8FF]/70' : ''
                        }`}
                      >
                        <span
                          className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                            item.tone === 'success'
                              ? 'bg-[#64CD94]'
                              : item.tone === 'danger'
                                ? 'bg-[#FF8A9A]'
                                : item.tone === 'warning'
                                  ? 'bg-[#F5D068]'
                                  : 'bg-[#78BDF5]'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#25354C] leading-snug">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-[#64748B] mt-0.5 line-clamp-2">
                            {item.message}
                          </p>
                          <p className="text-[10px] font-medium text-[#8B98A9] mt-1">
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

        {/* Settings Trigger */}
        <button
          type="button"
          onClick={() => setSettingsModalOpen(true)}
          aria-label="Pengaturan dan kontrol demo"
          title="Pengaturan & Reset Demo"
          className="p-2.5 rounded-xl text-[#4A5A71] hover:text-[#25354C] hover:bg-[#DCEEFF]/65 transition-colors cursor-pointer"
        >
          <Settings className="w-[19px] h-[19px]" />
        </button>

        {/* Divider */}
        <div className="hidden sm:block h-6 w-px bg-[#DCEEFF]" aria-hidden="true" />

        {/* Profile & Demo Role Switcher */}
        <div className="relative" ref={roleRef}>
          <button
            type="button"
            onClick={() => {
              setRoleOpen((v) => !v);
              setNotifOpen(false);
            }}
            aria-expanded={roleOpen}
            aria-label="Ganti peran demonstrasi dan profil pengguna"
            className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-2xl bg-white/75 border border-[#D7E8FB] hover:border-[#78BDF5] hover:bg-white transition-all cursor-pointer"
          >
            <div
              className={`w-8 h-8 rounded-xl bg-gradient-to-br ${activeUser.avatarBg} text-white font-display font-bold text-xs flex items-center justify-center shadow-xs shrink-0`}
            >
              {activeUser.avatarInitials}
            </div>
            <div className="hidden sm:block text-left leading-tight max-w-[140px]">
              <div className="text-xs font-bold text-[#25354C] truncate">{activeUser.name}</div>
              <div className="text-[11px] font-medium text-[#64748B] truncate">
                {activeUser.title}
              </div>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[#70829A] transition-transform duration-200 ${
                roleOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          <AnimatePresence>
            {roleOpen && (
              <DropdownTransition className="absolute right-0 mt-2.5 w-[290px] sm:w-[320px] glass-floating rounded-2xl overflow-hidden z-40">
                <div className="px-4 py-3 border-b border-[#DCEEFF]/80 bg-gradient-to-r from-[#F0F7FF]/90 to-[#F5F2FF]/80">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2B7CD3]">
                    <Sparkles className="w-3.5 h-3.5" />
                    Role Switcher (Mode Demo)
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    Pilih peran untuk mencoba alur pengajuan dan persetujuan berjenjang.
                  </p>
                </div>

                <div className="p-2 space-y-1">
                  {DEMO_PERSONAS.map((persona) => {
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
                        type="button"
                        onClick={() => {
                          setActivePersona(persona.id);
                          setRoleOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#DCEEFF]/85 border border-[#96CAFA]'
                            : 'hover:bg-[#F3F8FF] border border-transparent'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl bg-gradient-to-br ${persona.avatarBg} text-white font-display font-bold text-xs flex items-center justify-center shrink-0`}
                        >
                          {persona.avatarInitials}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-[#25354C] truncate flex items-center gap-1.5">
                            <span>{persona.name}</span>
                          </div>
                          <div className="text-[11px] text-[#64748B] truncate flex items-center gap-1">
                            <RoleIcon className="w-3 h-3 shrink-0" />
                            <span>{persona.title}</span>
                          </div>
                        </div>
                        {isSelected && (
                          <span className="px-2 py-0.5 rounded-full bg-[#4A9AE8] text-white text-[10px] font-bold shrink-0">
                            Aktif
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="px-4 py-2.5 border-t border-[#DCEEFF]/80 bg-[#F8FAFC]/80 text-[10px] text-[#70829A]">
                  Mode demo lokal untuk simulasi AXIS 2026, bukan sistem autentikasi produksi.
                </div>
              </DropdownTransition>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
