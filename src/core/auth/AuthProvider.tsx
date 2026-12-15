import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabaseClient } from '../supabase';
import {
  getCurrentSession,
  loadAuthenticatedContext,
  mapAuthError,
  signInWithPassword,
  signOutSession,
  subscribeToAuthStateChange,
  type TypedSupabaseClient,
} from './auth.service';
import { AuthContext } from './authContext';
import type { AuthContextValue, AuthError, AuthState } from './auth.types';

export interface AuthProviderProps {
  children: ReactNode;
  /** Optional dependency injection for unit tests or custom wrappers. */
  clientOverride?: TypedSupabaseClient | null;
}

/**
 * Supabase Auth foundation provider.
 * NOTE (Tahap C): Not yet mounted in `src/App.tsx`; Demo Mode remains default
 * and `PRODUCTION_AUTH_IMPLEMENTED` remains `false`.
 */
export function AuthProvider({ children, clientOverride }: AuthProviderProps) {
  const client: TypedSupabaseClient | null =
    clientOverride !== undefined
      ? clientOverride
      : (supabaseClient as TypedSupabaseClient | null);

  const isMountedRef = useRef(true);
  const requestSeqRef = useRef(0);
  const inFlightKeyRef = useRef<string | null>(null);
  const lastLoadedKeyRef = useRef<string | null>(null);
  const isRefreshingRef = useRef(false);

  const [state, setState] = useState<AuthState>({
    status: client ? 'loading' : 'unauthenticated',
    session: null,
    context: null,
    error: null,
    isConfigured: client !== null,
  });

  const hydrateSession = useCallback(
    async (session: Session | null, options?: { force?: boolean }) => {
      const force = Boolean(options?.force);

      if (!client || !session) {
        requestSeqRef.current += 1;
        inFlightKeyRef.current = null;
        lastLoadedKeyRef.current = null;
        if (isMountedRef.current) {
          setState({
            status: 'unauthenticated',
            session: null,
            context: null,
            error: null,
            isConfigured: client !== null,
          });
        }
        return;
      }

      const sessionKey = `${session.user.id}:${session.access_token}`;
      if (!force && (inFlightKeyRef.current === sessionKey || lastLoadedKeyRef.current === sessionKey)) {
        return;
      }

      const seq = ++requestSeqRef.current;
      inFlightKeyRef.current = sessionKey;

      try {
        const context = await loadAuthenticatedContext(client, session);
        if (!isMountedRef.current || seq !== requestSeqRef.current) return;
        inFlightKeyRef.current = null;
        lastLoadedKeyRef.current = sessionKey;
        setState({
          status: 'authenticated',
          session,
          context,
          error: null,
          isConfigured: true,
        });
      } catch (err) {
        if (!isMountedRef.current || seq !== requestSeqRef.current) return;
        inFlightKeyRef.current = null;
        // Keep lastLoadedKeyRef unset on error so explicit retry can run cleanly.
        lastLoadedKeyRef.current = null;
        setState({
          status: 'error',
          session,
          context: null,
          error: mapAuthError(err, 'PROFILE_LOAD_FAILED'),
          isConfigured: true,
        });
      }
    },
    [client],
  );

  useEffect(() => {
    isMountedRef.current = true;
    inFlightKeyRef.current = null;
    lastLoadedKeyRef.current = null;

    if (!client) {
      setState({
        status: 'unauthenticated',
        session: null,
        context: null,
        error: null,
        isConfigured: false,
      });
      return () => {
        isMountedRef.current = false;
      };
    }

    let cancelled = false;
    let authEventReceived = false;

    const unsubscribe = subscribeToAuthStateChange(client, (event, session) => {
      authEventReceived = true;
      if (event === 'SIGNED_OUT') {
        requestSeqRef.current += 1;
        inFlightKeyRef.current = null;
        lastLoadedKeyRef.current = null;
        if (!isMountedRef.current) return;
        setState({
          status: 'unauthenticated',
          session: null,
          context: null,
          error: null,
          isConfigured: true,
        });
        return;
      }
      // TOKEN_REFRESHED updates the token silently without forcing redundant profile reload
      // unless context has not yet been loaded for this user.
      if (event === 'TOKEN_REFRESHED' && session) {
        const nextKey = `${session.user.id}:${session.access_token}`;
        if (lastLoadedKeyRef.current?.startsWith(`${session.user.id}:`)) {
          lastLoadedKeyRef.current = nextKey;
          if (isMountedRef.current) {
            setState((prev) =>
              prev.status === 'authenticated' ? { ...prev, session } : prev,
            );
          }
          return;
        }
      }
      void hydrateSession(session);
    });

    getCurrentSession(client)
      .then((session) => {
        if (cancelled || authEventReceived) return;
        return hydrateSession(session);
      })
      .catch((err) => {
        if (cancelled || !isMountedRef.current) return;
        setState({
          status: 'unauthenticated',
          session: null,
          context: null,
          error: mapAuthError(err, 'SESSION_EXPIRED'),
          isConfigured: true,
        });
      });

    return () => {
      cancelled = true;
      isMountedRef.current = false;
      unsubscribe();
    };
  }, [client, hydrateSession]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      setState((prev) => ({ ...prev, status: 'loading', error: null }));
      try {
        const session = await signInWithPassword(client, email, password);
        await hydrateSession(session);
      } catch (err) {
        inFlightKeyRef.current = null;
        lastLoadedKeyRef.current = null;
        const safeError: AuthError = mapAuthError(err, 'INVALID_CREDENTIALS');
        if (isMountedRef.current) {
          setState({
            status: 'unauthenticated',
            session: null,
            context: null,
            error: safeError,
            isConfigured: client !== null,
          });
        }
        throw safeError;
      }
    },
    [client, hydrateSession],
  );

  const signOut = useCallback(async () => {
    try {
      await signOutSession(client);
      requestSeqRef.current += 1;
      inFlightKeyRef.current = null;
      lastLoadedKeyRef.current = null;
      if (isMountedRef.current) {
        setState({
          status: 'unauthenticated',
          session: null,
          context: null,
          error: null,
          isConfigured: client !== null,
        });
      }
    } catch (err) {
      const safeError = mapAuthError(err, 'SIGN_OUT_FAILED');
      if (isMountedRef.current) {
        setState((prev) => ({ ...prev, error: safeError }));
      }
      throw safeError;
    }
  }, [client]);

  const refreshContext = useCallback(async () => {
    if (!client || isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    setState((prev) => ({ ...prev, status: 'loading', error: null }));
    try {
      const session = await getCurrentSession(client);
      await hydrateSession(session, { force: true });
    } catch (err) {
      inFlightKeyRef.current = null;
      lastLoadedKeyRef.current = null;
      if (isMountedRef.current) {
        setState((prev) => ({
          ...prev,
          status: 'error',
          context: null,
          error: mapAuthError(err, 'PROFILE_LOAD_FAILED'),
        }));
      }
    } finally {
      isRefreshingRef.current = false;
    }
  }, [client, hydrateSession]);

  const clearError = useCallback(() => {
    setState((prev) => ({ ...prev, error: null }));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      signIn,
      signOut,
      refreshContext,
      clearError,
    }),
    [state, signIn, signOut, refreshContext, clearError],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
