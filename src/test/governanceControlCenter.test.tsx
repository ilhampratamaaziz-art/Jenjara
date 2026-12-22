import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProductionShell } from '../components/auth/ProductionShell';
import { AuthContext } from '../core/auth/authContext';
import type { AuthContextValue, RoleAssignmentRecord } from '../core/auth/auth.types';
import { ProductionGovernanceControlCenterPage } from '../pages/production/ProductionGovernanceControlCenterPage';
import {
  validateMakerProposal,
  toFutureDateTimeLocalInput,
  type MakerProposalDraft,
} from '../pages/production/governancePolicyUtils';
import * as ruleGovernanceService from '../services/rule-governance.service';
import * as profilesService from '../services/profiles.service';
import { ServiceError } from '../services/serviceUtils';

const MAKER_ID = '11111111-1111-4111-8111-111111111111';
const CHECKER_ID = '22222222-2222-4222-8222-222222222222';
const UNIT_ID = '33333333-3333-4333-8333-333333333333';
const RULE_ID = '44444444-4444-4444-8444-444444444444';
const REQ_ID = '55555555-5555-4555-8555-555555555555';

const PUBLISHED_RULES = [
  {
    id: RULE_ID,
    ruleCode: 'RULE_TIER_2',
    version: 1,
    name: 'Jalur 2 Tingkat Resmi',
    description: 'Kebijakan resmi untuk belanja operasional menengah.',
    minAmount: 1000000,
    maxAmount: 5000000,
    isActive: true,
    isDemoAssumption: false,
    effectiveFrom: '2026-12-01T00:00:00.000Z',
    effectiveTo: null,
    sourceChangeRequestId: null,
    createdBy: MAKER_ID,
    createdAt: '2026-11-30T00:00:00.000Z',
    steps: [
      {
        id: '66666666-6666-4666-8666-666666666661',
        ruleId: RULE_ID,
        stepOrder: 2,
        approverLevel: 'manajer',
        roleLabel: 'Manajer',
        subtitle: 'Validasi anggaran',
        defaultApproverId: null,
        createdAt: '2026-11-30T00:00:00.000Z',
      },
      {
        id: '66666666-6666-4666-8666-666666666662',
        ruleId: RULE_ID,
        stepOrder: 1,
        approverLevel: 'kepala_unit',
        roleLabel: 'Kepala Unit',
        subtitle: 'Tinjauan unit',
        defaultApproverId: null,
        createdAt: '2026-11-30T00:00:00.000Z',
      },
    ],
  },
];

const PENDING_REQUEST = {
  id: REQ_ID,
  targetRuleCode: 'RULE_TIER_2',
  proposedVersion: 2,
  proposedPayload: {
    name: 'Jalur 2 Tingkat Resmi (Revisi)',
    description: 'Menaikkan batas atas operasional menengah.',
    min_amount: 1000000,
    max_amount: 7500000,
    steps: [
      {
        step_order: 1,
        approver_level: 'kepala_unit',
        role_label: 'Kepala Unit',
        subtitle: 'Tinjauan unit',
        default_approver_id: null,
      },
      {
        step_order: 2,
        approver_level: 'manajer',
        role_label: 'Manajer',
        subtitle: 'Validasi anggaran menengah',
        default_approver_id: null,
      },
    ],
  },
  effectiveFrom: '2027-01-15T00:00:00.000Z',
  changeReason: 'Penyesuaian batas nominal pengadaan operasional tahun 2027.',
  makerId: MAKER_ID,
  checkerId: null,
  status: 'PENDING_CHECKER',
  decisionNote: null,
  decidedAt: null,
  createdAt: '2026-12-20T09:00:00.000Z',
};

