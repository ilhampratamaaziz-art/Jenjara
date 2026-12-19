import { fireEvent, render, screen, within } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { Sidebar } from '../components/shell/Sidebar';
import { localStoragePersistence } from '../core/persistence';
import { canApproverActOnSubmission } from '../core/routingEngine';
import { ApprovalDetailPage } from '../pages/ApprovalDetailPage';
import { ApprovalInboxPage } from '../pages/ApprovalInboxPage';
import { CreateSubmissionPage } from '../pages/CreateSubmissionPage';
import { SubmissionDetailPage } from '../pages/SubmissionDetailPage';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

function renderWithMotion(ui: React.ReactElement, initialEntries: string[] = ['/']) {
  return render(
    <MotionConfig reducedMotion="user">
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </MotionConfig>,
  );
}

describe('Stage 1 Fixes Regression Suite (H-2, M-3, L-2, L-3)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useWorkspaceStore.getState().resetDemoData();
  });

  describe('H-2: Persistence of delegations & ruleChangeRequests across submission actions', () => {
    it('preserves delegations and ruleChangeRequests across create, submit, approve, reject, and cancel', () => {
      // 1. Create delegation & rule change request
      useWorkspaceStore.getState().setActivePersona('usr-dir-01');
      const delegation = useWorkspaceStore.getState().createDemoDelegation({
        delegateId: 'usr-mgr-01',
        approverLevel: 'direktur',
        unitId: 'unit-ops',
        validFrom: '2027-02-01T00:00:00.000Z',
        validUntil: '2027-02-10T23:59:59.000Z',
        reason: 'Dinas eksternal selama 10 hari.',
      });
      const rcr = useWorkspaceStore.getState().createDemoRuleChangeRequest({
        ruleId: 'rule-tier-2',
        proposedMinAmount: 1_000_000,
        proposedMaxAmount: 6_000_000,
        summary: 'Naikkan batas jalur menengah.',
        reason: 'Penyesuaian inflasi dan efisiensi operasional tahunan.',
      });

      const assertPersisted = (label: string) => {
        const reloaded = localStoragePersistence.load();
        const foundDlg = reloaded.delegations?.find((d) => d.id === delegation.id);
        const foundRcr = reloaded.ruleChangeRequests?.find((r) => r.id === rcr.id);
        expect(foundDlg, `delegation missing after ${label}`).toBeDefined();
        expect(foundDlg).toEqual(delegation);
        expect(foundRcr, `ruleChangeRequest missing after ${label}`).toBeDefined();
        expect(foundRcr).toEqual(rcr);
      };

      // 2. createSubmission (Draft)
      useWorkspaceStore.getState().setActivePersona('usr-app-01');
      const draft1 = useWorkspaceStore.getState().createSubmission({
        title: 'Uji Persistensi Draft 1',
        type: 'Operasional & ATK',
        amount: 500_000,
        unitId: 'unit-ti',
        description: 'Deskripsi pengujian persistensi state governance pada localStorage.',
        saveAsDraft: true,
      });
      assertPersisted('createSubmission');

      // 3. submitDraft
      useWorkspaceStore.getState().submitDraft(draft1.id);
      assertPersisted('submitDraft');

      // 4. approveSubmission (Kepala Unit approves 1-tier submission)
      useWorkspaceStore.getState().setActivePersona('usr-ku-01');
      useWorkspaceStore.getState().approveSubmission(draft1.id, 'Disetujui untuk pengujian.');
      assertPersisted('approveSubmission');

      // 5. rejectSubmission (create + submit another, then Kepala Unit rejects)
      useWorkspaceStore.getState().setActivePersona('usr-app-01');
      const draft2 = useWorkspaceStore.getState().createSubmission({
        title: 'Uji Persistensi Tolak',
        type: 'Operasional & ATK',
        amount: 400_000,
        unitId: 'unit-ti',
        description: 'Deskripsi pengujian penolakan untuk memverifikasi persistensi.',
        saveAsDraft: false,
      });
      useWorkspaceStore.getState().setActivePersona('usr-ku-01');
      useWorkspaceStore.getState().rejectSubmission(draft2.id, 'Ditolak sementara untuk test.');
      assertPersisted('rejectSubmission');

      // 6. cancelSubmission
      useWorkspaceStore.getState().setActivePersona('usr-app-01');
      const draft3 = useWorkspaceStore.getState().createSubmission({
        title: 'Uji Persistensi Batal',
        type: 'Operasional & ATK',
        amount: 300_000,
        unitId: 'unit-ti',
        description: 'Deskripsi pengujian pembatalan untuk memverifikasi persistensi.',
        saveAsDraft: true,
      });
      useWorkspaceStore.getState().cancelSubmission(draft3.id, 'Dibatalkan untuk pengujian.');
      assertPersisted('cancelSubmission');
    });
  });

  describe('M-3: Auditor Read-Only messaging vs non-turn Approver messaging', () => {
    it('shows Read-Only message for Auditor in ApprovalInboxPage with no Approve/Reject buttons', () => {
      useWorkspaceStore.getState().setActivePersona('usr-jury-01');
      renderWithMotion(<ApprovalInboxPage />, ['/approval-inbox']);

      expect(
        screen.getByText(/Mode Auditor \(Read-Only\) — Dewi Kartika/i),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/tidak memiliki kewenangan untuk menyetujui atau menolak pengajuan/i),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Setujui$/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Tolak$/i })).not.toBeInTheDocument();
    });

    it('shows Mode Auditor (Read-Only) instead of Bukan Giliran Jenjang Anda on ApprovalDetailPage', () => {
      useWorkspaceStore.getState().setActivePersona('usr-jury-01');
      renderWithMotion(
        <Routes>
          <Route path="/approval-inbox/:id" element={<ApprovalDetailPage />} />
        </Routes>,
        ['/approval-inbox/sub-011'],
      );

      expect(screen.getAllByText(/Mode Auditor \(Read-Only\)/i).length).toBeGreaterThan(0);
      expect(screen.queryByText(/Bukan Giliran Jenjang Anda/i)).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Setujui Tahap Ini/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Tolak Pengajuan/i })).not.toBeInTheDocument();
    });

    it('keeps Bukan Giliran Jenjang Anda message for an Approver when it is not their turn', () => {
      // sub-011 is currently at Kepala Unit; switch to Manajer
      useWorkspaceStore.getState().setActivePersona('usr-mgr-01');
      renderWithMotion(
        <Routes>
          <Route path="/approval-inbox/:id" element={<ApprovalDetailPage />} />
        </Routes>,
        ['/approval-inbox/sub-011'],
      );

      expect(screen.getByText(/Bukan Giliran Jenjang Anda/i)).toBeInTheDocument();
      expect(screen.queryByText(/Mode Auditor \(Read-Only\)/i)).not.toBeInTheDocument();
    });
  });

  describe('L-2: Distinct Draft vs Submit success messages and Draft send button permission', () => {
    it('shows Draft-specific success copy without claiming workflow is locked', () => {
      useWorkspaceStore.getState().setActivePersona('usr-app-01');
      renderWithMotion(<CreateSubmissionPage />, ['/pengajuan-saya/baru']);

      fireEvent.change(screen.getByLabelText(/Judul Pengajuan/i), {
        target: { value: 'Draf Pengadaan Kabel LAN' },
      });
      fireEvent.change(screen.getByLabelText(/Deskripsi & Justifikasi Kebutuhan/i), {
        target: { value: 'Pengadaan kabel jaringan cadangan untuk ruang laboratorium utama.' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Simpan Draf/i }));

      expect(screen.getByText(/Draf Pengajuan Berhasil Disimpan!/i)).toBeInTheDocument();
      expect(screen.getByText(/belum dikirim ke jalur persetujuan/i)).toBeInTheDocument();
      expect(screen.queryByText(/telah dikunci/i)).not.toBeInTheDocument();
    });

    it('shows Submit-specific success copy stating approval route is locked', () => {
      useWorkspaceStore.getState().setActivePersona('usr-app-01');
      renderWithMotion(<CreateSubmissionPage />, ['/pengajuan-saya/baru']);

      fireEvent.change(screen.getByLabelText(/Judul Pengajuan/i), {
        target: { value: 'Pengajuan Printer Operasional' },
      });
      fireEvent.change(screen.getByLabelText(/Deskripsi & Justifikasi Kebutuhan/i), {
        target: { value: 'Pengadaan printer laser untuk kebutuhan cetak laporan harian unit.' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Lanjut ke Konfirmasi/i }));
      fireEvent.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));

      expect(screen.getByText(/Pengajuan Berhasil Dikirim!/i)).toBeInTheDocument();
      expect(screen.getByText(/Jalur persetujuan otomatis telah dikunci/i)).toBeInTheDocument();
    });

    it('shows Kirim ke Jalur Persetujuan for Draft owner and hides it for other personas', () => {
      useWorkspaceStore.getState().setActivePersona('usr-app-01');
      const draft = useWorkspaceStore.getState().createSubmission({
        title: 'Draf Uji Izin Kirim',
        type: 'Operasional & ATK',
        amount: 350_000,
        unitId: 'unit-ti',
        description: 'Pengujian visibilitas tombol kirim draf untuk pemilik vs peninjau.',
        saveAsDraft: true,
      });

      const { unmount } = renderWithMotion(
        <Routes>
          <Route path="/pengajuan/:id" element={<SubmissionDetailPage />} />
        </Routes>,
        [`/pengajuan/${draft.id}`],
      );
      expect(screen.getByRole('button', { name: /Kirim ke Jalur Persetujuan/i })).toBeInTheDocument();
      unmount();

      useWorkspaceStore.getState().setActivePersona('usr-jury-01');
      renderWithMotion(
        <Routes>
          <Route path="/pengajuan/:id" element={<SubmissionDetailPage />} />
        </Routes>,
        [`/pengajuan/${draft.id}`],
      );
      expect(
        screen.queryByRole('button', { name: /Kirim ke Jalur Persetujuan/i }),
      ).not.toBeInTheDocument();
    });
  });

  describe('L-3: Sidebar Approval Inbox badge matches actionable approval tasks', () => {
    it('hides Approval Inbox badge for Applicant and Auditor, shows exact actionable count for Approver', () => {
      // Applicant
      useWorkspaceStore.getState().setActivePersona('usr-app-01');
      const { unmount: unmountApplicant } = renderWithMotion(<Sidebar />);
      const applicantInboxLink = screen.getByRole('link', { name: 'Approval Inbox' });
      expect(within(applicantInboxLink).queryByText(/^\d+$/)).not.toBeInTheDocument();
      unmountApplicant();

      // Auditor
      useWorkspaceStore.getState().setActivePersona('usr-jury-01');
      const { unmount: unmountAuditor } = renderWithMotion(<Sidebar />);
      const auditorInboxLink = screen.getByRole('link', { name: 'Approval Inbox' });
      expect(within(auditorInboxLink).queryByText(/^\d+$/)).not.toBeInTheDocument();
      unmountAuditor();

      // Approver (Kepala Unit)
      useWorkspaceStore.getState().setActivePersona('usr-ku-01');
      const store = useWorkspaceStore.getState();
      const expectedCount = store.submissions.filter((sub) =>
        canApproverActOnSubmission(sub, store.getActiveUser()),
      ).length;
      expect(expectedCount).toBeGreaterThan(0);

      renderWithMotion(<Sidebar />);
      const approverInboxLink = screen.getByRole('link', { name: 'Approval Inbox' });
      expect(within(approverInboxLink).getByText(String(expectedCount))).toBeInTheDocument();
    });
  });
});
