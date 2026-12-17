CREATE OR REPLACE FUNCTION public.jenjara_create_delegation(
  p_delegate_id uuid, p_role text, p_unit_id uuid, p_reason text,
  p_valid_from timestamptz, p_valid_until timestamptz
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_uid uuid := auth.uid(); v_id uuid; v_name text;
BEGIN
  IF v_uid IS NULL OR NOT private.is_active_user() THEN
    RAISE EXCEPTION 'Active authentication required' USING errcode='42501';
  END IF;
  IF p_delegate_id IS NULL OR p_delegate_id=v_uid THEN
    RAISE EXCEPTION 'Invalid delegate' USING errcode='22023';
  END IF;
  IF p_role NOT IN ('kepala_unit','manajer','direktur','executive_authority') THEN
    RAISE EXCEPTION 'Role cannot be delegated' USING errcode='22023';
  END IF;
  IF p_reason IS NULL OR char_length(trim(p_reason)) NOT BETWEEN 10 AND 500 THEN
    RAISE EXCEPTION 'Reason must contain 10-500 characters' USING errcode='22023';
  END IF;
  IF p_valid_from IS NULL OR p_valid_until IS NULL
     OR p_valid_from < now()-interval '5 minutes'
     OR p_valid_until <= p_valid_from
     OR p_valid_until > p_valid_from+interval '90 days' THEN
    RAISE EXCEPTION 'Delegation validity must be future-dated and at most 90 days' USING errcode='22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.role_assignments ra
    JOIN public.profiles pr ON pr.id=ra.user_id AND pr.is_active
    WHERE ra.user_id=v_uid AND ra.role=p_role
      AND ra.is_active AND ra.revoked_at IS NULL
      AND (p_role<>'kepala_unit' OR ra.unit_id=p_unit_id)
  ) THEN
    RAISE EXCEPTION 'Delegator does not hold the requested active role' USING errcode='42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.role_assignments ra
    JOIN public.profiles pr ON pr.id=ra.user_id AND pr.is_active
    WHERE ra.user_id=p_delegate_id AND ra.role=p_role
      AND ra.is_active AND ra.revoked_at IS NULL
      AND (p_role<>'kepala_unit' OR ra.unit_id=p_unit_id)
  ) THEN
    RAISE EXCEPTION 'Delegate must hold the same active role and scope' USING errcode='42501';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.authority_delegations d
    WHERE d.delegator_id=v_uid AND d.role=p_role AND d.status='ACTIVE'
      AND tstzrange(d.valid_from,d.valid_until,'[)') && tstzrange(p_valid_from,p_valid_until,'[)')
      AND d.unit_id IS NOT DISTINCT FROM p_unit_id
  ) THEN
    RAISE EXCEPTION 'Overlapping active delegation exists' USING errcode='23505';
  END IF;
  SELECT full_name INTO v_name FROM public.profiles WHERE id=v_uid;
  INSERT INTO public.authority_delegations(
    delegator_id,delegate_id,role,unit_id,reason,valid_from,valid_until,created_by
  ) VALUES(v_uid,p_delegate_id,p_role,p_unit_id,trim(p_reason),p_valid_from,p_valid_until,v_uid)
  RETURNING id INTO v_id;
  INSERT INTO public.audit_logs(
    event_category,action,actor_id,actor_name_snapshot,actor_role_snapshot,note,metadata
  ) VALUES(
    'DELEGATION','DELEGATION_CREATED',v_uid,v_name,p_role,trim(p_reason),
    jsonb_build_object('delegation_id',v_id,'delegate_id',p_delegate_id,
      'valid_from',p_valid_from,'valid_until',p_valid_until)
  );
  RETURN v_id;
END
$function$;

