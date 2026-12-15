import { describe, expect, it, vi } from 'vitest';
import type { TypedSupabaseClient } from '../services/serviceUtils';
import { ServiceError } from '../services/serviceUtils';
import {
  ATTACHMENT_BUCKET,
  buildAttachmentStoragePath,
  createAttachmentSignedUrl,
  listSubmissionAttachments,
  MAX_ATTACHMENT_SIZE_BYTES,
  MAX_ATTACHMENTS_PER_SUBMISSION,
  MAX_TOTAL_ATTACHMENTS_BYTES,
  normalizeOriginalFileName,
  sanitizeAttachmentFileName,
  SUBMISSION_ATTACHMENT_COLUMNS,
  uploadAndRegisterAttachment,
  validateAttachmentFile,
} from '../services/attachments.service';

const UNIT_ID = 'AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA';
const SUBMISSION_ID = 'BBBBBBBB-BBBB-4BBB-8BBB-BBBBBBBBBBBB';
const FILE_UUID = 'CCCCCCCC-CCCC-4CCC-8CCC-CCCCCCCCCCCC';
const ATTACHMENT_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const UPLOADER_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

function makePdfFile(name = 'proposal.pdf', sizeBytes = 1024, type = 'application/pdf'): File {
  const blob = new Blob([new Uint8Array(sizeBytes)], { type });
  return new File([blob], name, { type });
}

