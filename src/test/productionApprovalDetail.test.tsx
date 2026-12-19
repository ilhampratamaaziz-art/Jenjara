import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '../core/auth/authContext';
import type { AuthContextValue } from '../core/auth/auth.types';
import { ProductionApprovalDetailPage } from '../pages/production/ProductionApprovalDetailPage';
import * as approvalsService from '../services/approvals.service';
import * as attachmentsService from '../services/attachments.service';
import * as delegationsService from '../services/delegations.service';
import * as profilesService from '../services/profiles.service';
import * as submissionsService from '../services/submissions.service';

const IDS = {
  approval1: '11111111-1111-4111-8111-111111111101',
  approval2: '11111111-1111-4111-8111-111111111102',
  submission: '22222222-2222-4222-8222-222222222201',
  applicant: '33333333-3333-4333-8333-333333333301',
  unit: '44444444-4444-4444-8444-444444444401',
  kuApprover: '55555555-5555-4555-8555-555555555501',
  mgrApprover: '55555555-5555-4555-8555-555555555502',
  delegateApprover: '55555555-5555-4555-8555-555555555503',
  rule: '66666666-6666-4666-8666-666666666601',
  attachment: '77777777-7777-4777-8777-777777777701',
};

const BASE_APPROVAL_1: approvalsService.SubmissionApprovalRecord = {
  id: IDS.approval1,
  submissionId: IDS.submission,
  stepOrder: 1,
  approverLevel: 'kepala_unit',
  originalApproverLevel: null,
  isEscalated: false,
  escalationReason: null,
  roleLabelSnapshot: 'Kepala Unit',
  subtitleSnapshot: 'Tingkat 1',
  assignedApproverId: IDS.kuApprover,
  assignedApproverNameSnapshot: 'Dr. Andi Saputra',
  status: 'Approved',
  decidedBy: IDS.kuApprover,
  delegationId: null,
  decidedAt: '2026-12-14T10:00:00Z',
  decisionNote: 'Sesuai rencana kerja unit.',
  createdAt: '2026-12-14T08:00:00Z',
};

const BASE_APPROVAL_2: approvalsService.SubmissionApprovalRecord = {
  id: IDS.approval2,
  submissionId: IDS.submission,
  stepOrder: 2,
  approverLevel: 'manajer',
  originalApproverLevel: null,
  isEscalated: false,
  escalationReason: null,
  roleLabelSnapshot: 'Manajer',
  subtitleSnapshot: 'Persetujuan Akhir',
  assignedApproverId: IDS.mgrApprover,
  assignedApproverNameSnapshot: 'Nadia Kusuma, M.M.',
  status: 'Current',
  decidedBy: null,
  delegationId: null,
  decidedAt: null,
  decisionNote: null,
  createdAt: '2026-12-14T08:00:00Z',
};

const BASE_SUBMISSION: submissionsService.SubmissionRecord = {
  id: IDS.submission,
  submissionNumber: 'PJ-2026-205',
  applicantId: IDS.applicant,
  unitId: IDS.unit,
  title: 'Pengadaan Server Staging Internal',
  submissionType: 'Pengadaan Perangkat',
  amount: 4_250_000,
  description: 'Server staging untuk pengujian sebelum rilis ke produksi.',
  status: 'In Review',
  ruleId: IDS.rule,
  ruleVersion: 2,
  ruleNameSnapshot: 'Jalur 2 Tingkat (Menengah)',
  currentStepOrder: 2,
  holdReason: null,
  submittedAt: '2026-12-14T08:10:00Z',
  completedAt: null,
  createdAt: '2026-12-14T08:00:00Z',
  updatedAt: '2026-12-14T10:00:00Z',
};

const BASE_ATTACHMENT: attachmentsService.SubmissionAttachmentRecord = {
  id: IDS.attachment,
  submissionId: IDS.submission,
  storageBucket: 'jenjara-attachments',
  storagePath: `${IDS.unit}/${IDS.submission}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa_RAB_Server.pdf`,
  fileName: 'RAB Server Staging.pdf',
  sizeBytes: 245_760,
  mimeType: 'application/pdf',
  isDemoPlaceholder: false,
  uploadedBy: IDS.applicant,
  createdAt: '2026-12-14T08:02:00Z',
};

