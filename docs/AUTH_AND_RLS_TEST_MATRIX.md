# JENJARA — Auth, RBAC, RLS & Security Test Matrix

**Tanggal Disusun:** 14 Desember 2026  
**Status Live Test:** **`BLOCKED`** — Database `zndjbimzymrmxgcfaebk` masih kosong (`0` rows di `auth.users` dan seluruh 16 tabel publik). Belum ada akun uji resmi, unit resmi, role assignment, maupun `approval_rules` resmi (`is_demo_assumption = false`). Tidak ada data/akun demo yang dimasukkan ke database production.

| ID | Skenario Pengujian Wajib | Target Layer / Endpoint | Ekspektasi Keamanan | Status Saat Ini |
|---|---|---|---|---|
| SEC-01 | Applicant A tidak dapat membaca/mengubah draft Applicant B | RLS `submissions` + `jenjara_cancel_draft` / `jenjara_submit_submission` | `0 rows` pada SELECT; error authorization pada RPC | **BLOCKED** (butuh akun uji A & B) |
| SEC-02 | User unit A tidak dapat mengakses data unit B tanpa hak sah | RLS `submissions` + `private.can_view_submission` | `0 rows` pada SELECT lintas unit | **BLOCKED** (butuh unit A/B & akun uji) |
| SEC-03 | Applicant tidak dapat approve submission sendiri | `jenjara_decide_submission` + trigger `submission_approvals_no_self_approval` | Ditolak keras (error server + trigger guard) | **BLOCKED** |
| SEC-04 | Approver tidak dapat melompati urutan approval | `jenjara_decide_submission` | Ditolak bila `step_order <> current_step_order` | **BLOCKED** |
| SEC-05 | Approver tidak dapat approve dua kali / bukan assignment atau delegasi sah | `jenjara_decide_submission` (`FOR UPDATE`) | Ditolak (no duplicate approval / unauthorized approver) | **BLOCKED** |
| SEC-06 | Delegation kedaluwarsa atau dicabut (`REVOKED`/`EXPIRED`) tidak memberi akses | `private.has_active_delegation` + `jenjara_decide_submission` | Akses & keputusan ditolak | **BLOCKED** |
| SEC-07 | Delegate tidak dapat mewarisi hak di luar role/scope yang valid | `jenjara_create_delegation` + `jenjara_decide_submission` | Ditolak untuk re-delegasi / lintas unit / role berbeda | **BLOCKED** |
| SEC-08 | Maker tidak dapat menyetujui rule change sendiri; Checker wajib punya capability sah | `jenjara_create_rule_change_request` + `jenjara_decide_rule_change_request` | `maker_id = checker_id` ditolak; non-CHECKER ditolak | **BLOCKED** |
| SEC-09 | User tanpa role/capability tidak dapat resolve escalation | `jenjara_resolve_escalation` | Ditolak untuk applicant/approver biasa | **BLOCKED** |
| SEC-10 | Break-glass hanya aktif setelah persetujuan independen, scope READ saja, target tepat, dan lifecycle expiry/review berlaku | `jenjara_request/decide/end/review_break_glass` + `private.has_active_break_glass` | Self-approve ditolak; durasi maks 4 jam; SLA review 24 jam | **BLOCKED** |
| SEC-11 | `anon` tidak dapat memanggil RPC privat / `jenjara_*` | PostgreSQL GRANT / PostgREST | `anon_exec = false` pada seluruh 14 RPC & 8 fungsi `private.*` | **PASS (Static Privilege Check)** — terverifikasi via `has_function_privilege`; live HTTP anon check belum dijalankan |
| SEC-12 | Manipulasi role di browser, Zustand, LocalStorage, URL, atau request body tidak menaikkan privilege | `authConfig.ts` + RLS + server RPC | Server hanya membaca `auth.uid()` dan `public.role_assignments` | **PARTIAL** (Demo Mode `PRODUCTION_AUTH_IMPLEMENTED = false`; unit test `accessControl.test.ts` PASS) |
| SEC-13 | `audit_logs` & `audit_export_batches` tidak dapat diubah/dihapus/truncate oleh client | RLS + trigger `reject_mutation` / `reject_truncate_audit` | Seluruh INSERT/UPDATE/DELETE/TRUNCATE ditolak | **PASS (Static Schema Check)** — trigger & RLS+FORCE RLS terverifikasi; live DML test **BLOCKED** |
| SEC-14 | Storage private `jenjara-attachments` tidak bisa diakses lintas user/unit tanpa izin | `storage.buckets` + `storage.objects` policies | `public = false`; SELECT hanya yang terdaftar & lolos `can_view_submission` | **PASS (Static Policy Check)** — live cross-user upload/download **BLOCKED** (dan `register_attachment` RPC belum ada) |
| SEC-15 | `profiles.email` tidak bocor ke user lain / browser query | Column privilege `has_column_privilege` | `authenticated` tidak punya SELECT pada `profiles.email` | **PASS (Static Privilege Check)** |

## Prasyarat untuk Menjalankan Test Live
1. Pemilik proyek menyetujui daftar unit resmi, akun uji non-produksi (atau staging project terpisah), dan aturan approval resmi.
2. Buat akun uji terpisah: `applicant_a` (unit A), `applicant_b` (unit A), `user_unit_b` (unit B), `kepala_unit_a`, `manajer`, `direktur`, `executive_authority`, `policy_maker`, `policy_checker`, `tech_admin`, `compliance_auditor`.
3. Jalankan skenario SEC-01 s.d. SEC-15 menggunakan JWT masing-masing user (bukan `service_role`) dan simpan bukti hasil aktual.