describe('Attachments Service & Storage Contract', () => {
  it('preserves readable original filenames (spaces, parentheses, Indonesian, Unicode, multiple dots) while sanitizing Storage keys', () => {
    // Spaces + parentheses
    expect(
      normalizeOriginalFileName('Berkas Pengumpulan Lomba Festival Expo Sains Data 2026 (1).pdf'),
    ).toBe('Berkas Pengumpulan Lomba Festival Expo Sains Data 2026 (1).pdf');
    expect(
      sanitizeAttachmentFileName('Berkas Pengumpulan Lomba Festival Expo Sains Data 2026 (1).pdf'),
    ).toBe('Berkas_Pengumpulan_Lomba_Festival_Expo_Sains_Data_2026__1.pdf');

    // Multiple dots (non-traversal)
    expect(normalizeOriginalFileName('laporan.tahunan.final.v2.pdf')).toBe(
      'laporan.tahunan.final.v2.pdf',
    );
    expect(sanitizeAttachmentFileName('laporan.tahunan.final.v2.pdf')).toBe(
      'laporan.tahunan.final.v2.pdf',
    );

    // Indonesian & Unicode filenames
    expect(normalizeOriginalFileName('Dokumen Pengadaan — Rekapitulasi Q4 (2026).xlsx')).toBe(
      'Dokumen Pengadaan — Rekapitulasi Q4 (2026).xlsx',
    );
    expect(sanitizeAttachmentFileName('Dokumen Pengadaan — Rekapitulasi Q4 (2026).xlsx')).toBe(
      'Dokumen_Pengadaan___Rekapitulasi_Q4__2026.xlsx',
    );
    expect(normalizeOriginalFileName('提案書_日本語.pdf')).toBe('提案書_日本語.pdf');
    expect(sanitizeAttachmentFileName('提案書_日本語.pdf')).toBe('lampiran.pdf');

    // Strips directory prefix & control chars
    expect(normalizeOriginalFileName('folder/sub\\dokumen\u0000uji.pdf')).toBe('dokumenuji.pdf');

    // Rejects empty, dot-only, and traversal original filenames
    expect(() => normalizeOriginalFileName('')).toThrow(ServiceError);
    expect(() => normalizeOriginalFileName('   ')).toThrow(ServiceError);
    expect(() => normalizeOriginalFileName('..')).toThrow(ServiceError);
    expect(() => normalizeOriginalFileName('foo..bar.pdf')).toThrow(ServiceError);

    // Excessively long filenames preserve extension & cap length
    const longName = `${'LaporanKeuangan'.repeat(25)}.pdf`;
    const normalizedLong = normalizeOriginalFileName(longName);
    const sanitizedLong = sanitizeAttachmentFileName(longName);
    expect(normalizedLong.length).toBeLessThanOrEqual(255);
    expect(normalizedLong.endsWith('.pdf')).toBe(true);
    expect(sanitizedLong.length).toBeLessThanOrEqual(180);
    expect(sanitizedLong.endsWith('.pdf')).toBe(true);

    // Duplicate original filenames generate distinct canonical Storage paths
    const path1 = buildAttachmentStoragePath(UNIT_ID, SUBMISSION_ID, 'dokumen sama (1).pdf');
    const path2 = buildAttachmentStoragePath(UNIT_ID, SUBMISSION_ID, 'dokumen sama (1).pdf');
    expect(path1).not.toBe(path2);
  });

  it('sanitizes filenames by stripping traversal segments and unsafe characters', () => {
    expect(sanitizeAttachmentFileName('../../etc/passwd')).toBe('passwd');
    expect(sanitizeAttachmentFileName('folder\\sub\\dokumen (final) #1.pdf')).toBe(
      'dokumen__final___1.pdf',
    );
    expect(sanitizeAttachmentFileName('a..b...c.pdf')).toBe('a.b.c.pdf');
    expect(sanitizeAttachmentFileName('///')).toBe('lampiran');
  });

  it('builds canonical lowercase storage path <unit_id>/<submission_id>/<uuid>_<filename>', () => {
    const path = buildAttachmentStoragePath(
      UNIT_ID,
      SUBMISSION_ID,
      '../Laporan Keuangan 2026.pdf',
      FILE_UUID,
    );
    expect(path).toBe(
      `${UNIT_ID.toLowerCase()}/${SUBMISSION_ID.toLowerCase()}/${FILE_UUID.toLowerCase()}_Laporan_Keuangan_2026.pdf`,
    );

    expect(() =>
      buildAttachmentStoragePath('not-a-uuid', SUBMISSION_ID, 'a.pdf', FILE_UUID),
    ).toThrow(ServiceError);
    expect(() =>
      buildAttachmentStoragePath(UNIT_ID, 'invalid-sub', 'a.pdf', FILE_UUID),
    ).toThrow(ServiceError);
  });

  it('validates empty file, 10 MB limit, allowed MIME types, 10-file limit, and 50 MB total limit', () => {
    expect(() => validateAttachmentFile({ name: 'empty.pdf', size: 0, type: 'application/pdf' })).toThrow(
      /kosong/i,
    );
    expect(() =>
      validateAttachmentFile({
        name: 'big.pdf',
        size: MAX_ATTACHMENT_SIZE_BYTES + 1,
        type: 'application/pdf',
      }),
    ).toThrow(/10 MB/i);
    expect(() =>
      validateAttachmentFile({ name: 'script.exe', size: 100, type: 'application/x-msdownload' }),
    ).toThrow(/format file/i);
    expect(() =>
      validateAttachmentFile(
        { name: 'extra.pdf', size: 100, type: 'application/pdf' },
        MAX_ATTACHMENTS_PER_SUBMISSION,
        0,
      ),
    ).toThrow(/maksimal 10/i);
    expect(() =>
      validateAttachmentFile(
        { name: 'overflow.pdf', size: 1024, type: 'application/pdf' },
        1,
        MAX_TOTAL_ATTACHMENTS_BYTES,
      ),
    ).toThrow(/50 MB/i);

    expect(() =>
      validateAttachmentFile({ name: 'ok.pdf', size: 2048, type: 'application/pdf' }, 0, 0),
    ).not.toThrow();
  });

  it('lists submission attachments with explicit column projection (no wildcard *)', async () => {
    const selectSpy = vi.fn();
    const orderSpy = vi.fn().mockResolvedValue({
      data: [
        {
          id: ATTACHMENT_ID,
          submission_id: SUBMISSION_ID.toLowerCase(),
          storage_bucket: ATTACHMENT_BUCKET,
          storage_path: `${UNIT_ID.toLowerCase()}/${SUBMISSION_ID.toLowerCase()}/${FILE_UUID.toLowerCase()}_proposal.pdf`,
          file_name: 'proposal.pdf',
          size_bytes: 2048,
          mime_type: 'application/pdf',
          is_demo_placeholder: false,
          uploaded_by: UPLOADER_ID,
          created_at: '2026-12-15T00:00:00.000Z',
        },
      ],
      error: null,
    });
    const eqSpy = vi.fn().mockReturnValue({ order: orderSpy });
    const client = {
      from: vi.fn().mockReturnValue({
        select: (cols: string) => {
          selectSpy(cols);
          return { eq: eqSpy };
        },
      }),
    } as unknown as TypedSupabaseClient;

    const rows = await listSubmissionAttachments(client, SUBMISSION_ID);
    expect(selectSpy).toHaveBeenCalledWith(SUBMISSION_ATTACHMENT_COLUMNS);
    expect(selectSpy.mock.calls[0][0]).not.toContain('*');
    expect(rows).toEqual([
      {
        id: ATTACHMENT_ID,
        submissionId: SUBMISSION_ID.toLowerCase(),
        storageBucket: ATTACHMENT_BUCKET,
        storagePath: `${UNIT_ID.toLowerCase()}/${SUBMISSION_ID.toLowerCase()}/${FILE_UUID.toLowerCase()}_proposal.pdf`,
        fileName: 'proposal.pdf',
        sizeBytes: 2048,
        mimeType: 'application/pdf',
        isDemoPlaceholder: false,
        uploadedBy: UPLOADER_ID,
        createdAt: '2026-12-15T00:00:00.000Z',
      },
    ]);
  });

  it('uploads with upsert:false and registers metadata using exact jenjara_register_attachment params', async () => {
    const upload = vi.fn().mockResolvedValue({ data: { path: 'ignored' }, error: null });
    const remove = vi.fn().mockResolvedValue({ data: [], error: null });
    const rpc = vi.fn().mockResolvedValue({ data: ATTACHMENT_ID, error: null });
    const fromStorage = vi.fn().mockReturnValue({ upload, remove });
    const client = {
      storage: { from: fromStorage },
      rpc,
    } as unknown as TypedSupabaseClient;

    const file = makePdfFile('proposal.pdf', 1500);
    const expectedPath = `${UNIT_ID.toLowerCase()}/${SUBMISSION_ID.toLowerCase()}/${FILE_UUID.toLowerCase()}_proposal.pdf`;

    const result = await uploadAndRegisterAttachment(client, {
      unitId: UNIT_ID,
      submissionId: SUBMISSION_ID,
      file,
      uuidOverride: FILE_UUID,
    });

    expect(fromStorage).toHaveBeenCalledWith(ATTACHMENT_BUCKET);
    expect(upload).toHaveBeenCalledWith(expectedPath, file, {
      contentType: 'application/pdf',
      upsert: false,
    });
    expect(rpc).toHaveBeenCalledWith('jenjara_register_attachment', {
      p_submission_id: SUBMISSION_ID,
      p_storage_path: expectedPath,
      p_file_name: 'proposal.pdf',
      p_size_bytes: 1500,
      p_mime_type: 'application/pdf',
    });
    expect(remove).not.toHaveBeenCalled();
    expect(result).toEqual({
      attachmentId: ATTACHMENT_ID,
      storagePath: expectedPath,
    });
  });

  it('cleans up orphan file when jenjara_register_attachment fails after upload', async () => {
    const upload = vi.fn().mockResolvedValue({ data: { path: 'ok' }, error: null });
    const remove = vi.fn().mockResolvedValue({ data: [], error: null });
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { code: '42501', message: 'permission denied' },
    });
    const client = {
      storage: { from: vi.fn().mockReturnValue({ upload, remove }) },
      rpc,
    } as unknown as TypedSupabaseClient;

    const expectedPath = `${UNIT_ID.toLowerCase()}/${SUBMISSION_ID.toLowerCase()}/${FILE_UUID.toLowerCase()}_proposal.pdf`;
    await expect(
      uploadAndRegisterAttachment(client, {
        unitId: UNIT_ID,
        submissionId: SUBMISSION_ID,
        file: makePdfFile('proposal.pdf', 1024),
        uuidOverride: FILE_UUID,
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    expect(remove).toHaveBeenCalledWith([expectedPath]);
  });

  it('appends admin cleanup note when both RPC registration and orphan removal fail', async () => {
    const upload = vi.fn().mockResolvedValue({ data: { path: 'ok' }, error: null });
    const remove = vi.fn().mockResolvedValue({ data: null, error: { message: 'storage down' } });
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { code: 'P0001', message: 'business rule rejected' },
    });
    const client = {
      storage: { from: vi.fn().mockReturnValue({ upload, remove }) },
      rpc,
    } as unknown as TypedSupabaseClient;

    const expectedPath = `${UNIT_ID.toLowerCase()}/${SUBMISSION_ID.toLowerCase()}/${FILE_UUID.toLowerCase()}_proposal.pdf`;
    await expect(
      uploadAndRegisterAttachment(client, {
        unitId: UNIT_ID,
        submissionId: SUBMISSION_ID,
        file: makePdfFile('proposal.pdf', 1024),
        uuidOverride: FILE_UUID,
      }),
    ).rejects.toThrow(/dibersihkan oleh administrator/i);

    expect(remove).toHaveBeenCalledWith([expectedPath]);
  });

  it('creates signed URL and rejects traversal or empty paths', async () => {
    const createSignedUrl = vi.fn().mockResolvedValue({
      data: { signedUrl: 'https://nxzpxmszelrrwrnzllcs.supabase.co/storage/v1/object/sign/...' },
      error: null,
    });
    const client = {
      storage: { from: vi.fn().mockReturnValue({ createSignedUrl }) },
    } as unknown as TypedSupabaseClient;

    await expect(createAttachmentSignedUrl(client, '')).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
    await expect(createAttachmentSignedUrl(client, 'a/../b.pdf')).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });

    const url = await createAttachmentSignedUrl(client, 'unit/sub/file.pdf', 60);
    expect(createSignedUrl).toHaveBeenCalledWith('unit/sub/file.pdf', 60);
    expect(url).toContain('supabase.co/storage/v1/object/sign');
  });

  it('integration: sends original filename to RPC while uploading sanitized UUID key to Storage (spaces, parens, Unicode, multi-dots, duplicates)', async () => {
    const upload = vi.fn().mockResolvedValue({ data: { path: 'ok' }, error: null });
    const remove = vi.fn().mockResolvedValue({ data: [], error: null });
    const rpc = vi.fn().mockResolvedValue({ data: ATTACHMENT_ID, error: null });
    const client = {
      storage: { from: vi.fn().mockReturnValue({ upload, remove }) },
      rpc,
    } as unknown as TypedSupabaseClient;

    const testCases = [
      'Berkas Pengumpulan Lomba (1).pdf',
      'laporan.tahunan.final.v2.pdf',
      '提案書_日本語.pdf',
      'Berkas Pengumpulan Lomba (1).pdf', // duplicate original filename
    ];

    const uploadedPaths: string[] = [];
    for (const rawName of testCases) {
      const file = makePdfFile(rawName, 512);
      const res = await uploadAndRegisterAttachment(client, {
        unitId: UNIT_ID,
        submissionId: SUBMISSION_ID,
        file,
      });
      uploadedPaths.push(res.storagePath);
      expect(res.storagePath).toMatch(
        new RegExp(
          `^${UNIT_ID.toLowerCase()}/${SUBMISSION_ID.toLowerCase()}/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}_[A-Za-z0-9._-]+$`,
        ),
      );
      expect(rpc).toHaveBeenLastCalledWith('jenjara_register_attachment', {
        p_submission_id: SUBMISSION_ID,
        p_storage_path: res.storagePath,
        p_file_name: rawName, // original filename preserved!
        p_size_bytes: 512,
        p_mime_type: 'application/pdf',
      });
    }

    // Duplicate original filenames MUST produce distinct Storage paths
    expect(uploadedPaths[0]).not.toBe(uploadedPaths[3]);
    expect(upload).toHaveBeenCalledTimes(4);
    expect(rpc).toHaveBeenCalledTimes(4);
    expect(remove).not.toHaveBeenCalled();
  });
});
