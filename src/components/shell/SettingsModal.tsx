import { useState } from 'react';
import { Database, RotateCcw, ShieldAlert, Sparkles } from 'lucide-react';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function SettingsModal() {
  const open = useWorkspaceStore((s) => s.settingsModalOpen);
  const setOpen = useWorkspaceStore((s) => s.setSettingsModalOpen);
  const submissions = useWorkspaceStore((s) => s.submissions);
  const auditLogs = useWorkspaceStore((s) => s.auditLogs);
  const delegations = useWorkspaceStore((s) => s.delegations);
  const ruleChangeRequests = useWorkspaceStore((s) => s.ruleChangeRequests);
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
      title="Pengaturan Workspace"
      description="Kelola preferensi tampilan dan pengaturan penyimpanan data lokal."
      size="md"
    >
      <div className="space-y-3.5">
        {/* Display Preferences */}
        <div className="rounded-2xl glass-subtle p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-bold text-ink">Tema Tampilan</div>
              <div className="text-xs text-ink-muted mt-0.5">
                Identitas visual permanen Dark Luxury Gold untuk konsistensi ruang kerja eksekutif.
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-powder border border-primary/35 text-xs font-semibold text-primary-deep shrink-0">
              Dark Luxury Gold
            </span>
          </div>
          <div className="h-px bg-border-soft" />
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-bold text-ink">Mode Sidebar Ringkas</div>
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
            Ringkasan Data Demo
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="rounded-xl glass-subtle p-2.5">
              <div className="text-ink-subtle">Pengajuan</div>
              <div className="text-base font-bold text-ink mt-0.5 tabular-nums">{submissions.length}</div>
            </div>
            <div className="rounded-xl glass-subtle p-2.5">
              <div className="text-ink-subtle">Audit Log</div>
              <div className="text-base font-bold text-ink mt-0.5 tabular-nums">{auditLogs.length}</div>
            </div>
            <div className="rounded-xl glass-subtle p-2.5">
              <div className="text-ink-subtle">Delegasi</div>
              <div className="text-base font-bold text-ink mt-0.5 tabular-nums">{delegations.length}</div>
            </div>
            <div className="rounded-xl glass-subtle p-2.5">
              <div className="text-ink-subtle">Usulan Aturan</div>
              <div className="text-base font-bold text-ink mt-0.5 tabular-nums">{ruleChangeRequests.length}</div>
            </div>
          </div>
          <p className="text-[11px] text-ink-muted leading-relaxed">
            Seluruh perubahan simulasi tersimpan lokal di peramban ini agar tetap terjaga saat halaman
            dimuat ulang dan tidak memengaruhi lingkungan produksi.
          </p>
        </div>

        {/* Reset Local Data Section */}
        <div className="rounded-2xl bg-[#241616] border border-[#5C2B2A] p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-danger-deep shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-ink">Reset Data Simulasi</div>
              <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                Mengembalikan seluruh pengajuan, status persetujuan, delegasi kewenangan, usulan
                perubahan aturan, aturan jalur aktif, notifikasi, dan riwayat aktivitas pada mode
                demo ini ke kondisi awal. Tidak memengaruhi data produksi.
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
              Reset Data Simulasi
            </Button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button variant="danger" size="sm" onClick={handleReset}>
                Ya, Reset Sekarang
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setConfirmReset(false)}>
                Batal
              </Button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-1 text-[11px] text-ink-subtle">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-primary" />
            JENJARA — Sistem Persetujuan Organisasi
          </span>
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
            Tutup
          </Button>
        </div>
      </div>
    </Modal>
  );
}
