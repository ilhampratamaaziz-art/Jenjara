import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

describe('JENJARA Global Shell, Motion Architecture & Page Integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.sessionStorage.setItem('jenjara_intro_seen_v1', '1');
    window.sessionStorage.setItem('jenjara_demo_entry_v1', '1');
    useWorkspaceStore.getState().resetDemoData();
    useWorkspaceStore.setState({ toasts: [], sidebarCollapsed: true });
    window.localStorage.removeItem('jenjara_sidebar_collapsed_v1');
    window.history.pushState({}, '', '/');
  });

  it('renders Dashboard with live stats, initial-load entrance mode, and global motion wrappers', async () => {
    render(<App />);
    expect(await screen.findByText(/Selamat datang kembali/i, {}, { timeout: 5000 })).toBeInTheDocument();
    const pageTransition = screen.getByTestId('page-transition');
    expect(pageTransition).toBeInTheDocument();
    expect(pageTransition).toHaveAttribute('data-entrance-mode', 'initial-load');
    expect(screen.getAllByTestId('stagger-item').length).toBeGreaterThanOrEqual(3);
    expect(screen.getByRole('navigation', { name: /Navigasi utama/i })).toBeInTheDocument();
  });

  it('renders Floating Top Navigation with Lainnya dropdown and mobile menu sheet', async () => {
    const user = userEvent.setup();
    render(<App />);

    const nav = await screen.findByRole('navigation', { name: /Navigasi utama/i }, { timeout: 5000 });
    expect(within(nav).getByRole('link', { name: 'Governance Control Center' })).toHaveAttribute(
      'href',
      '/tata-kelola/aturan',
    );
    expect(screen.queryByRole('button', { name: /Perluas sidebar/i })).not.toBeInTheDocument();

    // Open mobile navigation sheet
    await user.click(screen.getByRole('button', { name: /Buka menu navigasi/i }));
    const sheet = await screen.findByLabelText('Menu navigasi seluler');
    expect(within(sheet).getByRole('link', { name: /Delegasi Kewenangan/i })).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: /Tutup navigasi/i }));
  });

  it('navigates across pages while keeping Floating Top Navigation mounted and wrapping every page in PageTransition', async () => {
    const user = userEvent.setup();
    render(<App />);

    const nav = await screen.findByRole('navigation', { name: /Navigasi utama/i }, { timeout: 5000 });

    // Navigate to Pengajuan Saya — must switch to standard route-transition (never replay initial load)
    await user.click(within(nav).getByRole('link', { name: /Pengajuan Saya/i }));
    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /Pengajuan Saya/i })).toBeInTheDocument();
      },
      { timeout: 6000 },
    );
    const nextTransition = screen.getByTestId('page-transition');
    expect(nextTransition).toBeInTheDocument();
    expect(nextTransition).toHaveAttribute('data-entrance-mode', 'route-transition');
    expect(screen.getByRole('navigation', { name: /Navigasi utama/i })).toBe(nav);

    // Navigate to Approval Inbox
    await user.click(within(nav).getByRole('link', { name: /Approval Inbox/i }));
    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /Approval Inbox/i })).toBeInTheDocument();
      },
      { timeout: 6000 },
    );
    expect(screen.getByTestId('page-transition')).toBeInTheDocument();

    // Navigate to Riwayat Persetujuan
    await user.click(within(nav).getByRole('link', { name: /Riwayat Persetujuan/i }));
    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /Riwayat Persetujuan/i })).toBeInTheDocument();
      },
      { timeout: 6000 },
    );
    expect(screen.getByTestId('page-transition')).toBeInTheDocument();

    // Navigate to Simulator Jalur via Lainnya dropdown
    await user.click(within(nav).getByRole('button', { name: /Lainnya/i }));
    await user.click(await screen.findByRole('menuitem', { name: /Simulator Jalur/i }));
    await waitFor(
      () => {
        expect(
          screen.getByRole('heading', { name: /Simulator Jalur Persetujuan/i }),
        ).toBeInTheDocument();
      },
      { timeout: 6000 },
    );
    expect(screen.getByTestId('page-transition')).toBeInTheDocument();

    // Click Rp500.000 preset in Simulator and confirm 1-tier route updates live
    await user.click(screen.getByRole('button', { name: 'Rp500.000' }));
    expect(screen.getAllByText(/1 Tingkat Persetujuan/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Jalur 1 Tingkat \(Operasional Kecil\)/i)).toBeInTheDocument();

    // Navigate to Bantuan via Lainnya dropdown
    await user.click(within(nav).getByRole('button', { name: /Lainnya/i }));
    await user.click(await screen.findByRole('menuitem', { name: /Bantuan/i }));
    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /Bantuan & Panduan/i })).toBeInTheDocument();
      },
      { timeout: 6000 },
    );
    expect(screen.getByTestId('page-transition')).toBeInTheDocument();

    // Navigate to Dokumentasi via Lainnya dropdown
    await user.click(within(nav).getByRole('button', { name: /Lainnya/i }));
    await user.click(await screen.findByRole('menuitem', { name: /Dokumentasi/i }));
    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /Dokumentasi & Arsitektur/i })).toBeInTheDocument();
      },
      { timeout: 6000 },
    );
    expect(screen.getByTestId('page-transition')).toBeInTheDocument();
    // Verify fixed floating capsule navbar wrapper positioning
    const fixedWrap = nav.closest('header')?.parentElement;
    expect(fixedWrap).toHaveClass('fixed');
    expect(screen.getByRole('navigation', { name: /Navigasi utama/i })).toBe(nav);
  });

  it('supports repeated multi-route navigation (Dashboard -> Pengajuan Saya -> Approval Inbox -> Simulator -> Dashboard) preserving floating navbar and glass transitions', async () => {
    const user = userEvent.setup();
    render(<App />);
    const nav = await screen.findByRole('navigation', { name: /Navigasi utama/i });

    const steps: Array<{ link: RegExp; heading: RegExp; viaMore?: boolean }> = [
      { link: /Pengajuan Saya/i, heading: /Pengajuan Saya/i },
      { link: /Approval Inbox/i, heading: /Approval Inbox/i },
      { link: /Simulator Jalur/i, heading: /Simulator Jalur Persetujuan/i, viaMore: true },
      { link: /Dashboard/i, heading: /Selamat datang kembali/i },
    ];

    for (const s of steps) {
      if (s.viaMore) {
        await user.click(within(nav).getByRole('button', { name: /Lainnya/i }));
        await user.click(await screen.findByRole('menuitem', { name: s.link }));
      } else {
        await user.click(within(nav).getByRole('link', { name: s.link }));
      }
      await waitFor(() => {
        expect(screen.getByRole('heading', { name: s.heading })).toBeInTheDocument();
      });
      const pt = screen.getByTestId('page-transition');
      expect(pt).toHaveAttribute('data-entrance-mode', 'route-transition');
      expect(screen.getByRole('navigation', { name: /Navigasi utama/i })).toBe(nav);
    }
  });

  it('renders SubmissionDetailPage and ApprovalDetailPage cleanly without infinite selector loops', async () => {
    window.history.pushState({}, '', '/pengajuan/sub-012');
    const { unmount } = render(<App />);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Detail Pengajuan/i })).toBeInTheDocument();
    });
    expect(screen.getByText(/PJ-2026-012/i)).toBeInTheDocument();
    expect(screen.getByText(/Timeline Audit/i)).toBeInTheDocument();
    unmount();

    window.history.pushState({}, '', '/approval-inbox/sub-012');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Detail Approval/i })).toBeInTheDocument();
    });
    expect(screen.getByText(/Panel Keputusan Penyetuju/i)).toBeInTheDocument();
  });

  it('filters and sorts submissions on Pengajuan Saya and enforces role-scoped Approval Inbox', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/pengajuan-saya');
    render(<App />);

    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /Pengajuan Saya/i })).toBeInTheDocument();
      },
      { timeout: 4000 },
    );

    // Switch scope to Semua Unit to filter across all 12 items
    await user.click(screen.getByRole('button', { name: /Semua Unit/i }));
    const typeSelect = screen.getByLabelText(/Filter jenis pengajuan/i);
    await user.selectOptions(typeSelect, 'Kegiatan & Acara');
    expect(screen.getAllByText(/Workshop Mahasiswa/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/Pembelian ATK Bulanan/i)).not.toBeInTheDocument();

    // Sort by Nominal Tertinggi (PJ-2026-010 Rp3.000.000 appears before PJ-2026-003 Rp1.850.000)
    const sortSelect = screen.getByLabelText(/Urutkan pengajuan/i);
    await user.selectOptions(sortSelect, 'amount_desc');
    expect(screen.getAllByText(/Kegiatan & Acara/i).length).toBeGreaterThanOrEqual(1);
    const html = document.body.innerHTML;
    expect(html.indexOf('PJ-2026-010')).toBeLessThan(html.indexOf('PJ-2026-003'));

    // Navigate to Approval Inbox as Applicant -> shows 0 actionable tasks
    const nav = screen.getByRole('navigation', { name: /Navigasi utama/i });
    await user.click(within(nav).getByRole('link', { name: /Approval Inbox/i }));
    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /Approval Inbox/i })).toBeInTheDocument();
      },
      { timeout: 4000 },
    );
    expect(screen.getByText(/Tugas Persetujuan \(0\)/i)).toBeInTheDocument();

    // Switch to Kepala Unit inside Approval Inbox -> shows only Kepala Unit turn items (PJ-2026-011 & PJ-2026-010)
    await user.click(screen.getByRole('button', { name: /Kepala Unit/i }));
    expect(screen.getByText(/Giliran Saya \(2\)/i)).toBeInTheDocument();
    expect(screen.getAllByText(/PJ-2026-011/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/PJ-2026-012/i)).not.toBeInTheDocument(); // PJ-2026-012 is at Manajer stage
  });

  it('creates a new submission and updates Dashboard live statistics dynamically', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/pengajuan-saya/baru');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Buat Pengajuan Baru/i })).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/Judul Pengajuan/i), 'Pengadaan Perangkat Audio Lab');
    await user.type(
      screen.getByLabelText(/Deskripsi & Justifikasi Kebutuhan/i),
      'Pembelian sistem audio kelas untuk mendukung pembelajaran hibrida.',
    );
    await user.click(screen.getByRole('button', { name: /Lanjut ke Konfirmasi/i }));
    await user.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));

    await waitFor(() => {
      expect(screen.getByText(/Pengajuan Berhasil Dikirim!/i)).toBeInTheDocument();
    });

    // Return to Dashboard and verify live count updated from 12 -> 13
    const nav = screen.getByRole('navigation', { name: /Navigasi utama/i });
    await user.click(within(nav).getByRole('link', { name: /Dashboard/i }));
    await waitFor(() => {
      expect(screen.getAllByText('13').length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getAllByText(/Pengadaan Perangkat Audio Lab/i).length).toBeGreaterThanOrEqual(1);
  });

  it('displays Reset Filter action in EmptyState on Riwayat Persetujuan and Approval Inbox when search has no match', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/riwayat-persetujuan');
    render(<App />);

    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /Riwayat Persetujuan/i })).toBeInTheDocument();
      },
      { timeout: 4000 },
    );

    const historySearch = screen.getByLabelText(/Cari riwayat persetujuan/i);
    await user.type(historySearch, 'zzzzzz');
    expect(screen.getByText(/Riwayat tidak ditemukan/i)).toBeInTheDocument();
    const resetBtns = screen.getAllByRole('button', { name: /Reset Filter/i });
    expect(resetBtns.length).toBeGreaterThanOrEqual(1);
    await user.click(resetBtns[0]);
    expect(screen.queryByText(/Riwayat tidak ditemukan/i)).not.toBeInTheDocument();

    // Check Approval Inbox empty search state
    const nav = screen.getByRole('navigation', { name: /Navigasi utama/i });
    await user.click(within(nav).getByRole('link', { name: /Approval Inbox/i }));
    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /Approval Inbox/i })).toBeInTheDocument();
      },
      { timeout: 4000 },
    );
    await user.click(screen.getByRole('button', { name: /Kepala Unit/i }));
    await user.type(screen.getByLabelText(/Cari di Approval Inbox/i), 'zzzzzz');
    expect(screen.getByText(/Tidak ada antrean yang cocok/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Reset Filter/i }));
    expect(screen.queryByText(/Tidak ada antrean yang cocok/i)).not.toBeInTheDocument();
  });
});
