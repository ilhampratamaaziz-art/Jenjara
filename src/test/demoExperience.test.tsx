import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '../core/auth/authContext';
import type { AuthContextValue } from '../core/auth/auth.types';
import {
  InitialLoadProvider,
  OPENING_SEEN_STORAGE_KEY,
  PageTransition,
} from '../motion/MotionPrimitives';
import { LoginPage } from '../pages/LoginPage';
import { ProductionShell } from '../components/auth/ProductionShell';
import { DEFAULT_PERSONA_ID } from '../core/seedData';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

const BASE_AUTH: AuthContextValue = {
  status: 'unauthenticated',
  session: null,
  context: null,
  error: null,
  isConfigured: true,
  signIn: vi.fn(),
  signOut: vi.fn(),
  refreshContext: vi.fn(),
  clearError: vi.fn(),
};

describe('Final Demo Experience & One-Time Opening Animation', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useRealTimers();
  });

  it('plays opening animation once on first browser visit and persists seen flag in localStorage', () => {
    vi.useFakeTimers();

    const { unmount } = render(
      <MemoryRouter initialEntries={['/']}>
        <InitialLoadProvider>
          <PageTransition>
            <div>Dashboard First</div>
          </PageTransition>
        </InitialLoadProvider>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('page-transition')).toHaveAttribute(
      'data-entrance-mode',
      'initial-load',
    );
    expect(window.localStorage.getItem(OPENING_SEEN_STORAGE_KEY)).toBeNull();

    act(() => {
      vi.advanceTimersByTime(1400);
    });
    expect(window.localStorage.getItem(OPENING_SEEN_STORAGE_KEY)).toBe('1');
    unmount();

    // Repeat visit must skip opening animation
    render(
      <MemoryRouter initialEntries={['/']}>
        <InitialLoadProvider>
          <PageTransition>
            <div>Dashboard Repeat</div>
          </PageTransition>
        </InitialLoadProvider>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('page-transition')).toHaveAttribute(
      'data-entrance-mode',
      'route-transition',
    );
    vi.useRealTimers();
  });

  it('renders prominent Coba Demo button on LoginPage and launches demo without credentials', () => {
    const onTryDemo = vi.fn();

    render(
      <AuthContext.Provider value={BASE_AUTH}>
        <LoginPage onTryDemo={onTryDemo} />
      </AuthContext.Provider>,
    );

    const demoBtn = screen.getByRole('button', { name: /Coba Demo/i });
    expect(demoBtn).toBeInTheDocument();
    expect(screen.getByLabelText('Email Organisasi')).toBeInTheDocument();
    expect(screen.getByLabelText('Kata Sandi')).toBeInTheDocument();

    fireEvent.click(demoBtn);
    expect(onTryDemo).toHaveBeenCalledTimes(1);
    expect(BASE_AUTH.signIn).not.toHaveBeenCalled();
  });

  it('formats server role enum cleanly in ProductionShell (no raw underscores)', () => {
    const authValue: AuthContextValue = {
      ...BASE_AUTH,
      status: 'authenticated',
      context: {
        userId: '11111111-1111-4111-8111-111111111111',
        email: 'stage-maker@jenjara.test',
        profile: {
          id: '11111111-1111-4111-8111-111111111111',
          fullName: 'Stage Policy Maker',
          jobTitle: 'Policy Maker',
          unitId: '22222222-2222-4222-8222-222222222222',
          avatarInitials: 'SPM',
          avatarBg: 'from-primary to-[#5B9EE8]',
          isActive: true,
        },
        unit: {
          id: '22222222-2222-4222-8222-222222222222',
          code: 'UJI',
          name: 'Unit Uji Stage 4',
          isActive: true,
          createdAt: '2026-12-14T00:00:00Z',
          updatedAt: '2026-12-14T00:00:00Z',
        },
        roleAssignments: [
          {
            id: '33333333-3333-4333-8333-333333333333',
            userId: '11111111-1111-4111-8111-111111111111',
            role: 'business_policy_admin',
            policyCapability: 'MAKER',
            unitId: '22222222-2222-4222-8222-222222222222',
            isActive: true,
            assignedBy: null,
            createdAt: '2026-12-14T00:00:00Z',
            revokedAt: null,
          },
        ],
      },
    };

    render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter initialEntries={['/']}>
          <ProductionShell>
            <div>content</div>
          </ProductionShell>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    expect(screen.getByText('Business Policy Admin')).toBeInTheDocument();
    expect(screen.queryByText(/business_policy_admin/i)).not.toBeInTheDocument();
  });

  it('always resets demo entry persona to default Pemohon without wiping simulated data or opening flag', () => {
    window.localStorage.setItem(OPENING_SEEN_STORAGE_KEY, '1');
    const store = useWorkspaceStore.getState();
    const initialSubmissionsCount = store.submissions.length;

    // Simulate a previous demo session left on Jury persona
    store.setActivePersona('usr-jury-01');
    expect(useWorkspaceStore.getState().activePersonaId).toBe('usr-jury-01');

    // Entering via Coba Demo must reset active persona to Pemohon
    useWorkspaceStore.getState().resetDemoEntryPersona();

    const updated = useWorkspaceStore.getState();
    expect(updated.activePersonaId).toBe(DEFAULT_PERSONA_ID);
    expect(updated.getActiveUser().role).toBe('applicant');
    expect(updated.submissions).toHaveLength(initialSubmissionsCount);
    expect(window.localStorage.getItem(OPENING_SEEN_STORAGE_KEY)).toBe('1');
  });
});
