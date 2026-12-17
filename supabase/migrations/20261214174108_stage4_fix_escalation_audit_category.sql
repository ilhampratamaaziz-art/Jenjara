do $fix$
declare v_def text;
begin
 select pg_get_functiondef('public.jenjara_resolve_escalation(uuid,uuid,text)'::regprocedure) into v_def;
 v_def:=replace(v_def,'''GOVERNANCE''','''RULE_GOVERNANCE''');
 execute v_def;
end
$fix$;
