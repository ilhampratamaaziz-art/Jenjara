import { act, render, screen, waitFor } from '@testing-library/react';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../core/auth/AuthProvider';
import { useAuth } from '../core/auth/useAuth';
import {
  loadAuthenticatedContext,
  PROFILE_SELF_COLUMNS,
  type TypedSupabaseClient,
} from '../core/auth/auth.service';
import { canUseDemoRoleSwitcher, isDemoMode, PRODUCTION_AUTH_IMPLEMENTED } from '../core/authConfig';

const MOCK_USER_ID = '11111111-1111-4111-8111-111111111111';
const MOCK_UNIT_ID = '22222222-2222-4222-8222-222222222222';
const MOCK_ROLE_ID = '33333333-3333-4333-8333-333333333333';

function makeMockSession(email = 'pegawai@jenjara.id'): Session {
  return {
    access_token: 'mock-access-token',
    refresh_token: 'mock-refresh-token',
    expires_in: 3600,
    token_type: 'bearer',
    user: {
      id: MOCK_USER_ID,
      email,
      app_metadata: {},
      user_metadata: {},
      aud: 'authenticated',
      created_at: '2026-12-14T00:00:00Z',
    },
  };
}

function createMockAuthClient(options?: {
  initialSession?: Session | null;
  signInError?: { message: string } | null;
  signOutError?: { message: string } | null;
}) {
  let listener: ((event: AuthChangeEvent, session: Session | null) => void) | null = null;
  const selectSpy = vi.fn();

  const makeTableBuilder = (table: string) => {
    const chain = {
      select: (cols: string) => {
        selectSpy(table, cols);
        return chain;
      },
      eq: () => chain,
      maybeSingle: vi.fn().mockImplementation(async () => {
        if (table === 'profiles') {
          return {
            data: {
              id: MOCK_USER_ID,
              full_name: 'Budi Santoso',
              job_title: 'Analis',
              unit_id: MOCK_UNIT_ID,
              avatar_initials: 'BS',
              avatar_bg: 'from-primary to-[#5B9EE8]',
              is_active: true,
            },
            error: null,
          };
        }
        if (table === 'units') {
          return {
            data: {
              id: MOCK_UNIT_ID,
              code: 'TI',
              name: 'Teknologi Informasi',
              is_active: true,
              created_at: '2026-12-14T00:00:00Z',
              updated_at: '2026-12-14T00:00:00Z',
            },
            error: null,
          };
        }
        return { data: null, error: null };
      }),
      then: (resolve: (val: unknown) => void) => {
        if (table === 'role_assignments') {
          return resolve({
            data: [
              {
                id: MOCK_ROLE_ID,
                user_id: MOCK_USER_ID,
                role: 'applicant',
                policy_capability: null,
                unit_id: MOCK_UNIT_ID,
                is_active: true,
                assigned_by: null,
                created_at: '2026-12-14T00:00:00Z',
                revoked_at: null,
              },
            ],
            error: null,
          });
        }
        return resolve({ data: [], error: null });
      },
    };
    return chain;
  };

  const client = {
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: { session: options?.initialSession ?? null },
        error: null,
      }),
      signInWithPassword: vi.fn().mockResolvedValue({
        data: { session: options?.signInError ? null : makeMockSession() },
        error: options?.signInError ?? null,
      }),
      signOut: vi.fn().mockResolvedValue({
        error: options?.signOutError ?? null,
      }),
      onAuthStateChange: vi.fn().mockImplementation((cb) => {
        listener = cb;
        return {
          data: {
            subscription: {
              unsubscribe: vi.fn(),
            },
          },
        };
      }),
    },
    from: vi.fn().mockImplementation((table: string) => makeTableBuilder(table)),
  } as unknown as TypedSupabaseClient;

  return {
    client,
    selectSpy,
    emitAuthEvent: (event: AuthChangeEvent, session: Session | null) => {
      listener?.(event, session);
    },
  };
}

function AuthConsumer() {
  const { status, context, error, isConfigured, signIn, signOut } = useAuth();
  return (
    <div>
      <div data-testid="status">{status}</div>
      <div data-testid="configured">{String(isConfigured)}</div>
      <div data-testid="email">{context?.email ?? ''}</div>
      <div data-testid="name">{context?.profile?.fullName ?? ''}</div>
      <div data-testid="unit">{context?.unit?.code ?? ''}</div>
      <div data-testid="roles">{context?.roleAssignments.map((r) => r.role).join(',') ?? ''}</div>
      <div data-testid="error">{error?.message ?? ''}</div>
      <button
        type="button"
        onClick={() => void signIn('pegawai@jenjara.id', 'password123').catch(() => undefined)}
      >
        signin
      </button>
      <button type="button" onClick={() => void signOut().catch(() => undefined)}>
        signout
      </button>
    </div>
  );
}

