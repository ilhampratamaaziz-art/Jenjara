import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  checkSupabaseConnectivity,
  createCentralizedSupabaseClient,
  getSupabaseConfigStatus,
} from '../core/supabase';

describe('Centralized Supabase Client & Connectivity Check (Tahap 1)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates missing and malformed environment variables cleanly without leaking secrets', () => {
    const emptyStatus = getSupabaseConfigStatus({});
    expect(emptyStatus.configured).toBe(false);
    expect(emptyStatus.hasUrl).toBe(false);
    expect(emptyStatus.hasKey).toBe(false);
    expect(emptyStatus.missingVars).toHaveLength(2);

    const badUrlStatus = getSupabaseConfigStatus({
      VITE_SUPABASE_URL: 'not-a-valid-url',
      VITE_SUPABASE_ANON_KEY: 'dummy-public-key',
    });
    expect(badUrlStatus.configured).toBe(false);
    expect(badUrlStatus.validationError).toMatch(/Format VITE_SUPABASE_URL tidak valid/i);

    const validAnon = getSupabaseConfigStatus({
      VITE_SUPABASE_URL: 'https://demo-project.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'dummy-public-key',
    });
    expect(validAnon.configured).toBe(true);
    expect(validAnon.urlOrigin).toBe('https://demo-project.supabase.co');
    expect(JSON.stringify(validAnon)).not.toContain('dummy-public-key');

    const validPublishable = getSupabaseConfigStatus({
      VITE_SUPABASE_URL: 'https://demo-project.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_demo',
    });
    expect(validPublishable.configured).toBe(true);
    expect(JSON.stringify(validPublishable)).not.toContain('sb_publishable_demo');
  });

  it('creates singleton client only when valid configuration is supplied', () => {
    expect(createCentralizedSupabaseClient({})).toBeNull();
    const client = createCentralizedSupabaseClient({
      VITE_SUPABASE_URL: 'https://demo-project.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'dummy-public-key',
    });
    expect(client).not.toBeNull();
  });

  it('handles unconfigured, HTTP 200 reachable, HTTP 401 rejected, and network failure connectivity checks accurately', async () => {
    const unconfigured = await checkSupabaseConnectivity({});
    expect(unconfigured.ok).toBe(false);
    expect(unconfigured.configured).toBe(false);
    expect(unconfigured.authActive).toBe(false);

    const mockClient = {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
      },
    } as unknown as SupabaseClient;

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ external: {} }), { status: 200 }),
    );
    const okResult = await checkSupabaseConnectivity(
      {
        VITE_SUPABASE_URL: 'https://demo-project.supabase.co',
        VITE_SUPABASE_ANON_KEY: 'dummy-public-key',
      },
      mockClient,
    );
    expect(okResult.ok).toBe(true);
    expect(okResult.reachable).toBe(true);
    expect(okResult.keyAccepted).toBe(true);
    expect(okResult.statusCode).toBe(200);
    expect(okResult.authActive).toBe(false);
    expect(okResult.hasActiveSession).toBe(false);

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('Unauthorized', { status: 401 }),
    );
    const rejectedResult = await checkSupabaseConnectivity(
      {
        VITE_SUPABASE_URL: 'https://demo-project.supabase.co',
        VITE_SUPABASE_ANON_KEY: 'invalid-key',
      },
      mockClient,
    );
    expect(rejectedResult.ok).toBe(false);
    expect(rejectedResult.reachable).toBe(true);
    expect(rejectedResult.keyAccepted).toBe(false);
    expect(rejectedResult.statusCode).toBe(401);
    expect(rejectedResult.authActive).toBe(false);

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Network down'));
    const offlineResult = await checkSupabaseConnectivity(
      {
        VITE_SUPABASE_URL: 'https://demo-project.supabase.co',
        VITE_SUPABASE_ANON_KEY: 'dummy-public-key',
      },
      mockClient,
    );
    expect(offlineResult.ok).toBe(false);
    expect(offlineResult.reachable).toBe(false);
    expect(offlineResult.authActive).toBe(false);
  });
});
