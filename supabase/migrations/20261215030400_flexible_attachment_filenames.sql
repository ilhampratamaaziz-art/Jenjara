
-- ============================================================================
-- JENJARA — Migration 15
-- Flexible Original Attachment Filename Handling
--
-- TARGET: STAGING ONLY
-- STATUS: DRAFT — DO NOT APPLY WITHOUT APPROVAL
--
-- Goals:
-- 1. Separate original filename from sanitized Storage object key.
-- 2. Preserve strict submission ownership and Storage object ownership.
-- 3. Prevent path traversal and unsafe filenames.
-- 4. Retain UUID-prefixed canonical Storage paths.
-- 5. Retain file count and size limits.
-- 6. Retain fail-closed Storage metadata verification.
-- 7. Retain ATTACHMENT_REGISTERED audit logging.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.jenjara_register_attachment(
  p_submission_id uuid,
  p_storage_path text,
  p_file_name text,
  p_size_bytes bigint,
  p_mime_type text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_submission public.submissions%rowtype;
  v_object storage.objects%rowtype;
  v_attachment_id uuid;

  v_object_size text;
  v_object_mime text;
  v_filename text;
  v_object_suffix text;
  v_clean_file_name text;

  v_existing_count integer;
  v_existing_bytes bigint;
  v_actor_name text;
BEGIN
  -- Authentication
  IF v_uid IS NULL OR NOT private.is_active_user() THEN
    RAISE EXCEPTION 'Active authentication required'
      USING errcode = '42501';
  END IF;

  -- Original filename validation
  v_clean_file_name := trim(coalesce(p_file_name, ''));

  IF p_submission_id IS NULL
     OR p_storage_path IS NULL
     OR p_file_name IS NULL
     OR char_length(v_clean_file_name) NOT BETWEEN 1 AND 255
     OR v_clean_file_name ~ '[/\\]'
     OR v_clean_file_name ~ E'[\\x00-\\x1F\\x7F]'
     OR v_clean_file_name LIKE '%..%'
     OR v_clean_file_name = '.'
     OR p_size_bytes IS NULL
     OR p_size_bytes NOT BETWEEN 1 AND 10485760
     OR p_mime_type IS NULL
     OR p_mime_type NOT IN (
       'application/pdf',
       'image/jpeg',
       'image/png',
       'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
       'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
     )
  THEN
    RAISE EXCEPTION 'Invalid attachment metadata'
      USING errcode = '22023';
  END IF;

  -- Lock and validate submission ownership
  SELECT *
  INTO v_submission
  FROM public.submissions
  WHERE id = p_submission_id
  FOR UPDATE;

  IF NOT FOUND
     OR v_submission.applicant_id <> v_uid
     OR v_submission.status <> 'Draft'
  THEN
    RAISE EXCEPTION
      'Only the owner of an active draft may register attachments'
      USING errcode = '42501';
  END IF;

  -- Reject path traversal
  IF p_storage_path ~ '(^|/)\.\.(/|$)' THEN
    RAISE EXCEPTION 'Attachment path contains forbidden traversal sequence'
      USING errcode = '22023';
  END IF;

  v_filename := storage.filename(p_storage_path);
  v_object_suffix := substr(v_filename, 38);

  -- Canonical Storage path validation
  IF p_storage_path !~ (
       '^' || v_submission.unit_id::text || '/'
       || v_submission.id::text
       || '/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}_[A-Za-z0-9._-]+$'
     )
     OR substr(v_filename, 37, 1) <> '_'
     OR left(v_filename, 36) !~
       '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
     OR char_length(v_object_suffix) NOT BETWEEN 1 AND 180
     OR v_object_suffix LIKE '%..%'
     OR v_object_suffix !~ '[A-Za-z0-9]'
  THEN
    RAISE EXCEPTION
      'Attachment path does not match required canonical format'
      USING errcode = '22023';
  END IF;

  -- Prevent duplicate Storage object registration
  IF EXISTS (
    SELECT 1
    FROM public.submission_attachments
    WHERE storage_bucket = 'jenjara-attachments'
      AND storage_path = p_storage_path
  ) THEN
    RAISE EXCEPTION 'Attachment object path is already registered'
      USING errcode = '23505';
  END IF;

  -- Attachment count and total size limits
  SELECT
    count(*),
    coalesce(sum(size_bytes), 0)
  INTO
    v_existing_count,
    v_existing_bytes
  FROM public.submission_attachments
  WHERE submission_id = p_submission_id
    AND NOT is_demo_placeholder;

  IF v_existing_count >= 10 THEN
    RAISE EXCEPTION
      'A submission may contain at most 10 attachments'
      USING errcode = '23514';
  END IF;

  IF v_existing_bytes + p_size_bytes > 52428800 THEN
    RAISE EXCEPTION
      'Total attachment size per submission may not exceed 50 MB'
      USING errcode = '23514';
  END IF;

  -- Verify actual Storage object ownership
  SELECT *
  INTO v_object
  FROM storage.objects
  WHERE bucket_id = 'jenjara-attachments'
    AND name = p_storage_path
  FOR SHARE;

  IF NOT FOUND
     OR (
       v_object.owner_id IS DISTINCT FROM v_uid::text
       AND v_object.owner IS DISTINCT FROM v_uid
     )
  THEN
    RAISE EXCEPTION
      'Uploaded Storage object not found or not owned by the current user'
      USING errcode = '42501';
  END IF;

  -- F-01: Fail-closed Storage metadata verification
  v_object_size := v_object.metadata->>'size';
  v_object_mime := coalesce(
    v_object.metadata->>'mimetype',
    v_object.metadata->>'contentType'
  );

  IF v_object_size IS NULL
     OR trim(v_object_size) = ''
     OR v_object_size !~ '^[0-9]+$'
     OR v_object_size::bigint <> p_size_bytes
  THEN
    RAISE EXCEPTION 'File size does not match Storage metadata'
      USING errcode = '22023';
  END IF;

  IF v_object_mime IS NULL
     OR trim(v_object_mime) = ''
     OR v_object_mime <> p_mime_type
  THEN
    RAISE EXCEPTION 'MIME type does not match Storage metadata'
      USING errcode = '22023';
  END IF;

  -- Register attachment using original display filename
  INSERT INTO public.submission_attachments (
    submission_id,
    storage_bucket,
    storage_path,
    file_name,
    size_bytes,
    mime_type,
    uploaded_by,
    is_demo_placeholder
  )
  VALUES (
    p_submission_id,
    'jenjara-attachments',
    p_storage_path,
    v_clean_file_name,
    p_size_bytes,
    p_mime_type,
    v_uid,
    false
  )
  RETURNING id INTO v_attachment_id;

  -- F-02: Immutable audit event
  SELECT full_name
  INTO v_actor_name
  FROM public.profiles
  WHERE id = v_uid;

  INSERT INTO public.audit_logs (
    event_category,
    action,
    submission_id,
    submission_number_snapshot,
    submission_title_snapshot,
    actor_id,
    actor_name_snapshot,
    actor_role_snapshot,
    old_status,
    new_status,
    note,
    metadata
  )
  VALUES (
    'ATTACHMENT',
    'ATTACHMENT_REGISTERED',
    v_submission.id,
    v_submission.submission_number,
    v_submission.title,
    v_uid,
    coalesce(v_actor_name, 'Pemohon'),
    'applicant',
    v_submission.status,
    v_submission.status,
    'Lampiran didaftarkan: ' || v_clean_file_name,
    jsonb_build_object(
      'attachment_id', v_attachment_id,
      'storage_path', p_storage_path,
      'file_name', v_clean_file_name,
      'size_bytes', p_size_bytes,
      'mime_type', p_mime_type
    )
  );

  RETURN v_attachment_id;
END;
$function$;

-- ============================================================================
-- END OF MIGRATION 15
--
-- CREATE OR REPLACE preserves existing function ownership and ACLs.
-- Verify deployed owner, SECURITY DEFINER, search_path and grants afterward.
-- Do not modify Storage RLS policies as part of this migration.
-- ============================================================================
