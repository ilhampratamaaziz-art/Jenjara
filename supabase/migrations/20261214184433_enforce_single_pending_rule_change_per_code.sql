CREATE UNIQUE INDEX rule_change_requests_one_pending_per_code_uq
ON public.rule_change_requests (target_rule_code)
WHERE status = 'PENDING_CHECKER';
