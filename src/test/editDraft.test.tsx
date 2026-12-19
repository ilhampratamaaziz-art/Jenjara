import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '../core/auth/authContext';
import type { AuthContextValue } from '../core/auth/auth.types';
import { CreateSubmissionPage } from '../pages/CreateSubmissionPage';
import { SubmissionDetailPage } from '../pages/SubmissionDetailPage';
import { ProductionCreateSubmissionPage } from '../pages/production/ProductionCreateSubmissionPage';
import * as submissionsService from '../services/submissions.service';
import type { TypedSupabaseClient } from '../services/serviceUtils';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

function renderDemo(ui: React.ReactElement, initialEntries: string[]) {
  return render(
    <MotionConfig reducedMotion="user">
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </MotionConfig>,
  );
}

const PROD_IDS = {
  draft: '11111111-1111-4111-8111-111111111901',
  owner: '22222222-2222-4222-8222-222222222901',
  otherUser: '33333333-3333-4333-8333-333333333901',
  unit: '44444444-4444-4444-8444-444444444901',
  rule: '55555555-5555-4555-8555-555555555901',
};

const PROD_DRAFT_ROW: submissionsService.SubmissionRecord = {
  id: PROD_IDS.draft,
  submissionNumber: 'JEN-20261219-ABCD1234',
  applicantId: PROD_IDS.owner,
  unitId: PROD_IDS.unit,
  title: 'Draf Awal Pengadaan Router',
  submissionType: 'Pengadaan Perangkat',
  amount: 2_500_000,
  description: 'Pengadaan router cadangan untuk ruang server utama.',
  status: 'Draft',
  ruleId: PROD_IDS.rule,
  ruleVersion: 1,
  ruleNameSnapshot: 'Jalur 2 Tingkat',
  currentStepOrder: null,
  holdReason: null,
  submittedAt: null,
  completedAt: null,
  createdAt: '2026-12-19T01:00:00Z',
  updatedAt: '2026-12-19T01:00:00Z',
};

