import { describe, expect, it } from 'vitest';
import {
  canAccessRoute,
  canCancelSubmissionByUser,
  canCreateSubmission,
  createSupabaseAuthPlaceholder,
  hasPermission,
  isProductionRole,
  PRODUCTION_ROLES,
  resolveEffectiveRole,
  validateLoginCredentials,
} from '../core/accessControl';
import {
  canUseDemoRoleSwitcher,
  isDemoMode,
  PRODUCTION_AUTH_IMPLEMENTED,
  resolveAuthRuntimeConfig,
} from '../core/authConfig';
import { createSubmissionRecord } from '../core/routingEngine';
import { DEMO_PERSONAS, UNITS } from '../core/seedData';

const applicant = DEMO_PERSONAS.find((p) => p.role === 'applicant')!;
const applicant2 = { ...applicant, id: 'usr-app-02', name: 'Salsabila Putri' };
const kepalaUnit = DEMO_PERSONAS.find((p) => p.approverLevel === 'kepala_unit')!;
const manajer = DEMO_PERSONAS.find((p) => p.approverLevel === 'manajer')!;
const direktur = DEMO_PERSONAS.find((p) => p.approverLevel === 'direktur')!;
const jury = DEMO_PERSONAS.find((p) => p.role === 'jury')!;

describe('Enterprise Access Control & Auth Preparation', () => {
  it('separates Demo Mode and Production Mode strictly based on runtime environment config', () => {
    const defaultConfig = resolveAuthRuntimeConfig({});
    expect(defaultConfig.mode).toBe('demo');
    expect(defaultConfig.demoRoleSwitcherEnabled).toBe(true);
    expect(defaultConfig.supabaseConfigured).toBe(false);

    // Production mode requires explicit VITE_AUTH_MODE=production AND Supabase URL + Anon Key
    const partialProd = resolveAuthRuntimeConfig({
      VITE_AUTH_MODE: 'production',
      VITE_SUPABASE_URL: '',
      VITE_SUPABASE_ANON_KEY: '',
    });
    expect(partialProd.mode).toBe('demo');
    expect(partialProd.demoRoleSwitcherEnabled).toBe(true);

    const fullProd = resolveAuthRuntimeConfig({
      VITE_AUTH_MODE: 'production',
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'public-anon-key-placeholder',
    });
    expect(fullProd.mode).toBe('production');
    expect(fullProd.demoRoleSwitcherEnabled).toBe(false);
    expect(fullProd.supabaseConfigured).toBe(true);

    // During Tahap 1, Demo Mode remains active until login/session/RLS are implemented
    expect(PRODUCTION_AUTH_IMPLEMENTED).toBe(false);
    expect(isDemoMode()).toBe(true);
    expect(canUseDemoRoleSwitcher()).toBe(true);
  });

  it('distinguishes the 4 Production Roles from Demo-Only Jury read-only role', () => {
    expect(PRODUCTION_ROLES).toEqual(['applicant', 'kepala_unit', 'manajer', 'direktur']);
    expect(isProductionRole(resolveEffectiveRole(applicant))).toBe(true);
    expect(isProductionRole(resolveEffectiveRole(kepalaUnit))).toBe(true);
    expect(isProductionRole(resolveEffectiveRole(manajer))).toBe(true);
    expect(isProductionRole(resolveEffectiveRole(direktur))).toBe(true);
    expect(isProductionRole(resolveEffectiveRole(jury))).toBe(false);
  });

  it('enforces explicit RBAC permissions and read-only Jury restrictions', () => {
    expect(canCreateSubmission(applicant)).toBe(true);
    expect(canCreateSubmission(jury)).toBe(false);

    expect(hasPermission(kepalaUnit, 'approval:step_1')).toBe(true);
    expect(hasPermission(kepalaUnit, 'approval:step_2')).toBe(false);
    expect(hasPermission(manajer, 'approval:step_2')).toBe(true);
    expect(hasPermission(direktur, 'approval:step_3')).toBe(true);

    expect(hasPermission(applicant, 'account:manage')).toBe(false);
    expect(hasPermission(direktur, 'account:manage')).toBe(false);
    expect(canAccessRoute(jury, '/pengajuan-saya/baru')).toBe(false);
    expect(canAccessRoute(applicant, '/pengajuan-saya/baru')).toBe(true);
  });

  it('enforces ownership when cancelling submissions (prevents unauthorized cancellation)', () => {
    const { submission } = createSubmissionRecord({
      input: {
        title: 'Pengadaan Perlengkapan Kantor',
        type: 'Operasional & ATK',
        amount: 500_000,
        unitId: UNITS[0].id,
        description: 'Pembelian perlengkapan operasional rutin unit.',
      },
      applicant,
      units: UNITS,
      existingSubmissions: [],
    });

    expect(canCancelSubmissionByUser(applicant, submission)).toBe(true);
    expect(canCancelSubmissionByUser(applicant2, submission)).toBe(false);
    expect(canCancelSubmissionByUser(jury, submission)).toBe(false);
  });

  it('validates login credentials and keeps Supabase auth placeholder disabled until configured', async () => {
    const invalid = validateLoginCredentials({ email: 'not-an-email', password: '123' });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.email).toBeDefined();
    expect(invalid.errors.password).toBeDefined();

    const valid = validateLoginCredentials({
      email: 'ilham.pratama@jenjara.id',
      password: 'PasswordKuat123',
    });
    expect(valid.valid).toBe(true);

    const adapter = createSupabaseAuthPlaceholder();
    expect(await adapter.getSession()).toBeNull();
    await expect(
      adapter.signInWithPassword({ email: 'ilham.pratama@jenjara.id', password: 'PasswordKuat123' }),
    ).rejects.toThrow(/Supabase Auth belum dikonfigurasi/i);
  });
});
