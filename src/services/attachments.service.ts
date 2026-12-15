import type { Database } from '../types/database.types';
import {
  assertValidUuid,
  normalizePostgrestError,
  requireSupabaseClient,
  ServiceError,
  type TypedSupabaseClient,
} from './serviceUtils';

export const ATTACHMENT_BUCKET = 'jenjara-attachments' as const;
export const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB (10485760)
export const MAX_ATTACHMENTS_PER_SUBMISSION = 10;
export const MAX_TOTAL_ATTACHMENTS_BYTES = 50 * 1024 * 1024; // 50 MB (52428800)

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
] as const;

export const ALLOWED_ATTACHMENT_ACCEPT =
  '.pdf,.jpg,.jpeg,.png,.docx,.xlsx,application/pdf,image/jpeg,image/png,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' as const;

export const SUBMISSION_ATTACHMENT_COLUMNS =
  'id, submission_id, storage_bucket, storage_path, file_name, size_bytes, mime_type, is_demo_placeholder, uploaded_by, created_at' as const;

export interface SubmissionAttachmentRecord {
  id: string;
  submissionId: string;
  storageBucket: string;
  storagePath: string | null;
  fileName: string;
  sizeBytes: number;
  mimeType: string;
  isDemoPlaceholder: boolean;
  uploadedBy: string;
  createdAt: string;
}

export interface UploadAttachmentInput {
  unitId: string;
  submissionId: string;
  file: File;
  existingCount?: number;
  existingTotalBytes?: number;
  uuidOverride?: string;
}

export interface UploadAttachmentResult {
  attachmentId: string;
  storagePath: string;
}

const ALLOWED_MIME_SET = new Set<string>(ALLOWED_ATTACHMENT_MIME_TYPES);

function mapAttachment(
  row: Database['public']['Tables']['submission_attachments']['Row'],
): SubmissionAttachmentRecord {
  return {
    id: row.id,
    submissionId: row.submission_id,
    storageBucket: row.storage_bucket,
    storagePath: row.storage_path,
    fileName: row.file_name,
    sizeBytes: row.size_bytes,
    mimeType: row.mime_type,
    isDemoPlaceholder: row.is_demo_placeholder,
    uploadedBy: row.uploaded_by,
    createdAt: row.created_at,
  };
}

/**
 * Normalizes the original display/download filename:
 * - Strips directory components (`/` and `\`) and control characters.
 * - Rejects empty results or dot-only traversal names (`.` / `..`).
 * - Preserves spaces, parentheses, Indonesian/Unicode characters, and multiple dots.
 * - Caps length at 255 chars while preserving the file extension.
 */
export function normalizeOriginalFileName(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() ?? '';
  const withoutControls = base
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/^\.+$/, '')
    .trim();

  if (withoutControls.length === 0) {
    throw new ServiceError('VALIDATION_ERROR', 'Nama file lampiran tidak valid atau kosong.');
  }

  if (withoutControls.includes('..')) {
    throw new ServiceError('VALIDATION_ERROR', 'Nama file tidak boleh mengandung urutan path traversal.');
  }

  if (withoutControls.length <= 255) {
    return withoutControls;
  }

  const lastDot = withoutControls.lastIndexOf('.');
  if (lastDot > 0 && withoutControls.length - lastDot <= 20) {
    const ext = withoutControls.slice(lastDot);
    const stem = withoutControls.slice(0, 255 - ext.length).trimEnd();
    return `${stem}${ext}`;
  }
  return withoutControls.slice(0, 255);
}

/**
 * Strips path traversal and unsafe characters for the Storage object key only.
 * Ensures the resulting segment is strictly ASCII `[a-zA-Z0-9._-]`, contains no `/` or `..`,
 * and is capped at 180 characters while preserving the extension.
 */
export function sanitizeAttachmentFileName(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() ?? 'lampiran';
  const withoutControls = base
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim();
  const lastDot = withoutControls.lastIndexOf('.');
  const hasExt = lastDot > 0 && withoutControls.length - lastDot <= 20;
  const rawStem = hasExt ? withoutControls.slice(0, lastDot) : withoutControls;
  const rawExt = hasExt
    ? withoutControls
        .slice(lastDot)
        .replace(/[^a-zA-Z0-9.]/g, '')
        .toLowerCase()
    : '';

  const safeStem = rawStem
    .replace(/\.\.+/g, '.')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^[_.-]+/, '')
    .replace(/[_.-]+$/, '');

  const stem = safeStem.length > 0 ? safeStem : 'lampiran';
  const maxStemLen = Math.max(1, 180 - rawExt.length);
  return `${stem.slice(0, maxStemLen)}${rawExt}`;
}

function generateLowerUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().toLowerCase();
  }
  throw new ServiceError(
    'SERVER_ERROR',
    'Browser tidak mendukung pembuatan UUID aman untuk nama file.',
  );
}

/**
 * Builds the exact canonical storage path required by `storage.objects` INSERT policy:
 * `<unit_id>/<submission_id>/<uuid>_<sanitized_filename>`.
 */
export function buildAttachmentStoragePath(
  unitId: string,
  submissionId: string,
  rawFileName: string,
  uuidOverride?: string,
): string {
  const validUnitId = assertValidUuid(unitId, 'Unit ID').toLowerCase();
  const validSubmissionId = assertValidUuid(submissionId, 'Submission ID').toLowerCase();
  const fileUuid = (uuidOverride ? assertValidUuid(uuidOverride, 'File UUID') : generateLowerUuid()).toLowerCase();
  const safeName = sanitizeAttachmentFileName(rawFileName);
  return `${validUnitId}/${validSubmissionId}/${fileUuid}_${safeName}`;
}

