# JENJARA — Live RPC Security Audit (14 `public.jenjara_*` Functions)

**Tanggal Audit:** 14 Desember 2026  
**Metode:** Inspeksi langsung `pg_get_functiondef(oid)` + `pg_proc` + `has_function_privilege` secara read-only terhadap proyek `zndjbimzymrmxgcfaebk`.  
**Catatan:** Seluruh 14 fungsi memiliki `SECURITY DEFINER = true`, `SET search_path = ""`, pemilik `postgres`, `anon EXECUTE = false`, dan `authenticated EXECUTE = true` (menimbulkan 14 warning Supabase Advisor `0029_authenticated_security_definer_function_executable`).

---

## 1. Ringkasan Matriks Audit Statis dari Kode Aktual PostgreSQL

| No | RPC | `auth.uid()` | `is_active` | Role Check | `FOR UPDATE` | Guard Kepemilikan / SoD | `no_demo` (`is_demo_assumption`) | Status / Temuan |
|---:|---|:-:|:-:|:-:|:-:|:-:|:-:|---|
| 1 | `jenjara_cancel_draft` | Ya | Ya | — *(owner)* | Ya | `applicant_id` | — | **OK** |
| 2 | `jenjara_create_delegation` | Ya | Ya | Ya | — | Delegator role | — | **OK** *(perlu uji live)* |
| 3 | `jenjara_create_draft` | Ya | Ya | — *(any active)* | — | `applicant_id` | Ya | **OK** *(unit diturunkan server)* |
| 4 | `jenjara_create_rule_change_request` | Ya | Ya | Ya | — | `maker_id` | — | **OK** *(perlu uji live)* |
| 5 | `jenjara_decide_break_glass` | Ya | Ya | Ya | Ya | `approved_by <> requester_id` | — | **OK** *(perlu uji live)* |
| 6 | `jenjara_decide_rule_change_request` | Ya | Ya | Ya | Ya | `checker_id <> maker_id` | Ya | **OK** *(perlu uji live)* |
| 7 | `jenjara_decide_submission` | Ya | Ya | Ya | Ya | `applicant_id <> auth.uid()` | — | **OK** *(perlu uji live)* |
| 8 | `jenjara_end_break_glass` | Ya | Ya | — *(requester)* | Ya | `requester_id = v_uid` | — | **DRIFT (LOW–MED):** hanya `requester_id` yang bisa mengakhiri sesi aktif; `approved_by`/`direktur`/`executive_authority` belum bisa mencabut sesi lebih awal via RPC |
| 9 | `jenjara_process_break_glass_lifecycle` | Ya | Ya | Ya (`compliance_auditor`) | — | Cek `compliance_auditor` | — | **DRIFT (LOW):** sudah terkunci ke `compliance_auditor` (bukan sembarang user), namun berbeda dari spec cron/`service_role` |
| 10 | `jenjara_request_break_glass` | Ya | Ya | **TIDAK** | — | Hanya cek `is_active_user()` | — | **TEMUAN MEDIUM:** **setiap user aktif** (termasuk `applicant`) dapat membuat baris `PENDING` break-glass + log audit; belum mengecek `has_active_role('tech_admin')` sesuai spesifikasi |
| 11 | `jenjara_resolve_escalation` | Ya | Ya | Ya | Ya | Escalation role + anti-self | — | **OK** *(perlu uji live)* |
| 12 | `jenjara_review_break_glass` | Ya | Ya | Ya | Ya | Auditor independen | — | **OK** *(perlu uji live)* |
| 13 | `jenjara_revoke_delegation` | Ya | Ya | — *(delegator)* | Ya | `delegator_id = v_uid` | — | **OK** |
| 14 | `jenjara_submit_submission` | Ya | Ya | Ya | Ya | `applicant_id` | — | **OK** *(perlu uji live)* |

---

## 2. Evaluasi 14 Warning Supabase Advisor (`0029`)
- **Jangan** mencabut `EXECUTE` dari `authenticated` secara massal karena seluruh tabel bisnis terkunci tulisnya oleh RLS; RPC ini adalah jalur transaksi resmi.
- Tindak lanjut yang direkomendasikan (melalui *forward-fix migration* di staging terlebih dahulu):
  1. **Prioritas 1 (MEDIUM):** tambahkan pengecekan `private.has_active_role('tech_admin')` pada `jenjara_request_break_glass` bila kebijakan organisasi membatasi pengajuan break-glass hanya untuk `tech_admin`.
  2. **Prioritas 2 (LOW–MED):** tinjau `jenjara_end_break_glass` agar `approved_by` / `executive_authority` / `direktur` juga dapat mencabut sesi aktif darurat lebih awal.
  3. **Prioritas 3 (LOW):** pertimbangkan memindahkan `jenjara_process_break_glass_lifecycle` ke scheduler/`service_role` jika tidak dijalankan manual oleh `compliance_auditor`.
