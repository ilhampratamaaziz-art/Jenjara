import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { resolveAppMode } from '../core/appMode';
import { AuthContext } from '../core/auth/authContext';
import type { AuthContextValue } from '../core/auth/auth.types';
import { PRODUCTION_AUTH_IMPLEMENTED } from '../core/authConfig';
import { ProductionGuard } from '../components/auth/ProductionGuard';
import { LoginPage } from '../pages/LoginPage';
import { ProductionApprovalDetailPage } from '../pages/production/ProductionApprovalDetailPage';
import * as approvalsService from '../services/approvals.service';
import * as attachmentsService from '../services/attachments.service';
import * as delegationsService from '../services/delegations.service';
import * as profilesService from '../services/profiles.service';
import * as submissionsService from '../services/submissions.service';

function makeAuthContext(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    status: 'unauthenticated',
    session: null,
    context: null,
    error: null,
    isConfigured: true,
    signIn: vi.fn().mockResolvedValue(undefined),
    signOut: vi.fn().mockResolvedValue(undefined),
    refreshContext: vi.fn().mockResolvedValue(undefined),
    clearError: vi.fn(),
    ...overrides,
  };
}

const VALID_CONTEXT: NonNullable<AuthContextValue['context']> = {
  userId: '11111111-1111-4111-8111-111111111111',
  email: 'user@organisasi.id',
  profile: {
    id: '11111111-1111-4111-8111-111111111111',
    fullName: 'Rina Wijaya',
    jobTitle: 'Staf',
    unitId: '22222222-2222-4222-8222-222222222222',
    avatarInitials: 'RW',
    avatarBg: 'from-primary to-[#5B9EE8]',
    isActive: true,
  },
  unit: {
    id: '22222222-2222-4222-8222-222222222222',
    code: 'OPS',
    name: 'Operasional',
    isActive: true,
    createdAt: '2026-12-14T00:00:00Z',
    updatedAt: '2026-12-14T00:00:00Z',
  },
  roleAssignments: [
    {
      id: '33333333-3333-4333-8333-333333333333',
      userId: '11111111-1111-4111-8111-111111111111',
      role: 'applicant',
      policyCapability: null,
      unitId: '22222222-2222-4222-8222-222222222222',
      isActive: true,
      assignedBy: null,
      createdAt: '2026-12-14T00:00:00Z',
      revokedAt: null,
    },
  ],
};

