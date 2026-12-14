# JENJARA — Corrected Final Documentation Package

This package contains the corrected copies of the five architecture documents plus the final audit report.

Corrections included:
1. `role_assignments.policy_capability` CHECK now explicitly rejects NULL for `business_policy_admin`.
2. Break-Glass post-review fields remain NULL until an ACTIVE session ends; constraints bind session and review lifecycle.
3. `approval_rules` exclusion constraint now scopes conflicts by rule code, overlapping amount range, and overlapping effective period.
4. `audit_export_batches.record_count` cannot exceed its sequence range; RPC must still calculate actual rows and record gaps.
5. Storage path UUID validation uses canonical lowercase UUID format.
6. `directory_profiles` owner-rights, projection, and grants are documented.
7. Migration plan numbering is corrected from 1–17 to 11 steps.

No SQL migration was generated or executed. No Supabase database was changed. These files are corrected documentation copies; review the diff before replacing repository files.