const BASE_TIMELINE: submissionsService.SubmissionTimelineEventRecord[] = [
  {
    id: 'tl-1',
    submissionId: IDS.submission,
    eventType: 'SUBMITTED',
    actorDisplayName: 'Rina Wijaya',
    actorRoleLabel: 'applicant',
    oldStatus: 'Draft',
    newStatus: 'In Review',
    summaryNote: 'Pengajuan dikirim untuk proses persetujuan.',
    occurredAt: '2026-12-14T08:10:00Z',
  },
  {
    id: 'tl-2',
    submissionId: IDS.submission,
    eventType: 'APPROVED_STEP',
    actorDisplayName: 'Dr. Andi Saputra',
    actorRoleLabel: 'kepala_unit',
    oldStatus: 'In Review',
    newStatus: 'In Review',
    summaryNote: 'Sesuai rencana kerja unit.',
    occurredAt: '2026-12-14T10:00:00Z',
  },
];

function makeAuth(userId: string, fullName: string): AuthContextValue {
  return {
    status: 'authenticated',
    session: null,
    context: {
      userId,
      email: 'user@organisasi.id',
      profile: {
        id: userId,
        fullName,
        jobTitle: 'Manajer',
        unitId: IDS.unit,
        avatarInitials: 'NK',
        avatarBg: 'from-primary to-[#5B9EE8]',
        isActive: true,
      },
      unit: {
        id: IDS.unit,
        code: 'TI',
        name: 'Teknologi Informasi',
        isActive: true,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
      roleAssignments: [
        {
          id: 'ra-1',
          userId,
          role: 'manajer',
          policyCapability: null,
          unitId: null,
          isActive: true,
          assignedBy: null,
          createdAt: '2026-12-01T00:00:00Z',
          revokedAt: null,
        },
      ],
    },
    error: null,
    isConfigured: true,
    signIn: vi.fn(),
    signOut: vi.fn(),
    refreshContext: vi.fn(),
    clearError: vi.fn(),
  };
}

function renderPage(approvalId: string, auth: AuthContextValue) {
  return render(
    <MotionConfig reducedMotion="user">
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={[`/approval-inbox/${approvalId}`]}>
          <Routes>
            <Route path="/approval-inbox/:id" element={<ProductionApprovalDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </MotionConfig>,
  );
}

describe('H-1: ProductionApprovalDetailPage full context & security guards', () => {
  beforeEach(() => {
    vi.spyOn(approvalsService, 'getApprovalById').mockResolvedValue(BASE_APPROVAL_2);
    vi.spyOn(submissionsService, 'getSubmissionById').mockResolvedValue(BASE_SUBMISSION);
    vi.spyOn(approvalsService, 'listApprovalsForSubmission').mockResolvedValue([
      BASE_APPROVAL_1,
      BASE_APPROVAL_2,
    ]);
    vi.spyOn(attachmentsService, 'listSubmissionAttachments').mockResolvedValue([BASE_ATTACHMENT]);
    vi.spyOn(submissionsService, 'getSubmissionTimeline').mockResolvedValue(BASE_TIMELINE);
    vi.spyOn(delegationsService, 'listDelegations').mockResolvedValue([]);
    vi.spyOn(profilesService, 'getUnitById').mockResolvedValue({
      id: IDS.unit,
      code: 'TI',
      name: 'Teknologi Informasi',
      isActive: true,
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    });
    vi.spyOn(profilesService, 'getDirectoryProfiles').mockResolvedValue([
      {
        id: IDS.applicant,
        fullName: 'Rina Wijaya',
        jobTitle: 'Analis Sistem',
        unitId: IDS.unit,
        avatarInitials: 'RW',
        avatarBg: '',
        isActive: true,
      },
    ]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows loading state then loads submission via approval.submissionId with all required sections', async () => {
    const getApprovalSpy = vi.mocked(approvalsService.getApprovalById);
    const getSubmissionSpy = vi.mocked(submissionsService.getSubmissionById);

    renderPage(IDS.approval2, makeAuth(IDS.mgrApprover, 'Nadia Kusuma, M.M.'));

    expect(screen.getByText(/Memuat detail pengajuan/i)).toBeInTheDocument();

    // Submission info
    expect(await screen.findByText(/Pengadaan Server Staging Internal/i)).toBeInTheDocument();
    expect(getApprovalSpy).toHaveBeenCalledWith(null, IDS.approval2);
    expect(getSubmissionSpy).toHaveBeenCalledWith(null, IDS.submission);
    expect(screen.getByText('PJ-2026-205')).toBeInTheDocument();
    expect(screen.getByText('Pengadaan Perangkat')).toBeInTheDocument();
    expect(screen.getByText(/4\.250\.000/)).toBeInTheDocument();
    expect(screen.getByText('Teknologi Informasi')).toBeInTheDocument();
    expect(screen.getAllByText('Rina Wijaya').length).toBeGreaterThan(0);
    expect(
      screen.getByText('Server staging untuk pengujian sebelum rilis ke produksi.'),
    ).toBeInTheDocument();

    // Approval steps
    expect(screen.getByText(/Tahap 1: Kepala Unit/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Tahap 2: Manajer/i).length).toBeGreaterThan(0);
    expect(screen.getByText('Disetujui')).toBeInTheDocument();
    expect(screen.getByText('Giliran Aktif')).toBeInTheDocument();

    // Attachments
    expect(screen.getByText('RAB Server Staging.pdf')).toBeInTheDocument();
    expect(screen.getByText(/application\/pdf/i)).toBeInTheDocument();

    // Timeline order (SUBMITTED before APPROVED_STEP)
    const timelineEvents = screen.getAllByText(/SUBMITTED|APPROVED_STEP/);
    expect(timelineEvents).toHaveLength(2);
    expect(timelineEvents[0].textContent).toContain('SUBMITTED');
    expect(timelineEvents[1].textContent).toContain('APPROVED_STEP');
  });

  it('downloads attachments via short-lived signed URL and handles signed URL errors gracefully', async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const signedUrlSpy = vi
      .spyOn(attachmentsService, 'createAttachmentSignedUrl')
      .mockResolvedValueOnce('https://signed.example.invalid/token-short-lived')
      .mockRejectedValueOnce(new Error('Tautan unduhan kedaluwarsa atau akses ditolak.'));

    renderPage(IDS.approval2, makeAuth(IDS.mgrApprover, 'Nadia Kusuma, M.M.'));
    const downloadBtn = await screen.findByRole('button', { name: /Unduh/i });

    await user.click(downloadBtn);
    await waitFor(() => {
      expect(signedUrlSpy).toHaveBeenCalledWith(null, BASE_ATTACHMENT.storagePath);
      expect(openSpy).toHaveBeenCalledWith(
        'https://signed.example.invalid/token-short-lived',
        '_blank',
        'noopener,noreferrer',
      );
    });

    await user.click(downloadBtn);
    expect(
      await screen.findByText(/Tautan unduhan kedaluwarsa atau akses ditolak/i),
    ).toBeInTheDocument();
  });

  it('validates rejection reason (< 5 chars after trim) and calls decideSubmission RPC for eligible approver', async () => {
    const user = userEvent.setup();
    const decideSpy = vi
      .spyOn(approvalsService, 'decideSubmission')
      .mockResolvedValue({ status: 'Rejected' });

    renderPage(IDS.approval2, makeAuth(IDS.mgrApprover, 'Nadia Kusuma, M.M.'));
    const rejectBtn = await screen.findByRole('button', { name: /Tolak Pengajuan/i });

    // Whitespace-only must be rejected
    await user.type(screen.getByLabelText(/Catatan Keputusan/i), '    ');
    await user.click(rejectBtn);
    expect(screen.getByRole('alert')).toHaveTextContent(/minimal 5 karakter/i);
    expect(decideSpy).not.toHaveBeenCalled();

    // Short text must be rejected
    await user.clear(screen.getByLabelText(/Catatan Keputusan/i));
    await user.type(screen.getByLabelText(/Catatan Keputusan/i), 'No  ');
    await user.click(rejectBtn);
    expect(decideSpy).not.toHaveBeenCalled();

    // Valid reason invokes RPC with approvalId (not submissionId)
    await user.clear(screen.getByLabelText(/Catatan Keputusan/i));
    await user.type(screen.getByLabelText(/Catatan Keputusan/i), 'Perlu perbandingan vendor.');
    await user.click(rejectBtn);

    await waitFor(() => {
      expect(decideSpy).toHaveBeenCalledWith(null, {
        approvalId: IDS.approval2,
        decision: 'REJECTED',
        note: 'Perlu perbandingan vendor.',
      });
    });
    expect(await screen.findByText(/Penolakan berhasil dicatat oleh server/i)).toBeInTheDocument();
  });

  it('allows an active matching delegate to view and decide on the step', async () => {
    vi.mocked(delegationsService.listDelegations).mockResolvedValue([
      {
        id: 'dlg-active-1',
        delegatorId: IDS.mgrApprover,
        delegateId: IDS.delegateApprover,
        role: 'manajer',
        unitId: null,
        reason: 'Cuti tahunan disetujui pimpinan.',
        validFrom: new Date(Date.now() - 3600_000).toISOString(),
        validUntil: new Date(Date.now() + 86_400_000).toISOString(),
        status: 'ACTIVE',
        createdBy: IDS.mgrApprover,
        revokedBy: null,
        revokedAt: null,
        createdAt: new Date(Date.now() - 3600_000).toISOString(),
      },
    ]);

    renderPage(IDS.approval2, makeAuth(IDS.delegateApprover, 'Budi Delegate'));
    expect(await screen.findByText(/Giliran Anda via Delegasi Aktif/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Setujui Tahap Ini/i })).toBeInTheDocument();
  });

  it('hides decision buttons for non-assigned approver, self-applicant, and non-current step', async () => {
    // 1. Non-assigned user (Kepala Unit opening Manajer step)
    const { unmount: u1 } = renderPage(IDS.approval2, makeAuth(IDS.kuApprover, 'Dr. Andi Saputra'));
    expect(await screen.findByText(/Bukan Giliran \/ Tidak Memiliki Kewenangan/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Setujui Tahap Ini/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tolak Pengajuan/i })).not.toBeInTheDocument();
    u1();

    // 2. Self-applicant (even if listed as assigned approver)
    const { unmount: u2 } = renderPage(IDS.approval2, makeAuth(IDS.applicant, 'Rina Wijaya'));
    expect(await screen.findByText(/Anti-Self-Approval/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Setujui Tahap Ini/i })).not.toBeInTheDocument();
    u2();

    // 3. Step already Approved (not Current)
    vi.mocked(approvalsService.getApprovalById).mockResolvedValue(BASE_APPROVAL_1);
    renderPage(IDS.approval1, makeAuth(IDS.kuApprover, 'Dr. Andi Saputra'));
    expect(await screen.findByText(/Tahap Tidak Sedang Menunggu Keputusan/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Setujui Tahap Ini/i })).not.toBeInTheDocument();
  });

  it('hides decision buttons and displays error state when submission fails to load or approval is missing', async () => {
    vi.mocked(submissionsService.getSubmissionById).mockResolvedValue(null);
    const { unmount } = renderPage(IDS.approval2, makeAuth(IDS.mgrApprover, 'Nadia Kusuma, M.M.'));
    expect(await screen.findByText(/Detail persetujuan tidak dapat dimuat/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Setujui Tahap Ini/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tolak Pengajuan/i })).not.toBeInTheDocument();
    unmount();

    vi.mocked(approvalsService.getApprovalById).mockResolvedValue(null);
    renderPage(IDS.approval2, makeAuth(IDS.mgrApprover, 'Nadia Kusuma, M.M.'));
    expect(
      await screen.findByText(/Tahap persetujuan tidak ditemukan atau Anda tidak memiliki hak akses/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Setujui Tahap Ini/i })).not.toBeInTheDocument();
  });

  it('renders clean empty states when attachments and timeline are empty', async () => {
    vi.mocked(attachmentsService.listSubmissionAttachments).mockResolvedValue([]);
    vi.mocked(submissionsService.getSubmissionTimeline).mockResolvedValue([]);

    renderPage(IDS.approval2, makeAuth(IDS.mgrApprover, 'Nadia Kusuma, M.M.'));
    expect(
      await screen.findByText(/Tidak ada berkas lampiran pada pengajuan ini/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Belum ada catatan timeline pada pengajuan ini/i),
    ).toBeInTheDocument();
  });
});
