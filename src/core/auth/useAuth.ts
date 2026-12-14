import { useContext } from 'react';
import { AuthContext } from './authContext';
import type { AuthContextValue } from './auth.types';

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam <AuthProvider>.');
  }
  return ctx;
}
