create or replace function public.jenjara_end_break_glass(p_session_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_bg public.break_glass_sessions%rowtype;
  v_actor_role text;
  v_is_privileged boolean := false;
begin
  if v_uid is null or not private.is_active_user() then
    raise exception 'Active authentication required' using errcode='42501';
  end if;

  if char_length(trim(coalesce(p_reason,''))) < 5 then
    raise exception 'End reason required' using errcode='22023';
  end if;

  select * into v_bg
  from public.break_glass_sessions
  where id = p_session_id
  for update;

  if not found or v_bg.status <> 'ACTIVE' then
    raise exception 'Active session not found' using errcode='42501';
  end if;

  if v_bg.requester_id = v_uid then
    v_actor_role := 'requester';
  else
    select ra.role into v_actor_role
    from public.role_assignments ra
    where ra.user_id = v_uid
      and ra.is_active = true
      and (ra.revoked_at is null)
      and ra.role in ('compliance_auditor','direktur','executive_authority')
    order by case ra.role
      when 'compliance_auditor' then 1
      when 'executive_authority' then 2
      when 'direktur' then 3
      else 4
    end
    limit 1;

    v_is_privileged := v_actor_role is not null;

    if not v_is_privileged then
      raise exception 'Only requester or compliance/executive authority may revoke an active session' using errcode='42501';
    end if;
  end if;

  update public.break_glass_sessions
  set status = 'REVOKED',
      revoked_by = v_uid,
      revoked_at = now(),
      session_ended_at = now(),
      review_due_at = now() + interval '24 hours',
      post_review_status = 'PENDING_REVIEW'
  where id = v_bg.id;

  insert into public.audit_logs(
    event_category, action, actor_id, actor_name_snapshot,
    actor_role_snapshot, note, metadata
  )
  values(
    'BREAK_GLASS', 'BREAK_GLASS_ENDED', v_uid,
    (select p.full_name from public.profiles p where p.id = v_uid),
    v_actor_role, trim(p_reason),
    jsonb_build_object(
      'session_id', v_bg.id,
      'requester_id', v_bg.requester_id,
      'revoked_by_privileged_actor', v_is_privileged
    )
  );
end
$function$;

revoke all on function public.jenjara_end_break_glass(uuid,text) from public, anon;
grant execute on function public.jenjara_end_break_glass(uuid,text) to authenticated, service_role;
