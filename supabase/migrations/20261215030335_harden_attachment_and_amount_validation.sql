-- ============================================================================
-- DRAFT ONLY — DO NOT APPLY AUTOMATICALLY
-- Project: JENJARA (Staging target: nxzpxmszelrrwrnzllcs)
-- Proposed Migration 14: Harden F-01, F-02, F-03 from post-M13 Security Audit
--
-- Findings addressed:
--   F-01 (MEDIUM): Fail-closed Storage metadata validation (size & MIME)
--   F-02 (LOW):    Record ATTACHMENT event in immutable public.audit_logs
--   F-03 (LOW):    Reject NaN / Infinity / -Infinity in jenjara_create_draft
--                  and strengthen public.submissions_amount_ck
-- ============================================================================

ALTER TABLE public.submissions
  DROP CONSTRAINT IF EXISTS submissions_amount_ck;

ALTER TABLE public.submissions
  ADD CONSTRAINT submissions_amount_ck
  CHECK (
    amount > (0)::numeric
    AND amount NOT IN ('NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric)
  );

CREATE OR REPLACE FUNCTION public.jenjara_create_draft(
  p_title text,
  p_submission_type text,
  p_amount numeric,
  p_description text
)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_unit uuid;
  v_rule public.approval_rules%rowtype;
  v_id uuid;
  v_name text;
begin
  if v_uid is null or not private.is_active_user() then
    raise exception 'Authentication and active employee profile required' using errcode='42501';
  end if;
  if p_title is null or char_length(trim(p_title)) not between 4 and 140
     or p_description is null or char_length(trim(p_description)) not between 10 and 1000
     or p_amount is null
     or p_amount in ('NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric)
     or p_amount <= 0 then
    raise exception 'Invalid submission fields' using errcode='22023';
  end if;
  if p_submission_type is null or p_submission_type not in (
    'Pengadaan Barang','Pengadaan Perangkat','Kegiatan & Acara',
    'Perjalanan Dinas','Operasional & ATK','Lisensi & Layanan'
  ) then
    raise exception 'Unsupported submission type' using errcode='22023';
  end if;
  select p.unit_id, p.full_name into v_unit, v_name
  from public.profiles p where p.id=v_uid and p.is_active;
  if v_unit is null then
    raise exception 'Employee unit is not configured' using errcode='23514';
  end if;
  select r.* into v_rule
  from public.approval_rules r
  where r.is_active
    and r.effective_from <= now()
    and (r.effective_to is null or r.effective_to > now())
    and r.min_amount <= p_amount
    and (r.max_amount is null or p_amount < r.max_amount)
    and not r.is_demo_assumption
  order by r.effective_from desc, r.version desc
  limit 1;
  if not found then
    raise exception 'No active official approval rule covers this amount' using errcode='P0001';
  end if;
  if not exists (select 1 from public.approval_rule_steps st where st.rule_id=v_rule.id) then
    raise exception 'Approval rule has no steps' using errcode='23514';
  end if;
  insert into public.submissions(
    submission_number, applicant_id, unit_id, title, submission_type, amount,
    description, status, rule_id, rule_version, rule_name_snapshot
  ) values (
    'JEN-' || to_char(clock_timestamp(),'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)),
    v_uid, v_unit, trim(p_title), p_submission_type, p_amount,
    trim(p_description), 'Draft', v_rule.id, v_rule.version, v_rule.name
  ) returning id into v_id;
  insert into public.submission_timeline_events(
    submission_id,event_type,actor_display_name,actor_role_label,new_status,summary_note
  ) values (v_id,'CREATED',v_name,'Pemohon','Draft','Pengajuan dibuat sebagai draft.');
  insert into public.audit_logs(
    event_category,action,submission_id,submission_number_snapshot,submission_title_snapshot,
    actor_id,actor_name_snapshot,actor_role_snapshot,new_status,note
  ) values ('WORKFLOW','DRAFT_CREATED',v_id,
    (select submission_number from public.submissions where id=v_id),
    trim(p_title),v_uid,v_name,'applicant','Draft','Draft dibuat.');
  return v_id;
end;
$function$;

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
declare
  v_uid uuid := auth.uid();
  v_submission public.submissions%rowtype;
  v_object storage.objects%rowtype;
  v_attachment_id uuid;
  v_object_size text;
  v_object_mime text;
  v_filename text;
  v_existing_count integer;
  v_existing_bytes bigint;
  v_actor_name text;
begin
  if v_uid is null or not private.is_active_user() then
    raise exception 'Active authentication required' using errcode='42501';
  end if;

  if p_submission_id is null
     or p_storage_path is null
     or p_file_name is null
     or char_length(trim(p_file_name)) not between 1 and 255
     or p_size_bytes is null or p_size_bytes not between 1 and 10485760
     or p_mime_type is null or p_mime_type not in (
       'application/pdf',
       'image/jpeg',
       'image/png',
       'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
       'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
     ) then
    raise exception 'Invalid attachment metadata' using errcode='22023';
  end if;

  select * into v_submission
  from public.submissions
  where id = p_submission_id
  for update;

  if not found or v_submission.applicant_id <> v_uid or v_submission.status <> 'Draft' then
    raise exception 'Only the owner of an active draft may register attachments' using errcode='42501';
  end if;

  v_filename := storage.filename(p_storage_path);

  if p_storage_path !~ (
    '^' || v_submission.unit_id::text || '/' ||
    v_submission.id::text ||
    '/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}_[^/]+$'
  )
  or right(v_filename, char_length(p_file_name) + 1) <> '_' || p_file_name
  or left(v_filename, 36) !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{12}$' then
    raise exception 'Attachment path does not match the submission and file name' using errcode='22023';
  end if;

  select count(*), coalesce(sum(size_bytes),0)
  into v_existing_count, v_existing_bytes
  from public.submission_attachments
  where submission_id = p_submission_id
    and not is_demo_placeholder;

  if v_existing_count >= 10 then
    raise exception 'A submission may contain at most 10 attachments' using errcode='23514';
  end if;
  if v_existing_bytes + p_size_bytes > 52428800 then
    raise exception 'Total attachment size per submission may not exceed 50 MB' using errcode='23514';
  end if;

  select * into v_object
  from storage.objects
  where bucket_id = 'jenjara-attachments'
    and name = p_storage_path
  for share;

  if not found or (v_object.owner_id is distinct from v_uid::text and v_object.owner is distinct from v_uid) then
    raise exception 'Uploaded Storage object not found or not owned by the current user' using errcode='42501';
  end if;

  v_object_size := v_object.metadata->>'size';
  v_object_mime := coalesce(v_object.metadata->>'mimetype', v_object.metadata->>'contentType');

  if v_object_size is null
     or trim(v_object_size) = ''
     or v_object_size !~ '^[0-9]+$'
     or v_object_size::bigint <> p_size_bytes then
    raise exception 'File size does not match Storage metadata' using errcode='22023';
  end if;
  if v_object_mime is null
     or trim(v_object_mime) = ''
     or v_object_mime <> p_mime_type then
    raise exception 'MIME type does not match Storage metadata' using errcode='22023';
  end if;

  insert into public.submission_attachments(
    submission_id, storage_bucket, storage_path, file_name,
    size_bytes, mime_type, uploaded_by, is_demo_placeholder
  ) values (
    p_submission_id, 'jenjara-attachments', p_storage_path, trim(p_file_name),
    p_size_bytes, p_mime_type, v_uid, false
  )
  returning id into v_attachment_id;

  select p.full_name into v_actor_name
  from public.profiles p
  where p.id = v_uid;

  insert into public.audit_logs(
    event_category, action, submission_id, submission_number_snapshot,
    submission_title_snapshot, actor_id, actor_name_snapshot,
    actor_role_snapshot, old_status, new_status, note, metadata
  ) values (
    'ATTACHMENT', 'ATTACHMENT_REGISTERED', v_submission.id,
    v_submission.submission_number, v_submission.title, v_uid,
    coalesce(v_actor_name, 'Pemohon'), 'applicant',
    v_submission.status, v_submission.status,
    'Lampiran didaftarkan: ' || trim(p_file_name),
    jsonb_build_object(
      'attachment_id', v_attachment_id,
      'storage_path', p_storage_path,
      'file_name', trim(p_file_name),
      'size_bytes', p_size_bytes,
      'mime_type', p_mime_type
    )
  );

  return v_attachment_id;
end;
$function$;