describe('Phase D Frontend & Supabase Workflow Integration', () => {
  it('resolves explicit app mode safely and never silently falls back from production', () => {
    expect(PRODUCTION_AUTH_IMPLEMENTED).toBe(false);
    expect(resolveAppMode({}).mode).toBe('demo');
    expect(resolveAppMode({ VITE_AUTH_MODE: 'demo' }).mode).toBe('demo');
    expect(resolveAppMode({ VITE_AUTH_MODE: 'production' }).mode).toBe('production_misconfigured');
    expect(
      resolveAppMode({
        VITE_AUTH_MODE: 'production',
        VITE_SUPABASE_URL: 'https://demo-project.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_demo',
      }).mode,
    ).toBe('production');
  });

  it('validates LoginPage input and invokes signIn', async () => {
    const user = userEvent.setup();
    const signIn = vi.fn().mockResolvedValue(undefined);
    const authValue = makeAuthContext({ signIn });

    render(
      <AuthContext.Provider value={authValue}>
        <LoginPage />
      </AuthContext.Provider>,
    );

    await user.click(screen.getByRole('button', { name: 'Masuk' }));
    expect(screen.getByText(/Masukkan alamat email perusahaan yang valid/i)).toBeInTheDocument();
    expect(signIn).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Email Organisasi/i), 'rina@organisasi.id');
    await user.type(screen.getByLabelText('Kata Sandi'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));

    await waitFor(() => {
      expect(signIn).toHaveBeenCalledWith('rina@organisasi.id', 'password123');
    });
  });

  it('blocks protected routes when unauthenticated, missing profile, inactive, missing unit, or missing role', () => {
    const renderWithAuth = (authValue: AuthContextValue) =>
      render(
        <AuthContext.Provider value={authValue}>
          <ProductionGuard>
            <div>PROTECTED_CONTENT</div>
          </ProductionGuard>
        </AuthContext.Provider>,
      );

    const { unmount: u1 } = renderWithAuth(makeAuthContext({ status: 'unauthenticated' }));
    expect(screen.getByText(/Masuk ke JENJARA/i)).toBeInTheDocument();
    expect(screen.queryByText('PROTECTED_CONTENT')).not.toBeInTheDocument();
    u1();

    const { unmount: u2 } = renderWithAuth(
      makeAuthContext({
        status: 'authenticated',
        context: { ...VALID_CONTEXT, profile: null },
      }),
    );
    expect(screen.getByText(/Profil Belum Terdaftar/i)).toBeInTheDocument();
    u2();

    const { unmount: u3 } = renderWithAuth(
      makeAuthContext({
        status: 'authenticated',
        context: {
          ...VALID_CONTEXT,
          profile: { ...VALID_CONTEXT.profile!, isActive: false },
        },
      }),
    );
    expect(screen.getByText(/Akun Tidak Aktif/i)).toBeInTheDocument();
    u3();

    const { unmount: u4 } = renderWithAuth(
      makeAuthContext({
        status: 'authenticated',
        context: { ...VALID_CONTEXT, unit: null },
      }),
    );
    expect(screen.getByText(/Unit Organisasi Belum Ditentukan/i)).toBeInTheDocument();
    u4();

    const { unmount: u5 } = renderWithAuth(
      makeAuthContext({
        status: 'authenticated',
        context: { ...VALID_CONTEXT, roleAssignments: [] },
      }),
    );
    expect(screen.getByText(/Belum Ada Peran Aktif/i)).toBeInTheDocument();
    u5();

    renderWithAuth(
      makeAuthContext({
        status: 'authenticated',
        context: VALID_CONTEXT,
      }),
    );
    expect(screen.getByText('PROTECTED_CONTENT')).toBeInTheDocument();
  });

  it('enforces reject reason validation and calls decideSubmission in ProductionApprovalDetailPage', async () => {
    const user = userEvent.setup();
    const approvalId = '44444444-4444-4444-8444-444444444444';
    const submissionId = '55555555-5555-4555-8555-555555555555';
    const approverId = '66666666-6666-4666-8666-666666666666';

    const getApprovalSpy = vi.spyOn(approvalsService, 'getApprovalById').mockResolvedValue({
      id: approvalId,
      submissionId,
      stepOrder: 1,
      approverLevel: 'kepala_unit',
      originalApproverLevel: null,
      isEscalated: false,
      escalationReason: null,
      roleLabelSnapshot: 'Kepala Unit',
      subtitleSnapshot: 'Tingkat 1',
      assignedApproverId: approverId,
      assignedApproverNameSnapshot: 'Dr. Andi Saputra',
      status: 'Current',
      decidedBy: null,
      delegationId: null,
      decidedAt: null,
      decisionNote: null,
      createdAt: '2026-12-14T08:00:00Z',
    });
    const getSubmissionSpy = vi.spyOn(submissionsService, 'getSubmissionById').mockResolvedValue({
      id: submissionId,
      submissionNumber: 'PJ-2026-101',
      applicantId: VALID_CONTEXT.userId,
      unitId: VALID_CONTEXT.unit!.id,
      title: 'Pengadaan Switch Laboratorium',
      submissionType: 'Pengadaan Perangkat',
      amount: 3_500_000,
      description: 'Pengadaan switch jaringan 24-port gigabit.',
      status: 'In Review',
      ruleId: '77777777-7777-4777-8777-777777777777',
      ruleVersion: 1,
      ruleNameSnapshot: 'Jalur 2 Tingkat',
      currentStepOrder: 1,
      holdReason: null,
      submittedAt: '2026-12-14T08:00:00Z',
      completedAt: null,
      createdAt: '2026-12-14T07:55:00Z',
      updatedAt: '2026-12-14T08:00:00Z',
    });
    const listApprovalsSpy = vi.spyOn(approvalsService, 'listApprovalsForSubmission').mockResolvedValue([]);
    const listAttachmentsSpy = vi.spyOn(attachmentsService, 'listSubmissionAttachments').mockResolvedValue([]);
    const timelineSpy = vi.spyOn(submissionsService, 'getSubmissionTimeline').mockResolvedValue([]);
    const delegationsSpy = vi.spyOn(delegationsService, 'listDelegations').mockResolvedValue([]);
    const unitSpy = vi.spyOn(profilesService, 'getUnitById').mockResolvedValue(VALID_CONTEXT.unit);
    const dirSpy = vi.spyOn(profilesService, 'getDirectoryProfiles').mockResolvedValue([]);
    const decideSpy = vi
      .spyOn(approvalsService, 'decideSubmission')
      .mockResolvedValue({ status: 'Approved' });

    const approverAuth = makeAuthContext({
      status: 'authenticated',
      context: {
        ...VALID_CONTEXT,
        userId: approverId,
        profile: { ...VALID_CONTEXT.profile!, id: approverId, fullName: 'Dr. Andi Saputra' },
      },
    });

    render(
      <AuthContext.Provider value={approverAuth}>
        <MemoryRouter initialEntries={[`/approval-inbox/${approvalId}`]}>
          <Routes>
            <Route path="/approval-inbox/:id" element={<ProductionApprovalDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    const rejectBtn = await screen.findByRole('button', { name: /Tolak Pengajuan/i });
    await user.click(rejectBtn);
    expect(screen.getByText(/Alasan penolakan wajib diisi minimal 5 karakter/i)).toBeInTheDocument();
    expect(decideSpy).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Catatan Keputusan/i), 'Disetujui sesuai anggaran.');
    await user.click(screen.getByRole('button', { name: /Setujui Tahap Ini/i }));

    await waitFor(() => {
      expect(decideSpy).toHaveBeenCalledWith(null, {
        approvalId,
        decision: 'APPROVED',
        note: 'Disetujui sesuai anggaran.',
      });
    });
    expect(screen.getByText(/Persetujuan berhasil dicatat oleh server/i)).toBeInTheDocument();

    getApprovalSpy.mockRestore();
    getSubmissionSpy.mockRestore();
    listApprovalsSpy.mockRestore();
    listAttachmentsSpy.mockRestore();
    timelineSpy.mockRestore();
    delegationsSpy.mockRestore();
    unitSpy.mockRestore();
    dirSpy.mockRestore();
    decideSpy.mockRestore();
  });
});
