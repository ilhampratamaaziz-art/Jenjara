import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database.types';

export type TypedSupabaseClient = SupabaseClient<Database>;

export type ServiceErrorCode =
  | 'NOT_CONFIGURED'
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'SERVER_ERROR';

export class ServiceError extends Error {
  readonly code: ServiceErrorCode;
  readonly pgCode?: string;

  constructor(code: ServiceErrorCode, message: string, pgCode?: string) {
    super(message);
    this.name = 'ServiceError';
    this.code = code;
    this.pgCode = pgCode;
  }
}

export function requireSupabaseClient(client: TypedSupabaseClient | null): TypedSupabaseClient {
  if (!client) {
    throw new ServiceError(
      'NOT_CONFIGURED',
      'Koneksi Supabase belum dikonfigurasi. Operasi produksi tidak dapat dijalankan.',
    );
  }
  return client;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function assertValidUuid(value: string, label: string): string {
  const trimmed = value.trim();
  if (!UUID_REGEX.test(trimmed)) {
    throw new ServiceError('VALIDATION_ERROR', `${label} harus berupa UUID yang valid.`);
  }
  return trimmed;
}

export function assertNonEmptyText(
  value: string,
  label: string,
  minLength: number,
  maxLength?: number,
): string {
  const trimmed = value.trim();
  if (trimmed.length < minLength) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      `${label} minimal ${minLength} karakter.`,
    );
  }
  if (maxLength !== undefined && trimmed.length > maxLength) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      `${label} maksimal ${maxLength} karakter.`,
    );
  }
  return trimmed;
}

export function assertPositiveAmount(amount: number, label = 'Nominal'): number {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
    throw new ServiceError('VALIDATION_ERROR', `${label} harus berupa angka lebih besar dari 0.`);
  }
  return amount;
}

export function normalizePostgrestError(err: unknown, fallbackMessage: string): ServiceError {
  if (err instanceof ServiceError) return err;

  const pgErr = (err && typeof err === 'object' ? err : {}) as {
    code?: unknown;
    message?: unknown;
  };
  const pgCode = typeof pgErr.code === 'string' ? pgErr.code : undefined;

  if (pgCode === '42501') {
    return new ServiceError(
      'FORBIDDEN',
      'Anda tidak memiliki izin untuk menjalankan tindakan ini.',
      pgCode,
    );
  }
  if (pgCode === 'PGRST301' || pgCode === '28000') {
    return new ServiceError(
      'UNAUTHORIZED',
      'Sesi autentikasi tidak valid atau telah berakhir.',
      pgCode,
    );
  }
  if (pgCode === 'PGRST116') {
    return new ServiceError('NOT_FOUND', 'Data yang diminta tidak ditemukan.', pgCode);
  }
  if (pgCode === '23505' || pgCode === '23P01') {
    return new ServiceError(
      'CONFLICT',
      'Terjadi konflik data atau duplikasi. Muat ulang halaman dan coba lagi.',
      pgCode,
    );
  }
  if (pgCode === '22P02' || pgCode === '23514' || pgCode === '22023') {
    return new ServiceError(
      'VALIDATION_ERROR',
      'Data yang dikirim tidak memenuhi ketentuan validasi server.',
      pgCode,
    );
  }

  return new ServiceError('SERVER_ERROR', fallbackMessage, pgCode);
}
