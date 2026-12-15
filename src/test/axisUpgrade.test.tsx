import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuditTrailPage } from '../pages/AuditTrailPage';
import { DelegationsPage } from '../pages/DelegationsPage';
import { GovernancePage } from '../pages/GovernancePage';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

describe('AXIS 2026 Competitive Feature Upgrade (Delegation, Maker-Checker, Audit Trail)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useWorkspaceStore.getState().resetDemoData();
  });

  it('enforces Maker-Checker: maker cannot approve their own rule change request, Checker can', () => {
    const store = useWorkspaceStore.getState();
    store.setActivePersona('usr-mgr-01'); // Manajer proposes rule change

    const req = useWorkspaceStore.getState().createDemoRuleChangeRequest({
      ruleId: 'rule-tier-3',
      proposedMinAmount: 5_000_000,
      proposedMaxAmount: 15_000_000,
      summary: 'Sesuaikan batas atas jalur direksi.',
      reason: 'Kebutuhan efisiensi pengadaan perangkat tahunan.',
    });

    // Same persona (Maker) MUST be rejected
    expect(() =>
      useWorkspaceStore.getState().decideDemoRuleChangeRequest(req.id, 'APPROVED', 'Setuju sendiri'),
    ).toThrow(/Maker-Checker/i);

    // Switch to independent Checker (Direktur)
    useWorkspaceStore.getState().setActivePersona('usr-dir-01');
    const approved = useWorkspaceStore
      .getState()
      .decideDemoRuleChangeRequest(req.id, 'APPROVED', 'Disetujui sesuai kebijakan.');

    expect(approved.status).toBe('APPROVED');
    expect(approved.checkerId).toBe('usr-dir-01');

    // Audit Trail must capture both RULE_PROPOSED and RULE_APPROVED
    const actions = useWorkspaceStore.getState().auditLogs.map((l) => l.action);
    expect(actions).toContain('RULE_PROPOSED');
    expect(actions).toContain('RULE_APPROVED');
  });

  it('enforces delegation authority, 90-day limit, and records audit logs on create/revoke', () => {
    // Applicant cannot create delegation
    expect(() =>
      useWorkspaceStore.getState().createDemoDelegation({
        delegateId: 'usr-mgr-01',
        approverLevel: 'kepala_unit',
        unitId: 'unit-ti',
        validFrom: '2026-12-20T00:00:00.000Z',
        validUntil: '2026-12-25T23:59:59.000Z',
        reason: 'Uji coba non-approver',
      }),
    ).toThrow(/Approver/i);

    useWorkspaceStore.getState().setActivePersona('usr-dir-01');

    // >90 days must fail
    expect(() =>
      useWorkspaceStore.getState().createDemoDelegation({
        delegateId: 'usr-mgr-01',
        approverLevel: 'direktur',
        unitId: 'unit-ops',
        validFrom: '2027-01-01T00:00:00.000Z',
        validUntil: '2027-05-01T23:59:59.000Z',
        reason: 'Terlalu lama lebih dari 90 hari',
      }),
    ).toThrow(/90 hari/i);

    // Valid delegation succeeds and logs DELEGATION_CREATED
    const dlg = useWorkspaceStore.getState().createDemoDelegation({
      delegateId: 'usr-mgr-01',
      approverLevel: 'direktur',
      unitId: 'unit-ops',
      validFrom: '2027-01-01T00:00:00.000Z',
      validUntil: '2027-01-15T23:59:59.000Z',
      reason: 'Perjalanan dinas luar kota.',
    });
    expect(dlg.status).toBe('ACTIVE');

    // Role switch preserves data consistency
    useWorkspaceStore.getState().setActivePersona('usr-app-01');
    expect(useWorkspaceStore.getState().delegations.some((d) => d.id === dlg.id)).toBe(true);

    // Switch back to delegator and revoke
    useWorkspaceStore.getState().setActivePersona('usr-dir-01');
    const revoked = useWorkspaceStore
      .getState()
      .revokeDemoDelegation(dlg.id, 'Tugas selesai lebih awal.');
    expect(revoked.status).toBe('REVOKED');

    const actions = useWorkspaceStore.getState().auditLogs.map((l) => l.action);
    expect(actions).toContain('DELEGATION_CREATED');
    expect(actions).toContain('DELEGATION_REVOKED');
  });

  it('renders DelegationsPage, GovernancePage, and AuditTrailPage cleanly', () => {
    render(
      <MemoryRouter>
        <DelegationsPage />
        <GovernancePage />
        <AuditTrailPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /Delegasi Kewenangan/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Tata Kelola Aturan/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Audit Trail/i })).toBeInTheDocument();
  });
});
