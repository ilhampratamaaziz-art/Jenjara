do $fix$
declare v_def text;
begin
 select pg_get_functiondef('public.jenjara_create_rule_change_request(text,integer,jsonb,timestamp with time zone,text)'::regprocedure) into v_def;
 v_def := replace(v_def, '''GOVERNANCE''', '''RULE_GOVERNANCE''');
 execute v_def;

 select pg_get_functiondef('public.jenjara_decide_rule_change_request(uuid,text,text)'::regprocedure) into v_def;
 v_def := replace(v_def, '''GOVERNANCE''', '''RULE_GOVERNANCE''');
 execute v_def;
end
$fix$;
