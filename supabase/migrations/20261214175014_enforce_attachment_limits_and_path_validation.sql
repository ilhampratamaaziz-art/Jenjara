create or replace function public.jenjara_register_attachment(
  p_submission_id uuid,
  p_storage_path text,
  p_file_name text,
  p_size_bytes bigint,
  p_mime_type text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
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
begin
  if v_uid is null or not private.is_active_user() then
    raise exception 'Active authentication required' using errcode='42501';
  end if;

  if p_submission_id is null
     or p_storage_path is null
     or p_file_name is null
     or char_length(trim(p_file_name)) not between 1 and 255
     or p_size_bytes is null or p_size_bytes not between 1 and 10485760
     or p_mime_type not in (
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
  or left(v_filename, 36) !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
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

  if v_object_size !~ '^[0-9]+$' or v_object_size::bigint <> p_size_bytes then
    raise exception 'File size does not match Storage metadata' using errcode='22023';
  end if;
  if v_object_mime is not null and v_object_mime <> p_mime_type then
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

  return v_attachment_id;
end;
$function$;

alter function public.jenjara_register_attachment(uuid,text,text,bigint,text) owner to postgres;
revoke all on function public.jenjara_register_attachment(uuid,text,text,bigint,text) from public, anon, authenticated, service_role;
grant execute on function public.jenjara_register_attachment(uuid,text,text,bigint,text) to authenticated;
