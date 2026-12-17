DO $migration$
DECLARE
  v_def text;
BEGIN
  SELECT pg_get_functiondef(
    'public.jenjara_create_draft(text,text,numeric,text)'::regprocedure
  ) INTO v_def;
  IF position('if p_submission_type not in' IN lower(v_def)) = 0 THEN
    RAISE EXCEPTION 'Expected submission type validation not found';
  END IF;
  v_def := replace(
    v_def,
    'if p_submission_type not in',
    'if p_submission_type is null or p_submission_type not in'
  );
  EXECUTE v_def;

  SELECT pg_get_functiondef(
    'public.jenjara_register_attachment(uuid,text,text,bigint,text)'::regprocedure
  ) INTO v_def;
  IF position('or p_mime_type not in' IN lower(v_def)) = 0 THEN
    RAISE EXCEPTION 'Expected attachment MIME validation not found';
  END IF;
  v_def := replace(
    v_def,
    'or p_mime_type not in',
    'or p_mime_type is null or p_mime_type not in'
  );
  EXECUTE v_def;

  SELECT pg_get_functiondef(
    'public.jenjara_request_break_glass(text,text,text,uuid)'::regprocedure
  ) INTO v_def;
  IF position('if p_scope not in' IN lower(v_def)) = 0 THEN
    RAISE EXCEPTION 'Expected Break-Glass scope validation not found';
  END IF;
  v_def := replace(
    v_def,
    'if p_scope not in',
    'if p_scope is null or p_scope not in'
  );
  EXECUTE v_def;

  SELECT pg_get_functiondef(
    'public.jenjara_review_break_glass(uuid,text,text)'::regprocedure
  ) INTO v_def;
  IF position('if p_result not in' IN lower(v_def)) = 0 THEN
    RAISE EXCEPTION 'Expected Break-Glass review result validation not found';
  END IF;
  v_def := replace(
    v_def,
    'if p_result not in',
    'if p_result is null or p_result not in'
  );
  EXECUTE v_def;
END
$migration$;