export function validateAttachmentFile(
  file: Pick<File, 'name' | 'size' | 'type'>,
  existingCount = 0,
  existingTotalBytes = 0,
): void {
  if (!file || typeof file.size !== 'number' || file.size <= 0) {
    throw new ServiceError('VALIDATION_ERROR', 'File lampiran tidak boleh kosong.');
  }
  if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
    throw new ServiceError('VALIDATION_ERROR', 'Ukuran file maksimal 10 MB per berkas.');
  }
  if (!ALLOWED_MIME_SET.has(file.type)) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      'Format file tidak didukung. Gunakan PDF, JPG, PNG, DOCX, atau XLSX.',
    );
  }
  if (existingCount >= MAX_ATTACHMENTS_PER_SUBMISSION) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      `Jumlah lampiran maksimal ${MAX_ATTACHMENTS_PER_SUBMISSION} berkas per pengajuan.`,
    );
  }
  if (existingTotalBytes + file.size > MAX_TOTAL_ATTACHMENTS_BYTES) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      'Total ukuran seluruh lampiran melebihi batas 50 MB per pengajuan.',
    );
  }
}

export async function listSubmissionAttachments(
  client: TypedSupabaseClient | null,
  submissionId: string,
): Promise<SubmissionAttachmentRecord[]> {
  const sb = requireSupabaseClient(client);
  const validSubmissionId = assertValidUuid(submissionId, 'Submission ID');

  const { data, error } = await sb
    .from('submission_attachments')
    .select(SUBMISSION_ATTACHMENT_COLUMNS)
    .eq('submission_id', validSubmissionId)
    .order('created_at', { ascending: true });

  if (error) {
    throw normalizePostgrestError(error, 'Gagal memuat daftar lampiran pengajuan.');
  }
  return (data ?? []).map(mapAttachment);
}

/**
 * End-to-end attachment upload flow for Staging/Production:
 * 1. Validate MIME type, 10 MB per-file limit, 10-file limit, and 50 MB total limit.
 * 2. Normalize original filename (display/download) and sanitize a separate ASCII key for Storage.
 * 3. Upload to private bucket `jenjara-attachments` at `<unit_id>/<submission_id>/<uuid>_<sanitized_filename>`.
 * 4. Register metadata via `public.jenjara_register_attachment` preserving the original filename.
 * 5. If RPC registration fails after upload succeeds, attempt best-effort orphan removal
 *    from Storage so failed uploads do not leave dangling files behind.
 */
export async function uploadAndRegisterAttachment(
  client: TypedSupabaseClient | null,
  input: UploadAttachmentInput,
): Promise<UploadAttachmentResult> {
  const sb = requireSupabaseClient(client);
  validateAttachmentFile(input.file, input.existingCount ?? 0, input.existingTotalBytes ?? 0);

  const originalFileName = normalizeOriginalFileName(input.file.name);
  const storagePath = buildAttachmentStoragePath(
    input.unitId,
    input.submissionId,
    input.file.name,
    input.uuidOverride,
  );
  const validSubmissionId = assertValidUuid(input.submissionId, 'Submission ID');

  const uploadRes = await sb.storage.from(ATTACHMENT_BUCKET).upload(storagePath, input.file, {
    contentType: input.file.type,
    upsert: false,
  });

  if (uploadRes.error) {
    throw normalizePostgrestError(
      uploadRes.error,
      'Gagal mengunggah berkas ke penyimpanan privat. Pastikan pengajuan masih berstatus Draft milik Anda.',
    );
  }

  const rpcRes = await sb.rpc('jenjara_register_attachment', {
    p_submission_id: validSubmissionId,
    p_storage_path: storagePath,
    p_file_name: originalFileName,
    p_size_bytes: input.file.size,
    p_mime_type: input.file.type,
  });

  if (rpcRes.error || typeof rpcRes.data !== 'string') {
    let cleanupNote = '';
    try {
      const cleanupRes = await sb.storage.from(ATTACHMENT_BUCKET).remove([storagePath]);
      if (cleanupRes.error) {
        cleanupNote = ' Berkas sementara perlu dibersihkan oleh administrator.';
      }
    } catch {
      cleanupNote = ' Berkas sementara perlu dibersihkan oleh administrator.';
    }

    const baseErr = normalizePostgrestError(
      rpcRes.error,
      'Gagal mencatat metadata lampiran ke database.',
    );
    throw new ServiceError(baseErr.code, `${baseErr.message}${cleanupNote}`, baseErr.pgCode);
  }

  return {
    attachmentId: rpcRes.data,
    storagePath,
  };
}

/**
 * Generates a short-lived signed URL for authorized download from private bucket `jenjara-attachments`.
 * Authorization is enforced by `storage.objects` SELECT policy against `submission_attachments`.
 */
export async function createAttachmentSignedUrl(
  client: TypedSupabaseClient | null,
  storagePath: string,
  expiresInSeconds = 120,
): Promise<string> {
  const sb = requireSupabaseClient(client);
  if (!storagePath || storagePath.includes('..')) {
    throw new ServiceError('VALIDATION_ERROR', 'Path lampiran tidak valid.');
  }

  const { data, error } = await sb.storage
    .from(ATTACHMENT_BUCKET)
    .createSignedUrl(storagePath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    throw normalizePostgrestError(
      error,
      'Gagal membuat tautan unduhan lampiran. Pastikan Anda memiliki izin akses.',
    );
  }
  return data.signedUrl;
}
