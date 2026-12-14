# JENJARA — Security Test Results (15 Mandatory Scenarios)

**Tanggal:** 14 Desember 2026  
**Catatan Kejujuran:** Tidak ada klaim PASS untuk pengujian live multi-user JWT karena staging dan akun uji terpisah belum tersedia. Rujukan lengkap juga ada di [AUTH_AND_RLS_TEST_MATRIX.md](./AUTH_AND_RLS_TEST_MATRIX.md).

| No | Skenario | Status Live Staging/JWT | Bukti Statis / Unit Test |
|---:|---|---|---|
| 1 | User tidak dapat membaca submission user lain | **BLOCKED** | RLS + `FORCE RLS` aktif; `can_view_submission` terpasang |
| 2 | Applicant tidak dapat approve submission sendiri | **BLOCKED** | Trigger `submission_approvals_no_self_approval` + `jenjara_decide_submission` |
| 3 | User tidak dapat mengubah role sendiri | **BLOCKED** | `role_assignments` tanpa policy INSERT/UPDATE untuk `authenticated` |
| 4 | User tidak dapat membaca profil sensitif (`email`) | **PASS (Static Privilege)** | `has_column_privilege('authenticated','public.profiles','email','SELECT') = false` |
| 5 | Delegasi hanya berlaku sesuai role, unit, periode aktif | **BLOCKED** | `jenjara_create_delegation` + unit test validasi 90 hari |
| 6 | Delegasi tidak dapat dipakai setelah dicabut | **BLOCKED** | `jenjara_revoke_delegation` + `has_active_delegation` |
| 7 | Break-Glass hanya aktif setelah persetujuan independen | **BLOCKED** | `jenjara_decide_break_glass` (`FOR UPDATE`, `approved_by <> requester_id`) |
| 8 | Break-Glass tidak bisa mengakses resource di luar scope | **BLOCKED** | `has_active_break_glass` terpasang |
| 9 | Maker tidak dapat menyetujui rule change sendiri | **BLOCKED** | `jenjara_decide_rule_change_request` (`checker_id <> maker_id`) |
| 10 | Non-CHECKER tidak dapat menyetujui aturan | **BLOCKED** | Role/capability check pada `jenjara_decide_rule_change_request` |
| 11 | Approval tidak dapat dilewati | **BLOCKED** | `jenjara_decide_submission` (`FOR UPDATE`, sequential step) |
| 12 | `anon` tidak dapat menjalankan RPC terproteksi | **PASS (Static Privilege)** | `anon_exec = false` pada seluruh 14 `jenjara_*` & 8 `private.*` |
| 13 | Audit log tidak dapat diubah/dihapus user biasa | **PASS (Static Schema)** | RLS + `FORCE RLS` + trigger `reject_mutation` / `reject_truncate_audit` |
| 14 | Akses langsung storage privat di luar izin ditolak | **PASS (Static Policy)** | `public = false` + 3 policy `storage.objects` (live cross-user **BLOCKED**) |
| 15 | Escalation tidak dapat diselesaikan role tak berwenang | **BLOCKED** | Role check + `FOR UPDATE` pada `jenjara_resolve_escalation` |