function makeProdAuth(userId: string): AuthContextValue {
  return {
    status: 'authenticated',
    session: null,
    context: {
      userId,
      email: 'user@organisasi.id',
      profile: {
        id: userId,
        fullName: 'Rina Wijaya',
        jobTitle: 'Staf',
        unitId: PROD_IDS.unit,
        avatarInitials: 'RW',
        avatarBg: '',
        isActive: true,
      },
      unit: {
        id: PROD_IDS.unit,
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
          role: 'applicant',
          policyCapability: null,
          unitId: PROD_IDS.unit,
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

describe('M-1: Edit Draft — Demo Mode', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useWorkspaceStore.getState().resetDemoData();
    useWorkspaceStore.getState().setActivePersona('usr-app-01');
  });

  it('allows Draft owner to open Edit mode, pre-fills values, saves in place with same ID/number, keeps Draft status & inactive route, and records DRAFT_UPDATED audit log', async () => {
    const user = userEvent.setup();
    const initialCount = useWorkspaceStore.getState().submissions.length;
    const draft = useWorkspaceStore.getState().createSubmission({
      title: 'Draf Awal Printer Lab',
      type: 'Operasional & ATK',
      amount: 750_000,
      unitId: 'unit-ti',
      description: 'Pengadaan awal tinta dan kertas untuk printer laboratorium.',
      saveAsDraft: true,
    });
    const oldLogIds = useWorkspaceStore.getState().auditLogs.map((l) => l.id);

    renderDemo(
      <Routes>
        <Route path="/pengajuan/:id" element={<SubmissionDetailPage />} />
        <Route path="/pengajuan/:id/edit" element={<CreateSubmissionPage />} />
      </Routes>,
      [`/pengajuan/${draft.id}`],
    );

    const editLink = screen.getByRole('link', { name: /Edit Draf/i });
    await user.click(editLink);

    // Pre-filled form verification
    expect(screen.getByRole('heading', { name: /Edit Draf Pengajuan/i })).toBeInTheDocument();
    const titleInput = screen.getByLabelText(/Judul Pengajuan/i) as HTMLInputElement;
    const descInput = screen.getByLabelText(/Deskripsi & Justifikasi Kebutuhan/i) as HTMLTextAreaElement;
    expect(titleInput.value).toBe('Draf Awal Printer Lab');
    expect(descInput.value).toBe('Pengadaan awal tinta dan kertas untuk printer laboratorium.');

    // Update title, amount (upgrades rule tier 1 -> tier 3), and description
    fireEvent.change(titleInput, { target: { value: 'Draf Revisi Perangkat Lab' } });
    fireEvent.change(screen.getByLabelText(/Nominal Pengajuan/i), { target: { value: '6500000' } });
    fireEvent.change(descInput, {
      target: { value: 'Revisi pengadaan perangkat keras lengkap untuk laboratorium utama.' },
    });
    await user.click(screen.getByRole('button', { name: /Simpan Perubahan/i }));

    // Returns to detail page with updated values
    expect(await screen.findByText(/Draf Revisi Perangkat Lab/i)).toBeInTheDocument();

    const state = useWorkspaceStore.getState();
    expect(state.submissions).toHaveLength(initialCount + 1); // no duplicate created
    const updated = state.submissions.find((s) => s.id === draft.id)!;
    expect(updated.id).toBe(draft.id);
    expect(updated.submissionNumber).toBe(draft.submissionNumber);
    expect(updated.status).toBe('Draft');
    expect(updated.amount).toBe(6_500_000);
    expect(updated.currentStepOrder).toBeNull();
    expect(updated.approvalRoute.every((st) => st.status === 'Waiting')).toBe(true);
    expect(updated.approvalRoute).toHaveLength(3); // updated rule tier 3 snapshot (still Waiting)

    // Old audit logs preserved + new DRAFT_UPDATED recorded
    expect(oldLogIds.every((oid) => state.auditLogs.some((l) => l.id === oid))).toBe(true);
    const updateLog = state.auditLogs.find(
      (l) => l.submissionId === draft.id && l.action === 'DRAFT_UPDATED',
    );
    expect(updateLog).toBeDefined();
    expect(updateLog?.actorId).toBe('usr-app-01');
    expect(updateLog?.oldStatus).toBe('Draft');
    expect(updateLog?.newStatus).toBe('Draft');
  });

  it('blocks non-owner Approver, Auditor, and submitted records from editing in both UI and store', () => {
    const draft = useWorkspaceStore.getState().createSubmission({
      title: 'Draf Dilindungi Pemilik',
      type: 'Operasional & ATK',
      amount: 500_000,
      unitId: 'unit-ti',
      description: 'Draf ini hanya boleh diubah oleh pemilik pemohonnya.',
      saveAsDraft: true,
    });

    // 1. Approver (non-owner)
    useWorkspaceStore.getState().setActivePersona('usr-ku-01');
    expect(() =>
      useWorkspaceStore.getState().updateDraft(draft.id, {
        title: 'Hack Title',
        type: 'Operasional & ATK',
        amount: 500_000,
        unitId: 'unit-ti',
        description: 'Percobaan edit oleh bukan pemilik.',
      }),
    ).toThrow(/Akses ditolak/i);

    const { unmount: u1 } = renderDemo(
      <Routes>
        <Route path="/pengajuan/:id/edit" element={<CreateSubmissionPage />} />
      </Routes>,
      [`/pengajuan/${draft.id}/edit`],
    );
    expect(screen.getByText(/Akses ditolak/i)).toBeInTheDocument();
    u1();

    // 2. Auditor (read-only)
    useWorkspaceStore.getState().setActivePersona('usr-jury-01');
    expect(() =>
      useWorkspaceStore.getState().updateDraft(draft.id, {
        title: 'Hack Auditor',
        type: 'Operasional & ATK',
        amount: 500_000,
        unitId: 'unit-ti',
        description: 'Percobaan edit oleh auditor.',
      }),
    ).toThrow(/Akses ditolak/i);

    const { unmount: u2 } = renderDemo(
      <Routes>
        <Route path="/pengajuan/:id" element={<SubmissionDetailPage />} />
      </Routes>,
      [`/pengajuan/${draft.id}`],
    );
    expect(screen.queryByRole('link', { name: /Edit Draf/i })).not.toBeInTheDocument();
    u2();

    // 3. Submitted record cannot be edited even by owner
    useWorkspaceStore.getState().setActivePersona('usr-app-01');
    useWorkspaceStore.getState().submitDraft(draft.id);
    expect(() =>
      useWorkspaceStore.getState().updateDraft(draft.id, {
        title: 'Edit Setelah Kirim',
        type: 'Operasional & ATK',
        amount: 500_000,
        unitId: 'unit-ti',
        description: 'Tidak boleh diedit setelah dikirim.',
      }),
    ).toThrow(/Akses ditolak|Draft/i);

    renderDemo(
      <Routes>
        <Route path="/pengajuan/:id/edit" element={<CreateSubmissionPage />} />
      </Routes>,
      [`/pengajuan/${draft.id}/edit`],
    );
    expect(screen.getByText(/Pengajuan tidak dapat diedit/i)).toBeInTheDocument();
  });

  it('validates input during Edit Draft and confirms before discarding unsaved changes', async () => {
    const user = userEvent.setup();
    const draft = useWorkspaceStore.getState().createSubmission({
      title: 'Draf Uji Validasi',
      type: 'Operasional & ATK',
      amount: 500_000,
      unitId: 'unit-ti',
      description: 'Pengujian validasi dan konfirmasi buang perubahan draf.',
      saveAsDraft: true,
    });

    renderDemo(
      <Routes>
        <Route path="/pengajuan/:id" element={<SubmissionDetailPage />} />
        <Route path="/pengajuan/:id/edit" element={<CreateSubmissionPage />} />
      </Routes>,
      [`/pengajuan/${draft.id}/edit`],
    );

    const titleInput = screen.getByLabelText(/Judul Pengajuan/i);
    fireEvent.change(titleInput, { target: { value: 'Ab' } });
    await user.click(screen.getByRole('button', { name: /Simpan Perubahan/i }));
    expect(screen.getByText(/Judul pengajuan minimal 4 karakter/i)).toBeInTheDocument();

    // Cancel with dirty changes opens confirmation modal
    await user.click(screen.getByRole('button', { name: /^Batal$/i }));
    expect(await screen.findByText(/Buang Perubahan Draf\?/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Ya, Buang Perubahan/i }));
    expect(await screen.findByText(/Draf Uji Validasi/i)).toBeInTheDocument();
  });
});

