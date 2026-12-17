do $fix$
declare v_def text;
begin
 select pg_get_functiondef('public.jenjara_resolve_escalation(uuid,uuid,text)'::regprocedure) into v_def;
 v_def:=replace(v_def,'''ESCALATION_RESOLVED''','''RESUMED''');
 execute v_def;
end
$fix$;
