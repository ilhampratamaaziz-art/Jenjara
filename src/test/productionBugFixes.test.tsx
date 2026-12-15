import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { isProductionNavItemActive } from '../components/auth/navMatch';
import { ProductionShell } from '../components/auth/ProductionShell';
import { AuthContext } from '../core/auth/authContext';
import type { AuthContextValue } from '../core/auth/auth.types';
import { ProductionSubmissionDetailPage } from '../pages/production/ProductionSubmissionDetailPage';
import * as submissionsService from '../services/submissions.service';
import * as approvalsService from '../services/approvals.service';
import * as attachmentsService from '../services/attachments.service';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const UNIT_ID = '22222222-2222-4222-8222-222222222222';
const SUBMISSION_ID = '44444444-4444-4444-8444-444444444444';

const AUTH_VALUE: AuthContextValue = {
  status: 'authenticated',
  session: null,
  isConfigured: true,
  error: null,
  context: {
    userId: USER_ID,
    email: 'stage-applicant@jenjara.test',
    profile: {
      id: USER_ID,
      fullName: 'Stage Applicant',
      jobTitle: 'Staf',
      unitId: UNIT_ID,
      avatarInitials: 'SA',
      avatarBg: 'from-primary to-[#5B9EE8]',
      isActive: true,
    },
    unit: {
      id: UNIT_ID,
      code: 'UJI',
      name: 'Unit Uji Stage 4',
      isActive: true,
      createdAt: '2026-12-14T00:00:00Z',
      updatedAt: '2026-12-14T00:00:00Z',
    },
    roleAssignments: [
      {
        id: '33333333-3333-4333-8333-333333333333',
        userId: USER_ID,
        role: 'applicant',
        policyCapability: null,
        unitId: UNIT_ID,
        isActive: true,
        assignedBy: null,
        createdAt: '2026-12-14T00:00:00Z',
        revokedAt: null,
      },
    ],
  },
  signIn: vi.fn(),
  signOut: vi.fn(),
  refreshContext: vi.fn(),
  clearError: vi.fn(),
};

const ALL_NAV_ROUTES = [
  '/',
  '/pengajuan-saya',
  '/pengajuan-saya/baru',
  '/approval-inbox',
  '/riwayat-persetujuan',
  '/simulator-jalur',
  '/bantuan',
  '/dokumentasi',
];

function getActiveItems(pathname: string): string[] {
  return ALL_NAV_ROUTES.filter((itemTo) => isProductionNavItemActive(itemTo, pathname));
}

