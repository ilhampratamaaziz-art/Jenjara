CREATE OR REPLACE FUNCTION public.jenjara_decide_break_glass(
  p_session_id uuid,
  p_decision text,
  p_duration_minutes integer DEFAULT 60,
  p_note text DEFAULT NULL::text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_bg public.break_glass_sessions%rowtype;
  v_role text;
BEGIN
  IF v_uid IS NULL OR NOT private.is_active_user() THEN
    RAISE EXCEPTION 'Active authentication required' USING errcode = '42501';
  END IF;

  IF p_decision IS NULL OR p_decision NOT IN ('APPROVE', 'REJECT') THEN
    RAISE EXCEPTION 'Decision must be APPROVE or REJECT' USING errcode = '22023';
  END IF;

  IF p_decision = 'APPROVE'
     AND (p_duration_minutes IS NULL OR p_duration_minutes NOT BETWEEN 1 AND 240) THEN
    RAISE EXCEPTION 'Access duration must be 1-240 minutes' USING errcode = '22023';
  END IF;

  SELECT ra.role INTO v_role
  FROM public.role_assignments ra
  JOIN public.profiles pr ON pr.id = ra.user_id AND pr.is_active
  WHERE ra.user_id = v_uid
    AND ra.is_active
    AND ra.revoked_at IS NULL
    AND ra.role IN ('direktur', 'executive_authority', 'compliance_auditor')
  ORDER BY CASE ra.role
    WHEN 'compliance_auditor' THEN 1
    WHEN 'executive_authority' THEN 2
    ELSE 3
  END
  LIMIT 1;

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Independent privileged reviewer role required' USING errcode = '42501';
  END IF;

  SELECT * INTO v_bg
  FROM public.break_glass_sessions
  WHERE id = p_session_id
  FOR UPDATE;

  IF NOT FOUND OR v_bg.status <> 'PENDING' OR v_bg.requester_id = v_uid THEN
    RAISE EXCEPTION 'Pending request not found or self-approval prohibited' USING errcode = '42501';
  END IF;

  IF p_decision = 'REJECT' THEN
    UPDATE public.break_glass_sessions
    SET status = 'REJECTED', rejected_by = v_uid
    WHERE id = v_bg.id;
  ELSE
    UPDATE public.break_glass_sessions
    SET status = 'ACTIVE',
        approved_by = v_uid,
        valid_from = now(),
        expires_at = now() + make_interval(mins => p_duration_minutes)
    WHERE id = v_bg.id;
  END IF;

  INSERT INTO public.audit_logs(
    event_category, action, actor_id, actor_name_snapshot,
    actor_role_snapshot, note, metadata
  ) VALUES (
    'BREAK_GLASS',
    CASE WHEN p_decision = 'APPROVE'
      THEN 'BREAK_GLASS_APPROVED'
      ELSE 'BREAK_GLASS_REJECTED'
    END,
    v_uid,
    (SELECT full_name FROM public.profiles WHERE id = v_uid),
    v_role,
    coalesce(p_note, ''),
    jsonb_build_object(
      'session_id', v_bg.id,
      'duration_minutes',
      CASE WHEN p_decision = 'APPROVE' THEN p_duration_minutes ELSE NULL END
    )
  );
END
$function$;

CREATE OR REPLACE FUNCTION public.jenjara_decide_rule_change_request(
  p_request_id uuid,
  p_decision text,
  p_decision_note text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_req public.rule_change_requests%rowtype;
  v_payload jsonb;
  v_rule_id uuid;
  v_step jsonb;
begin
  if v_uid is null
     or not private.is_active_user()
     or not private.has_active_role('business_policy_admin', null, 'CHECKER') then
    raise exception 'Active business policy CHECKER role required' using errcode = '42501';
  end if;

  if p_decision IS NULL
     or p_decision NOT IN ('APPROVE', 'REJECT')
     or char_length(trim(coalesce(p_decision_note, ''))) < 5 then
    raise exception 'Decision and note (5+ characters) required' using errcode = '22023';
  end if;

  select * into v_req
  from public.rule_change_requests
  where id = p_request_id
  for update;

  if not found or v_req.status <> 'PENDING_CHECKER' then
    raise exception 'Pending rule change request not found' using errcode = 'P0002';
  end if;

  if v_req.maker_id = v_uid then
    raise exception 'Maker cannot approve own rule change' using errcode = '42501';
  end if;

  update public.rule_change_requests
  set checker_id = v_uid,
      decided_at = now(),
      decision_note = trim(p_decision_note),
      status = case when p_decision = 'APPROVE' then 'APPROVED' else 'REJECTED' end
  where id = v_req.id;

  if p_decision = 'APPROVE' then
    v_payload := v_req.proposed_payload;

    insert into public.approval_rules(
      rule_code, version, name, description, min_amount, max_amount,
      is_active, is_demo_assumption, effective_from, source_change_request_id, created_by
    ) values (
      v_req.target_rule_code, v_req.proposed_version,
      trim(v_payload->>'name'), trim(v_payload->>'description'),
      (v_payload->>'min_amount')::numeric,
      case
        when v_payload->'max_amount' is null or v_payload->'max_amount' = 'null'::jsonb
        then null
        else (v_payload->>'max_amount')::numeric
      end,
      true, false, v_req.effective_from, v_req.id, v_uid
    ) returning id into v_rule_id;

    for v_step in select value from jsonb_array_elements(v_payload->'steps')
    loop
      insert into public.approval_rule_steps(
        rule_id, step_order, approver_level, role_label, subtitle, default_approver_id
      ) values (
        v_rule_id,
        (v_step->>'step_order')::integer,
        v_step->>'approver_level',
        trim(v_step->>'role_label'),
        trim(v_step->>'subtitle'),
        case
          when v_step->'default_approver_id' is null or v_step->'default_approver_id' = 'null'::jsonb
          then null
          else (v_step->>'default_approver_id')::uuid
        end
      );
    end loop;
  end if;

  insert into public.audit_logs(
    event_category, action, actor_id, actor_name_snapshot,
    actor_role_snapshot, note, metadata
  ) values (
    'RULE_GOVERNANCE',
    case when p_decision = 'APPROVE'
      then 'APPROVAL_RULE_CHANGE_APPROVED'
      else 'APPROVAL_RULE_CHANGE_REJECTED'
    end,
    v_uid,
    (select full_name from public.profiles where id = v_uid),
    'business_policy_admin',
    trim(p_decision_note),
    jsonb_build_object('request_id', v_req.id, 'rule_id', v_rule_id, 'maker_id', v_req.maker_id)
  );

  return jsonb_build_object(
    'request_id', v_req.id,
    'decision', p_decision,
    'rule_id', v_rule_id,
    'status', case when p_decision = 'APPROVE' then 'APPROVED' else 'REJECTED' end
  );
end;
$function$;
