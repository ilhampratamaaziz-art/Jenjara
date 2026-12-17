CREATE OR REPLACE FUNCTION public.jenjara_decide_submission(p_approval_id uuid, p_decision text, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_uid uuid:=auth.uid();
 v_ap public.submission_approvals%rowtype;
 v_sub public.submissions%rowtype;
 v_next public.submission_approvals%rowtype;
 v_name text;
 v_role text;
 v_delegation uuid;
begin
 if v_uid is null or not private.is_active_user() then
   raise exception 'Active authentication required' using errcode='42501';
 end if;
 if p_decision is null or p_decision not in ('APPROVED','REJECTED') then
   raise exception 'Invalid decision' using errcode='22023';
 end if;
 if p_decision='REJECTED' and char_length(trim(coalesce(p_note,'')))<5 then
   raise exception 'Rejection reason required' using errcode='22023';
 end if;

 select * into v_ap from public.submission_approvals
 where id=p_approval_id for update;
 if not found or v_ap.status<>'Current' then
   raise exception 'Current approval not found' using errcode='42501';
 end if;
 select * into v_sub from public.submissions
 where id=v_ap.submission_id for update;
 if not found or v_sub.status<>'In Review'
    or v_sub.current_step_order<>v_ap.step_order then
   raise exception 'Submission is not awaiting this step' using errcode='23514';
 end if;
 if v_sub.applicant_id=v_uid then
   raise exception 'Self-approval prohibited' using errcode='42501';
 end if;

 if v_ap.assigned_approver_id=v_uid then
   if not exists(
     select 1 from public.role_assignments ra
     where ra.user_id=v_uid and ra.role=v_ap.approver_level
       and ra.is_active and ra.revoked_at is null
       and (ra.role<>'kepala_unit' or ra.unit_id=v_sub.unit_id)
   ) then
     raise exception 'Approver role inactive or out of scope' using errcode='42501';
   end if;
 else
   select d.id into v_delegation
   from public.authority_delegations d
   join public.profiles dp on dp.id=d.delegate_id and dp.is_active
   join public.profiles gp on gp.id=d.delegator_id and gp.is_active
   join public.role_assignments dra on dra.user_id=d.delegate_id
     and dra.role=d.role and dra.is_active and dra.revoked_at is null
   join public.role_assignments gra on gra.user_id=d.delegator_id
     and gra.role=d.role and gra.is_active and gra.revoked_at is null
   where d.delegate_id=v_uid
     and d.delegator_id=v_ap.assigned_approver_id
     and d.role=v_ap.approver_level and d.status='ACTIVE'
     and d.valid_from<=now() and d.valid_until>now()
     and (d.role<>'kepala_unit' or (
       d.unit_id=v_sub.unit_id and dra.unit_id=v_sub.unit_id and gra.unit_id=v_sub.unit_id
     ))
     and d.delegate_id<>v_sub.applicant_id
   for update of d;
   if v_delegation is null then
     raise exception 'No valid delegation or active role for this approval' using errcode='42501';
   end if;
 end if;

 select full_name into v_name from public.profiles where id=v_uid;
 v_role:=v_ap.approver_level;
 update public.submission_approvals
 set status=case when p_decision='APPROVED' then 'Approved' else 'Rejected' end,
     decided_by=v_uid,decided_at=now(),
     decision_note=nullif(trim(coalesce(p_note,'')),''),
     delegation_id=v_delegation
 where id=v_ap.id;

 if p_decision='REJECTED' then
   update public.submission_approvals set status='Skipped'
   where submission_id=v_sub.id and step_order>v_ap.step_order and status in ('Waiting','Current');
   update public.submissions
   set status='Rejected',current_step_order=null,hold_reason=null,
       completed_at=now(),updated_at=now()
   where id=v_sub.id;
   insert into public.submission_timeline_events(
     submission_id,event_type,actor_display_name,actor_role_label,
     old_status,new_status,summary_note
   ) values(v_sub.id,'REJECTED',v_name,v_role,'In Review','Rejected',trim(p_note));
 else
   select * into v_next from public.submission_approvals
   where submission_id=v_sub.id and step_order>v_ap.step_order
   order by step_order limit 1 for update;

   if not found then
     update public.submissions
     set status='Approved',current_step_order=null,hold_reason=null,
         completed_at=now(),updated_at=now()
     where id=v_sub.id;
     insert into public.submission_timeline_events(
       submission_id,event_type,actor_display_name,actor_role_label,
       old_status,new_status,summary_note
     ) values(v_sub.id,'APPROVED_FINAL',v_name,v_role,'In Review','Approved',
       'Seluruh tahapan persetujuan selesai.');
   elsif v_next.assigned_approver_id is null
      or v_next.assigned_approver_id=v_sub.applicant_id
      or not exists(
        select 1 from public.role_assignments ra
        join public.profiles pr on pr.id=ra.user_id and pr.is_active
        where ra.user_id=v_next.assigned_approver_id
          and ra.role=v_next.approver_level
          and ra.is_active and ra.revoked_at is null
          and (ra.role<>'kepala_unit' or ra.unit_id=v_sub.unit_id)
      ) then
     update public.submissions
     set status='On Hold',current_step_order=null,
         hold_reason='Approver tahap berikutnya tidak valid.',
         updated_at=now()
     where id=v_sub.id;
     insert into public.administrative_escalations(
       submission_id,blocked_step_order,reason_code,reason_detail
     ) values(
       v_sub.id,v_next.step_order,'NO_ACTIVE_APPROVER',
       'Approver untuk tahapan berikutnya tidak valid atau sudah tidak aktif.'
     );
     insert into public.submission_timeline_events(
       submission_id,event_type,actor_display_name,actor_role_label,
       old_status,new_status,summary_note
     ) values(v_sub.id,'ON_HOLD',v_name,v_role,'In Review','On Hold',
       'Tahapan berikutnya tertahan karena approver tidak valid.');
   else
     update public.submission_approvals set status='Current'
     where id=v_next.id;
     update public.submissions
     set status='In Review',current_step_order=v_next.step_order,updated_at=now()
     where id=v_sub.id;
     insert into public.submission_timeline_events(
       submission_id,event_type,actor_display_name,actor_role_label,
       old_status,new_status,summary_note
     ) values(v_sub.id,'APPROVED_STEP',v_name,v_role,'In Review','In Review',
       'Tahapan disetujui dan diteruskan.');
   end if;
 end if;

 insert into public.audit_logs(
   event_category,action,submission_id,submission_number_snapshot,
   submission_title_snapshot,actor_id,actor_name_snapshot,
   actor_role_snapshot,old_status,new_status,note,metadata
 ) values(
   'WORKFLOW',p_decision,v_sub.id,v_sub.submission_number,v_sub.title,
   v_uid,v_name,v_role,'In Review',
   (select status from public.submissions where id=v_sub.id),
   coalesce(p_note,''),
   jsonb_build_object(
     'assigned_principal_id',v_ap.assigned_approver_id,
     'delegation_id',v_delegation
   )
 );
 return jsonb_build_object(
   'submission_id',v_sub.id,'decision',p_decision,
   'status',(select status from public.submissions where id=v_sub.id)
 );
end;
$function$;
