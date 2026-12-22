import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { DemoOrientationBanner } from '../components/demo/DemoOrientationBanner';
import { clearDemoGuideSeenFlag } from '../core/demoGuideStorage';
import { CreateSubmissionPage } from '../pages/CreateSubmissionPage';
import { DashboardPage } from '../pages/DashboardPage';
import { DemoGovernanceControlCenterPage } from '../pages/DemoGovernanceControlCenterPage';
import { SubmissionDetailPage } from '../pages/SubmissionDetailPage';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

describe('Stage 3 — Targeted UX Refinement (Demo Mode)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearDemoGuideSeenFlag();
    useWorkspaceStore.getState().resetDemoData();
    useWorkspaceStore.setState({ toasts: [] });
  });

  it('UX-01: caps active toasts at 2 and deduplicates Mode Demo persona-switch toasts', () => {
    const store = useWorkspaceStore.getState();

    // Switching personas rapidly should only keep 1 Mode Demo toast
    store.setActivePersona('usr-ku-01');
    store.setActivePersona('usr-mgr-01');
    store.setActivePersona('usr-dir-01');

    let toasts = useWorkspaceStore.getState().toasts;
    expect(toasts).toHaveLength(1);
    expect(toasts[0].title).toContain('Mode Demo:');

    // Adding an action toast keeps both (max 2)
    store.pushToast({ title: 'Aksi tersimpan', tone: 'success' });
    toasts = useWorkspaceStore.getState().toasts;
    expect(toasts).toHaveLength(2);

    // Switching persona again replaces ONLY the old Mode Demo toast, preserving the action toast
    store.setActivePersona('usr-app-01');
    toasts = useWorkspaceStore.getState().toasts;
    expect(toasts).toHaveLength(2);
    expect(toasts.some((t) => t.title === 'Aksi tersimpan')).toBe(true);
    expect(toasts.filter((t) => t.title.startsWith('Mode Demo:'))).toHaveLength(1);

    // Pushing a 3rd toast evicts the oldest so total stays 2
    store.pushToast({ title: 'Toast terbaru', tone: 'info' });
    toasts = useWorkspaceStore.getState().toasts;
    expect(toasts).toHaveLength(2);
    expect(toasts[1].title).toBe('Toast terbaru');
    expect(toasts.some((t) => t.title === 'Aksi tersimpan')).toBe(false);
  });

  it('UX-02: DemoOrientationBanner collapses details on mobile with toggle and omits duplicate innovation link', async () => {
    const user = userEvent.setup();
    render(
      <MotionConfig reducedMotion="user">
        <MemoryRouter>
          <DemoOrientationBanner />
        </MemoryRouter>
      </MotionConfig>,
    );

    const details = document.getElementById('demo-orientation-details');
    expect(details).not.toBeNull();
    expect(details!.className).toContain('hidden');
    expect(details!.className).toContain('sm:grid');

    const toggle = screen.getByRole('button', { name: /Lihat Ringkasan/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await user.click(toggle);
    expect(screen.getByRole('button', { name: /Tutup Ringkasan/i })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(details!.className).toContain('grid');
    expect(details!.className).not.toContain('hidden');

    // Mengapa JENJARA? lives once in DashboardPage hero to avoid desktop duplication
    expect(screen.queryByRole('link', { name: /Mengapa JENJARA\?/i })).not.toBeInTheDocument();
  });

  it('UX-03: shows Ajukan Ulang only for owner of a Rejected submission and prefills without mutating old record', async () => {
    const user = userEvent.setup();
    // Create and reject a submission owned by usr-app-01
    useWorkspaceStore.getState().setActivePersona('usr-app-01');
    const original = useWorkspaceStore.getState().createSubmission({
      title: 'Pengadaan Proyektor Ruang Rapat',
      type: 'Pengadaan Barang',
      amount: 850_000,
      unitId: 'unit-ti',
      description: 'Pengadaan proyektor ruang rapat utama lantai dua.',
      attachments: [
        {
          id: 'att-orig-1',
          name: 'penawaran.pdf',
          sizeBytes: 245_000,
          mimeType: 'application/pdf',
          uploadedAt: new Date().toISOString(),
        },
      ],
      saveAsDraft: false,
    });

    useWorkspaceStore.getState().setActivePersona('usr-ku-01');
    useWorkspaceStore.getState().rejectSubmission(original.id, 'Lengkapi perbandingan vendor.');

    // Approver should NOT see Ajukan Ulang
    const { unmount: unmountApprover } = render(
      <MotionConfig reducedMotion="user">
        <MemoryRouter initialEntries={[`/pengajuan/${original.id}`]}>
          <Routes>
            <Route path="/pengajuan/:id" element={<SubmissionDetailPage />} />
          </Routes>
        </MemoryRouter>
      </MotionConfig>,
    );
    expect(screen.queryByRole('link', { name: /Ajukan Ulang/i })).not.toBeInTheDocument();
    unmountApprover();

    // Switch back to owner applicant: should see Ajukan Ulang
    useWorkspaceStore.getState().setActivePersona('usr-app-01');
    const auditBefore = useWorkspaceStore
      .getState()
      .auditLogs.filter((l) => l.submissionId === original.id);
    const totalSubmissionsBefore = useWorkspaceStore.getState().submissions.length;

    const { unmount: unmountDetail } = render(
      <MotionConfig reducedMotion="user">
        <MemoryRouter initialEntries={[`/pengajuan/${original.id}`]}>
          <Routes>
            <Route path="/pengajuan/:id" element={<SubmissionDetailPage />} />
          </Routes>
        </MemoryRouter>
      </MotionConfig>,
    );
    const resubmitLink = screen.getByRole('link', { name: /Ajukan Ulang/i });
    expect(resubmitLink).toHaveAttribute('href', `/pengajuan-saya/baru?resubmit=${original.id}`);
    unmountDetail();

    // Opening CreateSubmissionPage with ?resubmit=<id> prefills form and creates a new record
    render(
      <MotionConfig reducedMotion="user">
        <MemoryRouter initialEntries={[`/pengajuan-saya/baru?resubmit=${original.id}`]}>
          <Routes>
            <Route path="/pengajuan-saya/baru" element={<CreateSubmissionPage />} />
          </Routes>
        </MemoryRouter>
      </MotionConfig>,
    );

    expect(screen.getByTestId('resubmit-info-banner')).toHaveTextContent(original.submissionNumber);
    expect(screen.getByLabelText(/Judul Pengajuan/i)).toHaveValue('Pengadaan Proyektor Ruang Rapat');
    expect(screen.getByText('penawaran.pdf')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Lanjut ke Konfirmasi/i }));
    await user.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));

    const stateAfter = useWorkspaceStore.getState();
    expect(stateAfter.submissions).toHaveLength(totalSubmissionsBefore + 1);

    const preservedOld = stateAfter.submissions.find((s) => s.id === original.id);
    expect(preservedOld?.status).toBe('Rejected');
    expect(preservedOld?.attachments[0].id).toBe('att-orig-1');
    expect(
      stateAfter.auditLogs.filter((l) => l.submissionId === original.id),
    ).toHaveLength(auditBefore.length);

    const newest = stateAfter.submissions[0];
    expect(newest.id).not.toBe(original.id);
    expect(newest.submissionNumber).not.toBe(original.submissionNumber);
    expect(newest.status).toBe('Pending');
    expect(newest.attachments[0].name).toBe('penawaran.pdf');
    expect(newest.attachments[0].id).not.toBe('att-orig-1');
  });

  it('UX-03: ignores ?resubmit for non-rejected submissions or other users', () => {
    const submissions = useWorkspaceStore.getState().submissions;
    const approvedSub = submissions.find((s) => s.status === 'Approved');
    expect(approvedSub).toBeDefined();

    useWorkspaceStore.getState().setActivePersona('usr-app-01');
    render(
      <MotionConfig reducedMotion="user">
        <MemoryRouter initialEntries={[`/pengajuan-saya/baru?resubmit=${approvedSub!.id}`]}>
          <Routes>
            <Route path="/pengajuan-saya/baru" element={<CreateSubmissionPage />} />
          </Routes>
        </MemoryRouter>
      </MotionConfig>,
    );

    expect(screen.queryByTestId('resubmit-info-banner')).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Judul Pengajuan/i)).toHaveValue('');
  });

  it('UX-04 & UX-05: shows context-aware Dashboard hero CTA and Mengapa JENJARA? anchor', () => {
    // Applicant sees Riwayat Pengajuan -> /pengajuan-saya
    useWorkspaceStore.getState().setActivePersona('usr-app-01');
    const { unmount } = render(
      <MotionConfig reducedMotion="user">
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </MotionConfig>,
    );

    expect(screen.getByRole('link', { name: /Riwayat Pengajuan/i })).toHaveAttribute(
      'href',
      '/pengajuan-saya',
    );
    expect(screen.queryByRole('link', { name: /Buka inbox/i })).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Mengapa JENJARA\?/i })).toHaveLength(1);
    expect(screen.getByText(/Tingkat persetujuan \(final\):/i)).toBeInTheDocument();
    expect(screen.getByText(/89% \(8\/9\)/i)).toBeInTheDocument();
    expect(screen.getByText(/dari 12 total/i)).toBeInTheDocument();
    const yAxisTicks = Array.from(
      screen.getByTestId('trend-chart-yaxis').querySelectorAll('span'),
    ).map((el) => el.textContent?.trim());
    expect(yAxisTicks).toEqual(['10', '5', '0']);
    expect(document.getElementById('innovation-positioning-heading')?.className).toContain('scroll-mt-24');
    unmount();

    // Approver sees Buka inbox -> /approval-inbox
    useWorkspaceStore.getState().setActivePersona('usr-ku-01');
    render(
      <MotionConfig reducedMotion="user">
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </MotionConfig>,
    );

    expect(screen.getByRole('link', { name: /Buka inbox/i })).toHaveAttribute(
      'href',
      '/approval-inbox',
    );
    expect(screen.queryByRole('link', { name: /Riwayat Pengajuan/i })).not.toBeInTheDocument();
  });

  it('UX-06 & Stage 7.1: Governance tabs use 2-column grid with keyboard nav and clarify active role state', async () => {
    const user = userEvent.setup();
    useWorkspaceStore.getState().setActivePersona('usr-app-01');
    render(
      <MotionConfig reducedMotion="user">
        <MemoryRouter initialEntries={['/tata-kelola/aturan']}>
          <DemoGovernanceControlCenterPage />
        </MemoryRouter>
      </MotionConfig>,
    );

    // Applicant role shows explicit active persona indicator & neither quick button pressed
    expect(screen.getByTestId('gov-active-role-indicator')).toHaveTextContent(/Pemohon/i);
    expect(screen.getByRole('button', { name: 'Maker (Andi)' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Checker (Hendra)' })).toHaveAttribute('aria-pressed', 'false');

    const tablist = screen.getByRole('tablist', { name: /Menu Governance Control Center/i });
    expect(tablist.className).toContain('grid-cols-2');
    expect(tablist.className).toContain('sm:flex');

    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs).toHaveLength(4);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');

    tabs[0].focus();
    await user.keyboard('{ArrowRight}');
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[1]).toHaveFocus();

    await user.keyboard('{End}');
    expect(tabs[3]).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{Home}');
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
  });
});
