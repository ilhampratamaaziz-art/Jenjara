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

  const [state, setState] = useState<AuthState>({
    status: client ? 'loading' : 'unauthenticated',
    session: null,
    context: null,
    error: null,
    isConfigured: client !== null,
  });

  const hydrateSession = useCallback(
    async (session: Session | null) => {
      const seq = ++requestSeqRef.current;

      if (!client || !session) {
        if (isMountedRef.current && seq === requestSeqRef.current) {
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

      try {
        const context = await loadAuthenticatedContext(client, session);
        if (!isMountedRef.current || seq !== requestSeqRef.current) return;
        setState({
          status: 'authenticated',
          session,
          context,
          error: null,
          isConfigured: true,
        });
      } catch (err) {
        if (!isMountedRef.current || seq !== requestSeqRef.current) return;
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

    getCurrentSession(client)
      .then((session) => {
        if (cancelled) return;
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

    const unsubscribe = subscribeToAuthStateChange(client, (event, session) => {
      if (event === 'SIGNED_OUT') {
        requestSeqRef.current += 1;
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
      void hydrateSession(session);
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
    if (!client) return;
    const session = await getCurrentSession(client);
    await hydrateSession(session);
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
