CREATE OR REPLACE FUNCTION public.jenjara_create_delegation(
  p_delegate_id uuid,
  p_role text,
  p_unit_id uuid,
  p_reason text,
  p_valid_from timestamptz,
  p_valid_until timestamptz
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_id uuid;
  v_name text;
BEGIN
  IF v_uid IS NULL OR NOT private.is_active_user() THEN
    RAISE EXCEPTION 'Active authentication required' USING errcode = '42501';
  END IF;

  IF p_delegate_id IS NULL OR p_delegate_id = v_uid THEN
    RAISE EXCEPTION 'Invalid delegate' USING errcode = '22023';
  END IF;

  IF p_role IS NULL OR p_role NOT IN ('kepala_unit', 'manajer', 'direktur', 'executive_authority') THEN
    RAISE EXCEPTION 'Role cannot be delegated' USING errcode = '22023';
  END IF;

  IF (p_role = 'kepala_unit' AND p_unit_id IS NULL)
     OR (p_role <> 'kepala_unit' AND p_unit_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Unit scope is required only for kepala_unit delegation' USING errcode = '22023';
  END IF;

  IF p_reason IS NULL OR char_length(trim(p_reason)) NOT BETWEEN 10 AND 500 THEN
    RAISE EXCEPTION 'Reason must contain 10-500 characters' USING errcode = '22023';
  END IF;

  IF p_valid_from IS NULL OR p_valid_until IS NULL
     OR p_valid_from < now() - interval '5 minutes'
     OR p_valid_until <= p_valid_from
     OR p_valid_until > p_valid_from + interval '90 days' THEN
    RAISE EXCEPTION 'Delegation validity must be future-dated and at most 90 days' USING errcode = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.role_assignments ra
    JOIN public.profiles pr ON pr.id = ra.user_id AND pr.is_active
    WHERE ra.user_id = v_uid
      AND ra.role = p_role
      AND ra.is_active
      AND ra.revoked_at IS NULL
      AND (p_role <> 'kepala_unit' OR ra.unit_id = p_unit_id)
  ) THEN
    RAISE EXCEPTION 'Delegator does not hold the requested active role' USING errcode = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.role_assignments ra
    JOIN public.profiles pr ON pr.id = ra.user_id AND pr.is_active
    WHERE ra.user_id = p_delegate_id
      AND ra.role = p_role
      AND ra.is_active
      AND ra.revoked_at IS NULL
      AND (p_role <> 'kepala_unit' OR ra.unit_id = p_unit_id)
  ) THEN
    RAISE EXCEPTION 'Delegate must hold the same active role and scope' USING errcode = '42501';
  END IF;

  -- Serialize creation for the same delegator, role, and scope to prevent concurrent overlaps.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      v_uid::text || ':' || p_role || ':' || coalesce(p_unit_id::text, '<NULL>'),
      0
    )
  );

  IF EXISTS (
    SELECT 1
    FROM public.authority_delegations d
    WHERE d.delegator_id = v_uid
      AND d.role = p_role
      AND d.status = 'ACTIVE'
      AND d.valid_from < p_valid_until
      AND p_valid_from < d.valid_until
      AND d.unit_id IS NOT DISTINCT FROM p_unit_id
  ) THEN
    RAISE EXCEPTION 'Overlapping active delegation exists' USING errcode = '23505';
  END IF;

  SELECT full_name INTO v_name
  FROM public.profiles
  WHERE id = v_uid;

  INSERT INTO public.authority_delegations(
    delegator_id, delegate_id, role, unit_id, reason,
    valid_from, valid_until, created_by
  )
  VALUES (
    v_uid, p_delegate_id, p_role, p_unit_id, trim(p_reason),
    p_valid_from, p_valid_until, v_uid
  )
  RETURNING id INTO v_id;

  INSERT INTO public.audit_logs(
    event_category, action, actor_id, actor_name_snapshot,
    actor_role_snapshot, note, metadata
  )
  VALUES (
    'DELEGATION', 'DELEGATION_CREATED', v_uid, v_name, p_role, trim(p_reason),
    jsonb_build_object(
      'delegation_id', v_id,
      'delegate_id', p_delegate_id,
      'valid_from', p_valid_from,
      'valid_until', p_valid_until
    )
  );

  RETURN v_id;
END
$function$;
