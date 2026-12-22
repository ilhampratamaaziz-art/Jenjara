import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FloatingNavbar } from '../components/shell/FloatingNavbar';
import { DemoGovernanceControlCenterPage } from '../pages/DemoGovernanceControlCenterPage';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

function renderDemoGov(initialPath = '/tata-kelola/aturan') {
  return render(
    <MotionConfig reducedMotion="user">
      <MemoryRouter initialEntries={[initialPath]}>
        <FloatingNavbar />
        <Routes>
          <Route path="/tata-kelola/aturan" element={<DemoGovernanceControlCenterPage />} />
          <Route path="/governance" element={<DemoGovernanceControlCenterPage />} />
        </Routes>
      </MemoryRouter>
    </MotionConfig>,
  );
}

describe('Demo Mode — Floating Top Navigation & Governance Control Center', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useWorkspaceStore.getState().resetDemoData();
    useWorkspaceStore.setState({ mobileMenuOpen: false });
  });

  it('renders Floating Top Navigation with primary links, Lainnya dropdown, active state, and zero sidebar', async () => {
    const user = userEvent.setup();
    renderDemoGov('/tata-kelola/aturan');

    const nav = screen.getByRole('navigation', { name: /Navigasi utama/i });
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/');
    expect(within(nav).getByRole('link', { name: 'Pengajuan Saya' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Approval Inbox' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Riwayat Persetujuan' })).toBeInTheDocument();

    const govLink = within(nav).getByRole('link', { name: 'Governance Control Center' });
    expect(govLink).toHaveAttribute('aria-current', 'page');

    // Open Lainnya dropdown to verify secondary routes
    await user.click(within(nav).getByRole('button', { name: /Lainnya/i }));
    expect(await screen.findByRole('menuitem', { name: /Delegasi Kewenangan/i })).toHaveAttribute(
      'href',
      '/delegasi',
    );
    expect(screen.getByRole('menuitem', { name: /Audit Trail/i })).toHaveAttribute(
      'href',
      '/audit-trail',
    );
    expect(screen.getByRole('menuitem', { name: /Simulator Jalur/i })).toHaveAttribute(
      'href',
      '/simulator-jalur',
    );
    expect(screen.getByRole('menuitem', { name: /Bantuan/i })).toHaveAttribute('href', '/bantuan');
    expect(screen.getByRole('menuitem', { name: /Dokumentasi/i })).toHaveAttribute(
      'href',
      '/dokumentasi',
    );

    // No desktop left sidebar collapse button
    expect(screen.queryByRole('button', { name: /Perluas sidebar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Kecilkan sidebar/i })).not.toBeInTheDocument();
  });

  it('switches Maker and Checker via FloatingNavbar Role Switcher with ARIA semantics', async () => {
    const user = userEvent.setup();
    renderDemoGov('/tata-kelola/aturan');

    const header = screen.getByRole('banner');
    const trigger = within(header).getByRole('button', { name: /Ilham Pratama|Pemohon/i });
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    await user.click(trigger);

    expect(screen.getByRole('menu', { name: /Pilih persona simulasi/i })).toBeInTheDocument();
    await user.click(within(header).getByRole('button', { name: /^Maker$/i }));
    expect(useWorkspaceStore.getState().getActiveUser().id).toBe('usr-ku-01');

    // Open again and switch to Checker
    await user.click(within(header).getByRole('button', { name: /Dr\. Andi Saputra/i }));
    await user.click(within(header).getByRole('button', { name: /^Checker$/i }));
    expect(useWorkspaceStore.getState().getActiveUser().id).toBe('usr-dir-01');
  });

  it('opens mobile navigation sheet with grouped routes and Maker/Checker toggle', async () => {
    const user = userEvent.setup();
    renderDemoGov('/tata-kelola/aturan');

    await user.click(screen.getByRole('button', { name: /Buka menu navigasi/i }));
    const mobileSheet = await screen.findByLabelText('Menu navigasi seluler');
    expect(within(mobileSheet).getByRole('link', { name: /Governance Control Center/i })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(mobileSheet).getByRole('link', { name: /Delegasi Kewenangan/i })).toBeInTheDocument();
    expect(within(mobileSheet).getByRole('button', { name: /^Maker$/i })).toBeInTheDocument();
    expect(within(mobileSheet).getByRole('button', { name: /^Checker$/i })).toBeInTheDocument();
  });

  it('runs complete Demo Governance Maker -> Self-Approval Block -> Checker Approve & Reject -> History with ZERO network calls', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const user = userEvent.setup();
    renderDemoGov('/tata-kelola/aturan');

    // Clear simulation notice visible
    expect(screen.getByText(/Mode Simulasi Frontend/i)).toBeInTheDocument();

    // Policy list renders and Policy Detail modal opens
    expect(screen.getByText(/Jalur 1 Tingkat/i)).toBeInTheDocument();
    const detailBtns = screen.getAllByRole('button', { name: /^Detail$/i });
    await user.click(detailBtns[0]);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Tutup$/i }));

    // Switch to Maker (Dr. Andi Saputra)
    await user.click(screen.getByRole('button', { name: /Maker \(Andi\)/i }));
    await user.click(screen.getByRole('tab', { name: /Workspace Maker/i }));

    // Submit valid Maker change request
    fireEvent.change(screen.getByLabelText(/Batas Bawah Nominal/i), { target: { value: '1000000' } });
    fireEvent.change(screen.getByLabelText(/Batas Atas Nominal/i), { target: { value: '7000000' } });
    fireEvent.change(screen.getByLabelText(/Ringkasan Perubahan/i), {
      target: { value: 'Naikkan batas jalur 2 ke Rp7 juta' },
    });
    fireEvent.change(screen.getByLabelText(/Alasan & Justifikasi Kebijakan/i), {
      target: { value: 'Penyesuaian harga perangkat kerja untuk demonstrasi kompetisi.' },
    });
    await user.click(screen.getByRole('button', { name: /Ajukan ke Checker/i }));

    // Navigates to Checker tab; Maker MUST NOT be allowed to self-approve
    expect(await screen.findByRole('status')).toHaveTextContent(/berhasil diajukan/i);
    expect(
      screen.getByText(/Maker tidak dapat menyetujui usulan sendiri/i),
    ).toBeInTheDocument();

    // Switch to Checker (Ir. Hendra Wijaya) via header group switcher
    const roleGroup = screen.getByRole('group', { name: /Ganti peran simulasi Maker atau Checker/i });
    await user.click(within(roleGroup).getByRole('button', { name: /Checker \(Hendra\)/i }));

    // Test Reject validation (< 5 chars required)
    const rejectBtns = screen.getAllByRole('button', { name: /^Tolak$/i });
    await user.click(rejectBtns[0]);
    const rejectDialog = await screen.findByRole('dialog');
    await user.click(within(rejectDialog).getByRole('button', { name: /Konfirmasi Tolak/i }));
    expect(await within(rejectDialog).findByRole('alert')).toHaveTextContent(/minimal 5 karakter/i);
    await user.click(within(rejectDialog).getByRole('button', { name: /^Batal$/i }));

    // Now Approve with note
    const approveBtns = screen.getAllByRole('button', { name: /^Setujui$/i });
    await user.click(approveBtns[0]);
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Catatan Persetujuan Checker/i), {
      target: { value: 'Disetujui oleh Checker simulasi untuk Demo Mode.' },
    });
    await user.click(within(dialog).getByRole('button', { name: /Konfirmasi Setujui/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/disetujui/i);
    });

    // Check Governance History tab updates live and keeps scroll region keyboard focusable
    await user.click(screen.getByRole('tab', { name: /Riwayat Governance/i }));
    const region = await screen.findByRole('region', {
      name: /Tabel riwayat perubahan tata kelola/i,
    });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(within(region).getByText(/Disetujui oleh Checker simulasi/i)).toBeInTheDocument();
    expect(screen.getByText(/Jejak Aktivitas Governance/i)).toBeInTheDocument();

    // Confirm ZERO backend / Supabase network requests were triggered
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