CREATE OR REPLACE FUNCTION public.jenjara_decide_break_glass(
  p_session_id uuid, p_decision text, p_duration_minutes integer DEFAULT 60,
  p_note text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_uid uuid:=auth.uid(); v_bg public.break_glass_sessions%rowtype; v_role text;
BEGIN
  IF v_uid IS NULL OR NOT private.is_active_user() THEN
    RAISE EXCEPTION 'Active authentication required' USING errcode='42501';
  END IF;
  IF p_decision NOT IN ('APPROVE','REJECT') THEN
    RAISE EXCEPTION 'Decision must be APPROVE or REJECT' USING errcode='22023';
  END IF;
  IF p_decision='APPROVE' AND (p_duration_minutes IS NULL OR p_duration_minutes NOT BETWEEN 1 AND 240) THEN
    RAISE EXCEPTION 'Access duration must be 1-240 minutes' USING errcode='22023';
  END IF;
  SELECT ra.role INTO v_role
  FROM public.role_assignments ra
  JOIN public.profiles pr ON pr.id=ra.user_id AND pr.is_active
  WHERE ra.user_id=v_uid AND ra.is_active AND ra.revoked_at IS NULL
    AND ra.role IN ('direktur','executive_authority','compliance_auditor')
  ORDER BY CASE ra.role WHEN 'compliance_auditor' THEN 1
    WHEN 'executive_authority' THEN 2 ELSE 3 END
  LIMIT 1;
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Independent privileged reviewer role required' USING errcode='42501';
  END IF;
  SELECT * INTO v_bg FROM public.break_glass_sessions WHERE id=p_session_id FOR UPDATE;
  IF NOT FOUND OR v_bg.status<>'PENDING' OR v_bg.requester_id=v_uid THEN
    RAISE EXCEPTION 'Pending request not found or self-approval prohibited' USING errcode='42501';
  END IF;
  IF p_decision='REJECT' THEN
    UPDATE public.break_glass_sessions SET status='REJECTED',rejected_by=v_uid WHERE id=v_bg.id;
  ELSE
    UPDATE public.break_glass_sessions SET status='ACTIVE',approved_by=v_uid,
      valid_from=now(),expires_at=now()+make_interval(mins=>p_duration_minutes)
    WHERE id=v_bg.id;
  END IF;
  INSERT INTO public.audit_logs(
    event_category,action,actor_id,actor_name_snapshot,actor_role_snapshot,note,metadata
  ) VALUES(
    'BREAK_GLASS',
    CASE WHEN p_decision='APPROVE' THEN 'BREAK_GLASS_APPROVED' ELSE 'BREAK_GLASS_REJECTED' END,
    v_uid,(SELECT full_name FROM public.profiles WHERE id=v_uid),v_role,coalesce(p_note,''),
    jsonb_build_object('session_id',v_bg.id,
      'duration_minutes',CASE WHEN p_decision='APPROVE' THEN p_duration_minutes ELSE NULL END)
  );
END
$function$;

CREATE OR REPLACE FUNCTION public.jenjara_submit_submission(p_submission_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid:=auth.uid();
  v_sub public.submissions%rowtype;
  v_step record;
  v_approver uuid;
  v_approver_name text;
  v_first integer;
  v_missing boolean:=false;
  v_count integer:=0;
BEGIN
  IF v_uid IS NULL OR NOT private.is_active_user() THEN
    RAISE EXCEPTION 'Authentication and active employee profile required' USING errcode='42501';
  END IF;
  SELECT * INTO v_sub FROM public.submissions
  WHERE id=p_submission_id AND applicant_id=v_uid FOR UPDATE;
  IF NOT FOUND OR v_sub.status<>'Draft' THEN
    RAISE EXCEPTION 'Draft not found or not editable' USING errcode='42501';
  END IF;
  IF NOT EXISTS(
    SELECT 1 FROM public.approval_rules r WHERE r.id=v_sub.rule_id
      AND r.is_active AND r.effective_from<=now()
      AND (r.effective_to IS NULL OR r.effective_to>now())
  ) THEN
    RAISE EXCEPTION 'Approval rule is no longer active' USING errcode='23514';
  END IF;
  DELETE FROM public.submission_approvals WHERE submission_id=v_sub.id;
  FOR v_step IN
    SELECT st.* FROM public.approval_rule_steps st
    WHERE st.rule_id=v_sub.rule_id ORDER BY st.step_order
  LOOP
    v_approver:=NULL; v_approver_name:=NULL;
    IF v_step.default_approver_id IS NOT NULL AND EXISTS(
      SELECT 1 FROM public.role_assignments ra
      JOIN public.profiles p ON p.id=ra.user_id AND p.is_active
      WHERE ra.user_id=v_step.default_approver_id
        AND ra.role=v_step.approver_level
        AND ra.is_active AND ra.revoked_at IS NULL
        AND (v_step.approver_level<>'kepala_unit' OR ra.unit_id=v_sub.unit_id)
    ) THEN
      v_approver:=v_step.default_approver_id;
    ELSE
      SELECT ra.user_id INTO v_approver
      FROM public.role_assignments ra
      JOIN public.profiles p ON p.id=ra.user_id AND p.is_active
      WHERE ra.role=v_step.approver_level
        AND ra.is_active AND ra.revoked_at IS NULL
        AND (v_step.approver_level<>'kepala_unit' OR ra.unit_id=v_sub.unit_id)
      ORDER BY ra.created_at ASC LIMIT 1;
    END IF;
    IF v_approver=v_sub.applicant_id THEN v_approver:=NULL; END IF;
    IF v_approver IS NULL THEN
      v_missing:=true;
    ELSE
      SELECT full_name INTO v_approver_name FROM public.profiles WHERE id=v_approver;
    END IF;
    IF v_first IS NULL AND v_approver IS NOT NULL THEN v_first:=v_step.step_order; END IF;
    INSERT INTO public.submission_approvals(
      submission_id,step_order,approver_level,role_label_snapshot,subtitle_snapshot,
      assigned_approver_id,assigned_approver_name_snapshot,status
    ) VALUES(
      v_sub.id,v_step.step_order,v_step.approver_level,v_step.role_label,v_step.subtitle,
      v_approver,coalesce(v_approver_name,'Belum ditetapkan'),'Waiting'
    );
    v_count:=v_count+1;
  END LOOP;
  IF v_count=0 THEN RAISE EXCEPTION 'Approval route is empty' USING errcode='23514'; END IF;
  IF v_missing OR v_first IS NULL THEN
    UPDATE public.submissions SET status='On Hold',current_step_order=NULL,
      hold_reason='Approver belum lengkap atau pemohon berada pada jalur persetujuan.',
      submitted_at=now(),updated_at=now() WHERE id=v_sub.id;
    INSERT INTO public.administrative_escalations(
      submission_id,blocked_step_order,reason_code,reason_detail
    ) VALUES(v_sub.id,NULL,'NO_ACTIVE_APPROVER',
      'Satu atau lebih tahapan belum memiliki approver aktif yang valid.');
    INSERT INTO public.submission_timeline_events(
      submission_id,event_type,actor_display_name,actor_role_label,old_status,new_status,summary_note
    ) VALUES(v_sub.id,'ON_HOLD',(SELECT full_name FROM public.profiles WHERE id=v_uid),
      'Pemohon','Draft','On Hold','Pengajuan tertahan karena konfigurasi approver belum lengkap.');
    RETURN jsonb_build_object('submission_id',v_sub.id,'status','On Hold');
  END IF;
  UPDATE public.submission_approvals SET status='Current'
    WHERE submission_id=v_sub.id AND step_order=v_first;
  UPDATE public.submissions SET status='In Review',current_step_order=v_first,
    submitted_at=now(),updated_at=now() WHERE id=v_sub.id;
  INSERT INTO public.submission_timeline_events(
    submission_id,event_type,actor_display_name,actor_role_label,old_status,new_status,summary_note
  ) VALUES(v_sub.id,'SUBMITTED',(SELECT full_name FROM public.profiles WHERE id=v_uid),
    'Pemohon','Draft','In Review','Pengajuan dikirim untuk proses persetujuan.');
  INSERT INTO public.audit_logs(
    event_category,action,submission_id,submission_number_snapshot,submission_title_snapshot,
    actor_id,actor_name_snapshot,actor_role_snapshot,old_status,new_status,note
  ) VALUES('WORKFLOW','SUBMITTED',v_sub.id,v_sub.submission_number,v_sub.title,
    v_uid,(SELECT full_name FROM public.profiles WHERE id=v_uid),'applicant',
    'Draft','In Review','Pengajuan dikirim.');
  RETURN jsonb_build_object('submission_id',v_sub.id,'status','In Review','current_step',v_first);
END
$function$;

CREATE OR REPLACE FUNCTION public.jenjara_process_break_glass_lifecycle()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_uid uuid:=auth.uid(); v_expired integer:=0; v_overdue integer:=0;
BEGIN
  IF v_uid IS NULL OR NOT private.is_active_user()
     OR NOT private.has_active_role('compliance_auditor') THEN
    RAISE EXCEPTION 'Compliance auditor role required' USING errcode='42501';
  END IF;
  UPDATE public.break_glass_sessions
  SET status='EXPIRED',session_ended_at=expires_at,
      review_due_at=expires_at+interval '24 hours',
      post_review_status='PENDING_REVIEW'
  WHERE status='ACTIVE' AND expires_at<=now();
  GET DIAGNOSTICS v_expired=ROW_COUNT;
  UPDATE public.break_glass_sessions b
  SET post_review_status='OVERDUE',overdue_marked_at=now(),
      escalated_to_user_id=(
        SELECT p.id FROM public.profiles p
        JOIN public.role_assignments ra ON ra.user_id=p.id
        WHERE p.is_active AND ra.is_active AND ra.revoked_at IS NULL
          AND ra.role IN ('direktur','executive_authority')
          AND p.id<>b.requester_id AND p.id IS DISTINCT FROM b.approved_by
        ORDER BY CASE ra.role WHEN 'executive_authority' THEN 1 ELSE 2 END,ra.created_at
        LIMIT 1
      )
  WHERE b.status IN ('EXPIRED','REVOKED')
    AND b.post_review_status='PENDING_REVIEW'
    AND b.review_due_at<now()
    AND EXISTS(
      SELECT 1 FROM public.profiles p
      JOIN public.role_assignments ra ON ra.user_id=p.id
      WHERE p.is_active AND ra.is_active AND ra.revoked_at IS NULL
        AND ra.role IN ('direktur','executive_authority')
        AND p.id<>b.requester_id AND p.id IS DISTINCT FROM b.approved_by
    );
  GET DIAGNOSTICS v_overdue=ROW_COUNT;
  INSERT INTO public.audit_logs(
    event_category,action,actor_id,actor_name_snapshot,actor_role_snapshot,note,metadata
  ) VALUES(
    'BREAK_GLASS','BREAK_GLASS_LIFECYCLE_PROCESSED',v_uid,
    (SELECT full_name FROM public.profiles WHERE id=v_uid),
    'compliance_auditor','Break-Glass lifecycle sweep',
    jsonb_build_object('expired_count',v_expired,'overdue_count',v_overdue)
  );
  RETURN jsonb_build_object('expired',v_expired,'overdue',v_overdue);
END
$function$;
