import { describe, expect, it } from 'vitest';
import {
  DEFAULT_APPROVAL_RULES,
  generateApprovalRoute,
  resolveApprovalRule,
  validateSubmissionInput,
} from '../core/routingEngine';

describe('Approval Routing Engine — Section 17.1 Routing Tests', () => {
  it('routes Rp500.000 to [Kepala Unit]', () => {
    const { steps } = generateApprovalRoute(500_000);
    expect(steps.map((s) => s.roleLabel)).toEqual(['Kepala Unit']);
    expect(steps[0].status).toBe('Current');
  });

  it('routes Rp1.000.000 to [Kepala Unit, Manajer]', () => {
    const { steps } = generateApprovalRoute(1_000_000);
    expect(steps.map((s) => s.roleLabel)).toEqual(['Kepala Unit', 'Manajer']);
    expect(steps[0].status).toBe('Current');
    expect(steps[1].status).toBe('Waiting');
  });

  it('routes Rp3.000.000 to [Kepala Unit, Manajer]', () => {
    const { steps } = generateApprovalRoute(3_000_000);
    expect(steps.map((s) => s.roleLabel)).toEqual(['Kepala Unit', 'Manajer']);
  });

  it('routes Rp5.000.000 to [Kepala Unit, Manajer, Direktur]', () => {
    const { steps } = generateApprovalRoute(5_000_000);
    expect(steps.map((s) => s.roleLabel)).toEqual(['Kepala Unit', 'Manajer', 'Direktur']);
    expect(steps[0].status).toBe('Current');
    expect(steps[1].status).toBe('Waiting');
    expect(steps[2].status).toBe('Waiting');
  });

  it('routes Rp7.500.000 to [Kepala Unit, Manajer, Direktur]', () => {
    const { steps } = generateApprovalRoute(7_500_000);
    expect(steps.map((s) => s.roleLabel)).toEqual(['Kepala Unit', 'Manajer', 'Direktur']);
  });

  it('rejects invalid amounts (0, negative, NaN)', () => {
    expect(() => resolveApprovalRule(0)).toThrow();
    expect(() => resolveApprovalRule(-50_000)).toThrow();
    expect(() => resolveApprovalRule(Number.NaN)).toThrow();
    expect(DEFAULT_APPROVAL_RULES.every((r) => r.isDemoAssumption)).toBe(true);
  });

  it('validates boundary amounts around Rp1.000.000 and Rp5.000.000 accurately', () => {
    expect(generateApprovalRoute(999_999).steps.map((s) => s.roleLabel)).toEqual(['Kepala Unit']);
    expect(generateApprovalRoute(1_000_000).steps.map((s) => s.roleLabel)).toEqual([
      'Kepala Unit',
      'Manajer',
    ]);
    expect(generateApprovalRoute(4_999_999).steps.map((s) => s.roleLabel)).toEqual([
      'Kepala Unit',
      'Manajer',
    ]);
    expect(generateApprovalRoute(5_000_000).steps.map((s) => s.roleLabel)).toEqual([
      'Kepala Unit',
      'Manajer',
      'Direktur',
    ]);
  });

  it('rejects descriptions exceeding maximum length', () => {
    const tooLong = 'a'.repeat(1005);
    const res = validateSubmissionInput({
      title: 'Pengadaan Perangkat Uji',
      type: 'Pengadaan Perangkat',
      amount: 2_000_000,
      unitId: 'unit-ti',
      description: tooLong,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.description).toMatch(/maksimal 1000/i);
  });

  it('validates submission form inputs strictly', () => {
    const invalid = validateSubmissionInput({
      title: 'AB',
      type: 'Pengadaan Barang',
      amount: 0,
      unitId: '',
      description: 'Pendek',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.title).toBeDefined();
    expect(invalid.errors.amount).toBeDefined();
    expect(invalid.errors.unitId).toBeDefined();
    expect(invalid.errors.description).toBeDefined();

    const valid = validateSubmissionInput({
      title: 'Pengadaan Laptop Pengembang',
      type: 'Pengadaan Perangkat',
      amount: 6_500_000,
      unitId: 'unit-ti',
      description: 'Pengadaan perangkat kerja untuk pengembangan aplikasi kompetisi.',
    });
    expect(valid.valid).toBe(true);
    expect(Object.keys(valid.errors)).toHaveLength(0);
  });
});