function makeAuth(userId: string, roleAssignments: RoleAssignmentRecord[]): AuthContextValue {
  return {
    status: 'authenticated',
    session: null,
    isConfigured: true,
    error: null,
    context: {
      userId,
      email: 'governance@jenjara.test',
      profile: {
        id: userId,
        fullName: userId === MAKER_ID ? 'Budi Maker' : 'Siti Checker',
        jobTitle: 'Policy Admin',
        unitId: UNIT_ID,
        avatarInitials: userId === MAKER_ID ? 'BM' : 'SC',
        avatarBg: 'from-primary to-[#5B9EE8]',
        isActive: true,
      },
      unit: {
        id: UNIT_ID,
        code: 'TKL',
        name: 'Tata Kelola',
        isActive: true,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
      roleAssignments,
    },
    signIn: vi.fn(),
    signOut: vi.fn(),
    refreshContext: vi.fn(),
    clearError: vi.fn(),
  };
}

function makeRole(
  role: RoleAssignmentRecord['role'],
  policyCapability: RoleAssignmentRecord['policyCapability'] = null,
  overrides: Partial<RoleAssignmentRecord> = {},
): RoleAssignmentRecord {
  return {
    id: `ra-${role}-${policyCapability ?? 'none'}`,
    userId: MAKER_ID,
    role,
    policyCapability,
    unitId: null,
    isActive: true,
    assignedBy: null,
    createdAt: '2026-12-01T00:00:00Z',
    revokedAt: null,
    ...overrides,
  };
}

function renderCenter(auth: AuthContextValue, withShell = false) {
  const page = <ProductionGovernanceControlCenterPage />;
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={['/tata-kelola/aturan']}>
        <Routes>
          <Route
            path="/tata-kelola/aturan"
            element={withShell ? <ProductionShell>{page}</ProductionShell> : page}
          />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('Governance Control Center (Production Maker-Checker)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(ruleGovernanceService, 'listPublishedApprovalRulesWithSteps').mockResolvedValue(
      PUBLISHED_RULES,
    );
    vi.spyOn(ruleGovernanceService, 'listRuleChangeRequests').mockResolvedValue([]);
    vi.spyOn(profilesService, 'getDirectoryProfiles').mockResolvedValue([
      {
        id: MAKER_ID,
        fullName: 'Budi Maker',
        jobTitle: 'Policy Maker',
        unitId: UNIT_ID,
        avatarInitials: 'BM',
        avatarBg: '',
        isActive: true,
      },
      {
        id: CHECKER_ID,
        fullName: 'Siti Checker',
        jobTitle: 'Policy Checker',
        unitId: UNIT_ID,
        avatarInitials: 'SC',
        avatarBg: '',
        isActive: true,
      },
    ]);
  });

  it('denies access for applicants and hides governance navigation entry', async () => {
    const applicantAuth = makeAuth(MAKER_ID, [makeRole('applicant', null, { unitId: UNIT_ID })]);
    renderCenter(applicantAuth, true);

    expect(await screen.findByRole('heading', { name: /Akses Ditolak/i })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: /Navigasi utama/i });
    expect(within(nav).queryByRole('link', { name: /Governance Control Center/i })).not.toBeInTheDocument();
    expect(ruleGovernanceService.listPublishedApprovalRulesWithSteps).not.toHaveBeenCalled();
  });

  it('renders published official rules with ordered steps and shows governance nav for policy admin', async () => {
    const makerAuth = makeAuth(MAKER_ID, [makeRole('business_policy_admin', 'MAKER')]);
    renderCenter(makerAuth, true);

    expect(await screen.findByText('Jalur 2 Tingkat Resmi')).toBeInTheDocument();
    expect(screen.getByText('RULE_TIER_2')).toBeInTheDocument();
    expect(screen.getByText('v1')).toBeInTheDocument();
    expect(screen.getByText(/Resmi • Aktif/i)).toBeInTheDocument();

    const stepLabels = screen.getAllByText(/Kepala Unit|Manajer/).map((el) => el.textContent);
    expect(stepLabels.findIndex((t) => t?.includes('Kepala Unit'))).toBeLessThan(
      stepLabels.findIndex((t) => t?.includes('Manajer')),
    );

    const nav = screen.getByRole('navigation', { name: /Navigasi utama/i });
    expect(within(nav).getByRole('link', { name: /Governance Control Center/i })).toBeInTheDocument();
  });

  it('renders empty state when server has no published rules', async () => {
    vi.spyOn(ruleGovernanceService, 'listPublishedApprovalRulesWithSteps').mockResolvedValue([]);
    const auditorAuth = makeAuth(CHECKER_ID, [makeRole('compliance_auditor', null)]);
    renderCenter(auditorAuth);

    expect(
      await screen.findByText(/Belum ada kebijakan persetujuan resmi/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Workspace Maker/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Workspace Checker/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Auditor \(Read-Only\)/i)).toBeInTheDocument();
  });

  it('shows Maker-only tab and validates required justification before RPC submission', async () => {
    const createSpy = vi
      .spyOn(ruleGovernanceService, 'createRuleChangeRequest')
      .mockResolvedValue(REQ_ID);
    const user = userEvent.setup();
    const makerAuth = makeAuth(MAKER_ID, [makeRole('business_policy_admin', 'MAKER')]);
    renderCenter(makerAuth);

    expect(await screen.findByRole('tab', { name: /Workspace Maker/i })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Workspace Checker/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Workspace Maker/i }));
    await user.click(screen.getByRole('button', { name: /Tinjau Perubahan/i }));
    expect(
      await screen.findByText(/Justifikasi perubahan wajib 10–1000 karakter/i),
    ).toBeInTheDocument();
    expect(createSpy).not.toHaveBeenCalled();

    // Fill valid justification and update max amount
    const maxInput = screen.getByLabelText(/Batas Atas Nominal/i);
    fireEvent.change(maxInput, { target: { value: '7500000' } });
    fireEvent.change(screen.getByLabelText(/Justifikasi Perubahan/i), {
      target: { value: 'Penyesuaian batas pengadaan operasional resmi tahun depan.' },
    });

    await user.click(screen.getByRole('button', { name: /Tinjau Perubahan/i }));
    expect(
      await screen.findByRole('heading', { name: /Pratinjau & Konfirmasi Usulan/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Kirim ke Checker/i }));
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
    expect(createSpy.mock.calls[0][1]).toMatchObject({
      targetRuleCode: 'RULE_TIER_2',
      proposedVersion: 2,
      changeReason: 'Penyesuaian batas pengadaan operasional resmi tahun depan.',
      payload: {
        name: 'Jalur 2 Tingkat Resmi',
        min_amount: 1000000,
        max_amount: 7500000,
        steps: [
          expect.objectContaining({ step_order: 1, approver_level: 'kepala_unit' }),
          expect.objectContaining({ step_order: 2, approver_level: 'manajer' }),
        ],
      },
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/berhasil dikirim/i);
  });

  it('prevents Maker from approving their own request even if holding CHECKER capability', async () => {
    vi.spyOn(ruleGovernanceService, 'listRuleChangeRequests').mockResolvedValue([PENDING_REQUEST]);
    const user = userEvent.setup();
    const dualAuth = makeAuth(MAKER_ID, [
      makeRole('business_policy_admin', 'MAKER'),
      makeRole('business_policy_admin', 'CHECKER'),
    ]);
    renderCenter(dualAuth);

    await user.click(await screen.findByRole('tab', { name: /Workspace Checker/i }));
    expect(
      await screen.findByText(/Maker tidak dapat menyetujui usulannya sendiri/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Setujui$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Tolak$/i })).not.toBeInTheDocument();
  });

  it('shows Checker diff, enforces decision note validation, and handles RPC success and error', async () => {
    vi.spyOn(ruleGovernanceService, 'listRuleChangeRequests').mockResolvedValue([PENDING_REQUEST]);
    const decideSpy = vi
      .spyOn(ruleGovernanceService, 'decideRuleChangeRequest')
      .mockRejectedValueOnce(
        new ServiceError('FORBIDDEN', 'Maker cannot approve own rule change', '42501'),
      )
      .mockResolvedValueOnce({ status: 'APPROVED' });

    const user = userEvent.setup();
    const checkerAuth = makeAuth(CHECKER_ID, [
      makeRole('business_policy_admin', 'CHECKER', { userId: CHECKER_ID }),
    ]);
    renderCenter(checkerAuth);

    expect(await screen.findByRole('tab', { name: /Workspace Checker/i })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Workspace Maker/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Workspace Checker/i }));
    expect(await screen.findByText('Budi Maker')).toBeInTheDocument();
    expect(screen.getByText(/Jalur 2 Tingkat Resmi \(Revisi\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Setujui$/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /Konfirmasi Setujui/i }));
    expect(
      await within(dialog).findByText(/Catatan keputusan Checker wajib minimal 5 karakter/i),
    ).toBeInTheDocument();
    expect(decideSpy).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText(/Catatan Keputusan Checker/i), {
      target: { value: 'Disetujui sesuai kebijakan tata kelola.' },
    });

    // First attempt surfaces 42501 server error clearly
    await user.click(within(dialog).getByRole('button', { name: /Konfirmasi Setujui/i }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/Akses ditolak oleh server/i);

    // Retry succeeds and shows status banner
    await user.click(within(dialog).getByRole('button', { name: /Konfirmasi Setujui/i }));
    await waitFor(() => {
      expect(decideSpy).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/berhasil disetujui/i);
  });

  it('validates history scroll region accessibility and Change History rendering', async () => {
    vi.spyOn(ruleGovernanceService, 'listRuleChangeRequests').mockResolvedValue([
      {
        ...PENDING_REQUEST,
        status: 'APPROVED',
        checkerId: CHECKER_ID,
        decidedAt: '2026-12-21T10:00:00.000Z',
        decisionNote: 'Sesuai regulasi.',
      },
    ]);
    const user = userEvent.setup();
    const auditorAuth = makeAuth(CHECKER_ID, [makeRole('compliance_auditor', null)]);
    renderCenter(auditorAuth);

    await user.click(await screen.findByRole('tab', { name: /Riwayat Perubahan/i }));
    const region = await screen.findByRole('region', {
      name: /Tabel riwayat perubahan kebijakan persetujuan/i,
    });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(within(region).getByText('Budi Maker')).toBeInTheDocument();
    expect(within(region).getByText('Siti Checker')).toBeInTheDocument();
    expect(within(region).getByText('Sesuai regulasi.')).toBeInTheDocument();
  });

  it('rejects past effective date and invalid nominal range in validateMakerProposal', () => {
    const draft: MakerProposalDraft = {
      targetRuleCode: 'RULE_TIER_2',
      proposedVersion: 2,
      name: 'Aturan Uji',
      description: 'Deskripsi uji validasi payload.',
      minAmountInput: '5000000',
      maxAmountInput: '1000000',
      noMaxAmount: false,
      effectiveFromLocal: '2020-01-01T00:00',
      changeReason: 'Alasan cukup panjang untuk validasi.',
      steps: [
        {
          approverLevel: 'kepala_unit',
          roleLabel: 'Kepala Unit',
          subtitle: 'Tahap awal',
          defaultApproverId: '',
        },
      ],
    };
    const res = validateMakerProposal(draft);
    expect(res.valid).toBe(false);
    expect(res.errors.maxAmount).toMatch(/lebih besar/i);
    expect(res.errors.effectiveFrom).toMatch(/masa mendatang/i);

    const validRes = validateMakerProposal({
      ...draft,
      maxAmountInput: '9000000',
      effectiveFromLocal: toFutureDateTimeLocalInput(48),
    });
    expect(validRes.valid).toBe(true);
    expect(validRes.payload?.steps[0].step_order).toBe(1);
  });
});