describe('M-1: Edit Draft — Production Mode (mocked RPC, live DB migration pending)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('service updateDraft invokes jenjara_update_draft RPC exclusively and never calls table update()', async () => {
    const rpcSpy = vi.fn().mockResolvedValue({ data: PROD_IDS.draft, error: null });
    const updateSpy = vi.fn();
    const fromSpy = vi.fn().mockReturnValue({ update: updateSpy });
    const mockClient = { rpc: rpcSpy, from: fromSpy } as unknown as TypedSupabaseClient;

    const returnedId = await submissionsService.updateDraft(mockClient, PROD_IDS.draft, {
      title: 'Revisi Server Staging',
      submissionType: 'Pengadaan Perangkat',
      amount: 3_000_000,
      description: 'Pembaruan spesifikasi server staging untuk uji coba.',
    });

    expect(returnedId).toBe(PROD_IDS.draft);
    expect(rpcSpy).toHaveBeenCalledWith('jenjara_update_draft', {
      p_submission_id: PROD_IDS.draft,
      p_title: 'Revisi Server Staging',
      p_submission_type: 'Pengadaan Perangkat',
      p_amount: 3_000_000,
      p_description: 'Pembaruan spesifikasi server staging untuk uji coba.',
    });
    expect(fromSpy).not.toHaveBeenCalled();
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('allows owner to edit Draft via RPC, rejects non-owner & non-Draft, and surfaces concurrent submit race error', async () => {
    const user = userEvent.setup();
    vi.spyOn(submissionsService, 'getSubmissionById').mockResolvedValue(PROD_DRAFT_ROW);
    const updateRpcSpy = vi
      .spyOn(submissionsService, 'updateDraft')
      .mockResolvedValueOnce(PROD_IDS.draft)
      .mockRejectedValueOnce(new Error('Only the owner of an active draft can edit it'));
    const submitSpy = vi.spyOn(submissionsService, 'submitSubmission');

    // 1. Owner happy path
    const { unmount: u1 } = render(
      <MotionConfig reducedMotion="user">
        <AuthContext.Provider value={makeProdAuth(PROD_IDS.owner)}>
          <MemoryRouter initialEntries={[`/pengajuan/${PROD_IDS.draft}/edit`]}>
            <Routes>
              <Route path="/pengajuan/:id/edit" element={<ProductionCreateSubmissionPage />} />
              <Route path="/pengajuan/:id" element={<div>PROD_DETAIL_PAGE</div>} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      </MotionConfig>,
    );

    const titleEl = await screen.findByLabelText(/Judul Pengajuan/i);
    expect((titleEl as HTMLInputElement).value).toBe(PROD_DRAFT_ROW.title);
    fireEvent.change(titleEl, { target: { value: 'Draf Revisi Router Baru' } });
    await user.click(screen.getByRole('button', { name: /Simpan Perubahan/i }));

    await waitFor(() => {
      expect(updateRpcSpy).toHaveBeenCalledWith(null, PROD_IDS.draft, {
        title: 'Draf Revisi Router Baru',
        submissionType: 'Pengadaan Perangkat',
        amount: 2_500_000,
        description: PROD_DRAFT_ROW.description,
      });
    });
    expect(submitSpy).not.toHaveBeenCalled();
    expect(await screen.findByText('PROD_DETAIL_PAGE')).toBeInTheDocument();
    u1();

    // 2. Race condition error (concurrent submit/cancel rejected by backend RPC)
    const { unmount: u2 } = render(
      <MotionConfig reducedMotion="user">
        <AuthContext.Provider value={makeProdAuth(PROD_IDS.owner)}>
          <MemoryRouter initialEntries={[`/pengajuan/${PROD_IDS.draft}/edit`]}>
            <Routes>
              <Route path="/pengajuan/:id/edit" element={<ProductionCreateSubmissionPage />} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      </MotionConfig>,
    );
    await screen.findByLabelText(/Judul Pengajuan/i);
    await user.click(screen.getByRole('button', { name: /Simpan Perubahan/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Only the owner of an active draft can edit it/i,
    );
    u2();

    // 3. Non-owner rejected
    const { unmount: u3 } = render(
      <MotionConfig reducedMotion="user">
        <AuthContext.Provider value={makeProdAuth(PROD_IDS.otherUser)}>
          <MemoryRouter initialEntries={[`/pengajuan/${PROD_IDS.draft}/edit`]}>
            <Routes>
              <Route path="/pengajuan/:id/edit" element={<ProductionCreateSubmissionPage />} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      </MotionConfig>,
    );
    expect(await screen.findByText(/Akses ditolak/i)).toBeInTheDocument();
    u3();

    // 4. Non-Draft rejected
    vi.spyOn(submissionsService, 'getSubmissionById').mockResolvedValue({
      ...PROD_DRAFT_ROW,
      status: 'In Review',
    });
    render(
      <MotionConfig reducedMotion="user">
        <AuthContext.Provider value={makeProdAuth(PROD_IDS.owner)}>
          <MemoryRouter initialEntries={[`/pengajuan/${PROD_IDS.draft}/edit`]}>
            <Routes>
              <Route path="/pengajuan/:id/edit" element={<ProductionCreateSubmissionPage />} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      </MotionConfig>,
    );
    expect(await screen.findByText(/Pengajuan tidak dapat diedit/i)).toBeInTheDocument();
  });
});
