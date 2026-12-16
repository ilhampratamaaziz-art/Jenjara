import { useState } from 'react';
import { Database, RotateCcw, ShieldAlert, Sparkles } from 'lucide-react';
import { SCHEMA_VERSION, STORAGE_KEY } from '../../core/persistence';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { ThemeToggle } from '../theme/ThemeToggle';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function SettingsModal() {
  const open = useWorkspaceStore((s) => s.settingsModalOpen);
  const setOpen = useWorkspaceStore((s) => s.setSettingsModalOpen);
  const submissions = useWorkspaceStore((s) => s.submissions);
  const auditLogs = useWorkspaceStore((s) => s.auditLogs);
  const sidebarCollapsed = useWorkspaceStore((s) => s.sidebarCollapsed);
  const toggleSidebarCollapsed = useWorkspaceStore((s) => s.toggleSidebarCollapsed);
  const resetDemoData = useWorkspaceStore((s) => s.resetDemoData);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleReset = () => {
    resetDemoData();
    setConfirmReset(false);
    setOpen(false);
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        setConfirmReset(false);
        setOpen(false);
      }}
      title="Pengaturan Workspace & Mode Demo"
      description="Kelola preferensi tampilan dan konfigurasi data demonstrasi JENJARA."
      size="md"
    >
      <div className="space-y-3.5">
        {/* Display Preferences */}
        <div className="rounded-2xl glass-subtle p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-bold text-[#25354C]">Tema Siang / Malam</div>
              <div className="text-xs text-ink-muted mt-0.5">
                Ubah pencahayaan dashboard antara Light Mode dan Dark Mode secara halus.
              </div>
            </div>
            <ThemeToggle />
          </div>
          <div className="h-px bg-powder/80" />
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-bold text-[#25354C]">Mode Sidebar Ringkas</div>
              <div className="text-xs text-ink-muted mt-0.5">
                Tampilkan sidebar ikon saja di layar desktop untuk ruang kerja lebih luas.
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={toggleSidebarCollapsed}>
              {sidebarCollapsed ? 'Perluas' : 'Ringkas'}
            </Button>
          </div>
        </div>

        {/* Persistence Summary */}
        <div className="rounded-2xl glass-subtle p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary-deep">
            <Database className="w-4 h-4" />
            Penyimpanan Lokal (Prototype)
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl glass-subtle p-2.5">
              <div className="text-ink-subtle">Total Pengajuan</div>
              <div className="text-base font-bold text-[#25354C] mt-0.5">{submissions.length}</div>
            </div>
            <div className="rounded-xl glass-subtle p-2.5">
              <div className="text-ink-subtle">Entri Audit Log</div>
              <div className="text-base font-bold text-[#25354C] mt-0.5">{auditLogs.length}</div>
            </div>
          </div>
          <p className="text-[11px] text-ink-muted leading-relaxed">
            Data tersimpan di <code className="text-primary-deep">{STORAGE_KEY}</code> (skema v
            {SCHEMA_VERSION}) agar tetap terjaga saat halaman dimuat ulang. Penyimpanan ini khusus
            mode demonstrasi lokal dan siap dihubungkan ke API backend produksi.
          </p>
        </div>

        {/* Reset Demo Section */}
        <div className="rounded-2xl bg-[#FFF6F8] border border-[#FFD2DA] p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-danger-deep shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-[#25354C]">Reset Data Demonstrasi</div>
              <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                Mengembalikan seluruh pengajuan, status persetujuan, notifikasi, dan audit log ke
                dataset awal kompetisi AXIS 2026.
              </p>
            </div>
          </div>

          {!confirmReset ? (
            <Button
              variant="danger"
              size="sm"
              leftIcon={<RotateCcw className="w-4 h-4" />}
              onClick={() => setConfirmReset(true)}
            >
              Reset Data Demo
            </Button>
          ) : (
            <div className="flex items-center gap-2 pt-1">
              <Button variant="danger" size="sm" onClick={handleReset}>
                Ya, Reset Sekarang
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setConfirmReset(false)}>
                Batal
              </Button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-1 text-[11px] text-[#70829A]">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-primary" />
            JENJARA v2.0.0 — AXIS 2026
          </span>
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
            Tutup
          </Button>
        </div>
      </div>
    </Modal>
  );
}