describe('BUG 2 — Production sidebar segment-aware active matching', () => {
  it('activates ONLY Pengajuan Saya on /pengajuan-saya', () => {
    expect(getActiveItems('/pengajuan-saya')).toEqual(['/pengajuan-saya']);
    expect(getActiveItems('/pengajuan-saya/')).toEqual(['/pengajuan-saya']);
  });

  it('activates ONLY Buat Pengajuan on /pengajuan-saya/baru (no double active)', () => {
    expect(getActiveItems('/pengajuan-saya/baru')).toEqual(['/pengajuan-saya/baru']);
    expect(getActiveItems('/pengajuan-saya/baru/')).toEqual(['/pengajuan-saya/baru']);
  });

  it('activates ONLY Pengajuan Saya on /pengajuan/:id detail route', () => {
    expect(getActiveItems(`/pengajuan/${SUBMISSION_ID}`)).toEqual(['/pengajuan-saya']);
  });

  it('keeps every other sidebar route strictly single-active with no regressions', () => {
    expect(getActiveItems('/')).toEqual(['/']);
    expect(getActiveItems('/approval-inbox')).toEqual(['/approval-inbox']);
    expect(getActiveItems('/approval-inbox/step-1')).toEqual(['/approval-inbox']);
    expect(getActiveItems('/riwayat-persetujuan')).toEqual(['/riwayat-persetujuan']);
    expect(getActiveItems('/simulator-jalur')).toEqual(['/simulator-jalur']);
    expect(getActiveItems('/bantuan')).toEqual(['/bantuan']);
    expect(getActiveItems('/dokumentasi')).toEqual(['/dokumentasi']);
  });

  it('renders exactly one aria-current="page" link on /pengajuan-saya/baru', () => {
    render(
      <AuthContext.Provider value={AUTH_VALUE}>
        <MemoryRouter initialEntries={['/pengajuan-saya/baru']}>
          <ProductionShell>
            <div>form</div>
          </ProductionShell>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    const activeLinks = screen
      .getAllByRole('link')
      .filter((el) => el.getAttribute('aria-current') === 'page');
    expect(activeLinks).toHaveLength(1);
    expect(activeLinks[0]).toHaveTextContent('Buat Pengajuan');
  });
});

describe('BUG 1 — Stale attachment error cleanup & re-selection', () => {
  const MOCK_SUBMISSION: submissionsService.SubmissionRecord = {
    id: SUBMISSION_ID,
    submissionNumber: 'JEN-20261214-TEST',
    applicantId: USER_ID,
    unitId: UNIT_ID,
    title: 'Draft Lampiran Test',
    submissionType: 'Pengadaan Barang',
    amount: 1_500_000,
    description: 'Pengujian bug error lampiran.',
    status: 'Draft',
    ruleId: '55555555-5555-4555-8555-555555555555',
    ruleNameSnapshot: 'Staging Attachment Test Rule',
    ruleVersion: 1,
    currentStepOrder: null,
    holdReason: null,
    submittedAt: null,
    completedAt: null,
    createdAt: '2026-12-14T00:00:00Z',
    updatedAt: '2026-12-14T00:00:00Z',
  };

  function setupPage() {
    vi.spyOn(submissionsService, 'getSubmissionById').mockResolvedValue(MOCK_SUBMISSION);
    vi.spyOn(submissionsService, 'getSubmissionTimeline').mockResolvedValue([]);
    vi.spyOn(approvalsService, 'listApprovalsForSubmission').mockResolvedValue([]);

    return render(
      <AuthContext.Provider value={AUTH_VALUE}>
        <MemoryRouter initialEntries={[`/pengajuan/${SUBMISSION_ID}`]}>
          <Routes>
            <Route path="/pengajuan/:id" element={<ProductionSubmissionDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );
  }

  it('clears invalid MIME error when a valid PDF is subsequently uploaded, and allows re-selecting the same file', async () => {
    const listSpy = vi.spyOn(attachmentsService, 'listSubmissionAttachments');
    listSpy.mockResolvedValueOnce([]);
    listSpy.mockResolvedValueOnce([
      {
        id: '66666666-6666-4666-8666-666666666666',
        submissionId: SUBMISSION_ID,
        storageBucket: 'jenjara-attachments',
        storagePath: `${UNIT_ID}/${SUBMISSION_ID}/77777777-7777-4777-8777-777777777777_valid.pdf`,
        fileName: 'valid.pdf',
        sizeBytes: 603,
        mimeType: 'application/pdf',
        isDemoPlaceholder: false,
        uploadedBy: USER_ID,
        createdAt: '2026-12-14T00:00:00Z',
      },
    ]);
    listSpy.mockResolvedValueOnce([
      {
        id: '66666666-6666-4666-8666-666666666666',
        submissionId: SUBMISSION_ID,
        storageBucket: 'jenjara-attachments',
        storagePath: `${UNIT_ID}/${SUBMISSION_ID}/77777777-7777-4777-8777-777777777777_valid.pdf`,
        fileName: 'valid.pdf',
        sizeBytes: 603,
        mimeType: 'application/pdf',
        isDemoPlaceholder: false,
        uploadedBy: USER_ID,
        createdAt: '2026-12-14T00:00:00Z',
      },
    ]);

    const uploadSpy = vi.spyOn(attachmentsService, 'uploadAndRegisterAttachment');
    uploadSpy.mockRejectedValueOnce(
      new Error('Format file tidak didukung. Gunakan PDF, JPG, PNG, DOCX, atau XLSX.'),
    );
    uploadSpy.mockResolvedValue({
      attachmentId: '66666666-6666-4666-8666-666666666666',
      storagePath: `${UNIT_ID}/${SUBMISSION_ID}/77777777-7777-4777-8777-777777777777_valid.pdf`,
    });

    setupPage();

    const fileInput = (await screen.findByLabelText('Unggah lampiran pengajuan')) as HTMLInputElement;

    // 1. Invalid MIME shows error
    fireEvent.change(fileInput, {
      target: { files: [new File(['bad'], 'bad.txt', { type: 'text/plain' })] },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(/Format file tidak didukung/i);
    expect(fileInput.value).toBe('');

    // 2. Valid PDF clears the previous error and updates list
    const validPdf = new File(['%PDF-1.4'], 'valid.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [validPdf] } });

    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
    expect(screen.getByText('valid.pdf')).toBeInTheDocument();
    expect(screen.getByText('Lampiran (1/10)')).toBeInTheDocument();
    expect(fileInput.value).toBe('');

    // 3. Same file can be selected again cleanly
    fireEvent.change(fileInput, { target: { files: [validPdf] } });
    await waitFor(() => {
      expect(uploadSpy).toHaveBeenCalledTimes(3);
    });
  });

  it('keeps showing the error when an upload fails', async () => {
    vi.spyOn(attachmentsService, 'listSubmissionAttachments').mockResolvedValue([]);
    vi.spyOn(attachmentsService, 'uploadAndRegisterAttachment').mockRejectedValueOnce(
      new Error('Gagal mengunggah berkas ke penyimpanan privat.'),
    );

    setupPage();
    const fileInput = (await screen.findByLabelText('Unggah lampiran pengajuan')) as HTMLInputElement;

    fireEvent.change(fileInput, {
      target: { files: [new File(['%PDF-1.4'], 'fail.pdf', { type: 'application/pdf' })] },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Gagal mengunggah berkas ke penyimpanan privat/i,
    );
  });
});