describe('Auth Foundation (Tahap C)', () => {
  it('keeps Demo Mode default and PRODUCTION_AUTH_IMPLEMENTED strictly false', () => {
    expect(PRODUCTION_AUTH_IMPLEMENTED).toBe(false);
    expect(isDemoMode()).toBe(true);
    expect(canUseDemoRoleSwitcher()).toBe(true);
  });

  it('loads profile without selecting profiles.email and uses session.user.email instead', async () => {
    const { client, selectSpy } = createMockAuthClient();
    const session = makeMockSession('session-user@jenjara.id');

    const ctx = await loadAuthenticatedContext(client, session);

    expect(ctx.email).toBe('session-user@jenjara.id');
    expect(ctx.profile?.fullName).toBe('Budi Santoso');
    expect(ctx.unit?.name).toBe('Teknologi Informasi');
    expect(ctx.roleAssignments).toHaveLength(1);
    expect(ctx.roleAssignments[0].role).toBe('applicant');

    const profileCall = selectSpy.mock.calls.find(([table]) => table === 'profiles');
    expect(profileCall?.[1]).toBe(PROFILE_SELF_COLUMNS);
    expect(profileCall?.[1]).toBe('id, full_name, job_title, unit_id, avatar_initials, avatar_bg, is_active');
    expect(profileCall?.[1]).not.toContain('email');
    expect(profileCall?.[1]).not.toContain('created_at');
    expect(profileCall?.[1]).not.toContain('updated_at');
    expect(profileCall?.[1]).not.toContain('*');
  });

  it('deduplicates concurrent/repeated auth events for the same session token', async () => {
    const session = makeMockSession('dedupe@jenjara.id');
    const { client, selectSpy, emitAuthEvent } = createMockAuthClient({
      initialSession: session,
    });

    render(
      <AuthProvider clientOverride={client}>
        <AuthConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
    });

    const beforeCount = selectSpy.mock.calls.filter(([table]) => table === 'profiles').length;
    expect(beforeCount).toBe(1);

    act(() => {
      emitAuthEvent('INITIAL_SESSION', session);
      emitAuthEvent('SIGNED_IN', session);
    });

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
    });

    const afterCount = selectSpy.mock.calls.filter(([table]) => table === 'profiles').length;
    expect(afterCount).toBe(1);
  });

  it('stays unauthenticated and unconfigured when Supabase client is null (Demo Mode isolation)', async () => {
    render(
      <AuthProvider clientOverride={null}>
        <AuthConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated');
    });
    expect(screen.getByTestId('configured')).toHaveTextContent('false');
  });

  it('initializes existing session, reacts to SIGNED_OUT event, and supports sign-out', async () => {
    const { client, emitAuthEvent } = createMockAuthClient({
      initialSession: makeMockSession('active@jenjara.id'),
    });

    render(
      <AuthProvider clientOverride={client}>
        <AuthConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
    });
    expect(screen.getByTestId('email')).toHaveTextContent('active@jenjara.id');
    expect(screen.getByTestId('unit')).toHaveTextContent('TI');
    expect(screen.getByTestId('roles')).toHaveTextContent('applicant');

    act(() => {
      emitAuthEvent('SIGNED_OUT', null);
    });

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated');
    });
    expect(screen.getByTestId('email')).toHaveTextContent('');
  });

  it('maps invalid credentials to safe Indonesian error without leaking internal details', async () => {
    const { client } = createMockAuthClient({
      initialSession: null,
      signInError: { message: 'Invalid login credentials (SQL detail hidden)' },
    });

    render(
      <AuthProvider clientOverride={client}>
        <AuthConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated');
    });

    await act(async () => {
      screen.getByText('signin').click();
    });

    await waitFor(() => {
      expect(screen.getByTestId('error')).toHaveTextContent('Email atau kata sandi tidak valid.');
    });
    expect(screen.getByTestId('error').textContent).not.toContain('SQL');
  });
});
