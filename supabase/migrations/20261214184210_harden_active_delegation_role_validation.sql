CREATE OR REPLACE FUNCTION private.has_active_delegation(
  p_role text,
  p_unit_id uuid,
  p_applicant_id uuid,
  p_delegator_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT
    p_applicant_id IS NOT NULL
    AND p_delegator_id IS NOT NULL
    AND p_applicant_id <> (SELECT auth.uid())
    AND p_delegator_id <> p_applicant_id
    AND EXISTS (
      SELECT 1
      FROM public.authority_delegations d
      JOIN public.profiles delegate_profile
        ON delegate_profile.id = d.delegate_id
       AND delegate_profile.is_active = true
      JOIN public.profiles delegator_profile
        ON delegator_profile.id = d.delegator_id
       AND delegator_profile.is_active = true
      JOIN public.role_assignments delegate_role
        ON delegate_role.user_id = d.delegate_id
       AND delegate_role.role = d.role
       AND delegate_role.is_active = true
       AND delegate_role.revoked_at IS NULL
      JOIN public.role_assignments delegator_role
        ON delegator_role.user_id = d.delegator_id
       AND delegator_role.role = d.role
       AND delegator_role.is_active = true
       AND delegator_role.revoked_at IS NULL
      WHERE d.delegate_id = (SELECT auth.uid())
        AND d.role = p_role
        AND d.status = 'ACTIVE'
        AND d.valid_from <= now()
        AND d.valid_until > now()
        AND (d.unit_id IS NULL OR p_unit_id IS NULL OR d.unit_id = p_unit_id)
        AND d.delegator_id = p_delegator_id
        AND d.delegate_id <> p_applicant_id
        AND (
          p_role <> 'kepala_unit'
          OR (
            delegate_role.unit_id = p_unit_id
            AND delegator_role.unit_id = p_unit_id
            AND d.unit_id = p_unit_id
          )
        )
    );
$function$;
