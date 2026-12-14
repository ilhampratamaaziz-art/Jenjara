# JENJARA — Supabase Schema Drift & Advisor Review Report (Tahap B)

**Tanggal Verifikasi:** 14 Desember 2026  
**Project Ref Target:** `zndjbimzymrmxgcfaebk` (`ap-northeast-1`, `ACTIVE_HEALTHY`, Postgres `17.12.0.002`)  
**Metode Verifikasi:** Read-only via `supabase` CLI v`3.6.0` (`gen types`, `migration list`, `db advisors`, `db query --read-only`).  
**Catatan:** `supabase db dump --remote=zndjbimzymrmxgcfaebk --schema public` **gagal dijalankan** di mesin ini karena Docker/Podman tidak terpasang (`DockerRunError`). Tidak ada DDL, `db push`, `db reset`, `migration repair`, atau modifikasi data remote yang dilakukan.

---

## 1. Status Tabel, RLS, View, Storage, dan Data Aktual

### 1.1 Tabel Publik & RLS (16/16 Terverifikasi)
Seluruh **16 tabel** yang ditentukan dalam `DATABASE_ARCHITECTURE.md` ada di schema `public`, **seluruhnya** memiliki `relrowsecurity = true` (`rls_enabled`) dan `relforcerowsecurity = true` (`force_rls`), dan **seluruhnya berisi `0` baris** (`auth.users = 0`):
- `units`, `profiles`, `role_assignments`, `authority_delegations`, `rule_change_requests`, `approval_rules`, `approval_rule_steps`, `submissions`, `submission_approvals`, `administrative_escalations`, `submission_attachments`, `submission_timeline_events`, `audit_logs`, `audit_export_batches`, `notifications`, `break_glass_sessions`.

### 1.2 View `public.directory_profiles`
- Owner: `postgres`
- Options: `security_barrier=true`, `security_invoker=true` (**berbeda** dari spec docs yang menyebut `security_invoker=false`/owner-rights)
- Privileges: `anon_select = false`, `auth_select = true`
- Columns: `id`, `full_name`, `job_title`, `unit_id`, `avatar_initials`, `avatar_bg`, `is_active` (WHERE `is_active = true`). Tanpa kolom `email`.

### 1.3 Column Privileges Penting (`has_column_privilege`)
| Kolom | `anon` SELECT | `authenticated` SELECT | `authenticated` UPDATE | Dampak Integrasi Frontend |
|---|---|---|---|---|
| `profiles.email` | `false` | **`false`** | `false` | **Email terlindungi** di level kolom! Query `profiles.select('*')` atau `.select('email')` dari browser akan **gagal**; ambil email dari Auth Session (`supabase.auth.getUser()`), dan gunakan `directory_profiles` atau kolom eksplisit non-email. |
| `profiles.full_name` | `false` | `true` | `true` | Aman dibaca & diubah sendiri (dengan RLS `profiles_update_self`) |
| `profiles.unit_id` | `false` | `true` | `false` | Terkunci read-only untuk client |
| `profiles.is_active` | `false` | `true` | `false` | Terkunci read-only untuk client |
| `notifications.is_read` | `false` | `true` | `true` | Aman untuk mark read |
| `notifications.message` | `false` | `true` | `false` | Terkunci read-only untuk client |

### 1.4 Storage Bucket & Policies (`storage.buckets`, `storage.objects`)
- Bucket: **`jenjara-attachments`**
- `public`: **`false`** (private)
- `file_size_limit`: **`10485760`** (10 MB)
- `allowed_mime_types`: `application/pdf`, `image/jpeg`, `image/png`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` (sesuai spec)
- Policies terpasang pada `storage.objects`:
  - `SELECT`: `jenjara_attachments_select_registered_authorized` (cek `submission_attachments` + `private.can_view_submission`)
  - `INSERT`: `jenjara_attachments_insert_draft_owner` (cek bucket, anti `..`, regex UUID kanonis lowercase segmen 1 & 2, regex `{uuid}_{filename}`, pemilik `Draft`)
  - `DELETE`: `jenjara_attachments_delete_draft_owner` (hanya pemilik `Draft`)
  - `UPDATE`: tidak ada policy (ditolak)

---

## 2. Daftar Drift Aktual vs Spesifikasi Arsitektur (`docs/*.md`)

| Area | Spesifikasi di Docs | Kondisi Live Aktual (`zndjbimzymrmxgcfaebk`) | Severity / Dampak |
|---|---|---|---|
| **Nama & Kontrak RPC Publik** | `public.rpc_*` (mis. `rpc_create_submission`, `rpc_submit_draft`, `rpc_process_approval_decision`, dll.) | **`public.jenjara_*`** (14 fungsi terverifikasi; lihat Bagian 3) | **HIGH** — frontend wajib memakai nama `jenjara_*` dan argumen aktual |
| **RPC Lampiran (`register_attachment`)** | `rpc_register_attachment` (wajib anti-race 10 file / 50 MB) | **TIDAK ADA** di `public` maupun `private` | **HIGH (Blocker Upload)** — jangan aktifkan upload lampiran sebelum RPC/mekanisme registrasi diverifikasi |
| **RPC Pembatalan & Edit Draf** | `rpc_cancel_submission` (Draft/Pending) | Hanya ada **`jenjara_cancel_draft`**; tidak ada RPC update draft | **MEDIUM** — UX batalkan `Pending` belum didukung backend |
| **Argumen `jenjara_create_draft`** | Docs tidak merinci exact signature | Hanya `(p_title, p_submission_type, p_amount, p_description)` — **tidak menerima `p_unit_id`** | **MEDIUM** — unit diturunkan server dari profil user; UI dropdown unit di `CreateSubmissionPage.tsx` harus disesuaikan di produksi |
| **Trigger `public` Tables** | Spec: SoD `role_assignments`, anti-self-approval `submission_approvals` & `administrative_escalations`, transition guard `break_glass_sessions`, immutability `audit_logs`/`audit_export_batches`, `updated_at` | Hanya **5 trigger**: `audit_export_batches_no_truncate`, `audit_export_batches_no_update_delete`, `audit_logs_no_truncate`, `audit_logs_no_update_delete`, `submission_approvals_no_self_approval` | **HIGH (Perlu Audit)** — perlu dipastikan apakah SoD, anti-self-approval eskalasi, dan transition guard break-glass sudah ditegakkan via constraint/RPC atau belum terpasang |
| **View `directory_profiles`** | Docs: `security_invoker = false` (owner-rights) + policy `profiles` tanpa akses direktori umum | Live: `security_invoker = true` + policy `profiles_select_directory_or_privileged` mengizinkan user aktif membaca baris `profiles` aktif, **tetapi kolom `email` di-REVOKE dari `authenticated`** | **LOW–MEDIUM** — email tetap terlindungi, tetapi client **wajib** menghindari `select('*')` pada `profiles` |
| **Helper `private.has_active_delegation`** | Docs: 3 parameter `(p_role, p_unit_id, p_applicant_id)` | Live: **4 parameter** `(p_role, p_unit_id, p_applicant_id, p_delegator_id)` | **LOW (Info)** — internal helper RLS |
| **Generated Types** | Belum ada | Dibuat baru di `src/types/database.types.ts` (schema `public`, 1.483 baris) | **SELESAI** |

---

## 3. Exact Signature 14 Public RPC (`public.jenjara_*`)

Seluruh 14 fungsi dimiliki `postgres`, `SECURITY DEFINER = true`, `SET search_path = ""`, `anon EXECUTE = false`, `authenticated EXECUTE = true`:

| No | Fungsi | Argumen Eksak (PostgreSQL / TS) | Return Type |
|---:|---|---|---|
| 1 | `jenjara_cancel_draft` | `p_submission_id uuid, p_reason text` | `void` |
| 2 | `jenjara_create_delegation` | `p_delegate_id uuid, p_role text, p_unit_id uuid, p_reason text, p_valid_from timestamptz, p_valid_until timestamptz` | `uuid` |
| 3 | `jenjara_create_draft` | `p_title text, p_submission_type text, p_amount numeric, p_description text` | `uuid` |
| 4 | `jenjara_create_rule_change_request` | `p_target_rule_code text, p_proposed_version integer, p_payload jsonb, p_effective_from timestamptz, p_change_reason text` | `uuid` |
| 5 | `jenjara_decide_break_glass` | `p_session_id uuid, p_decision text, p_duration_minutes integer, p_note text` | `void` |
| 6 | `jenjara_decide_rule_change_request` | `p_request_id uuid, p_decision text, p_decision_note text` | `jsonb` |
| 7 | `jenjara_decide_submission` | `p_approval_id uuid, p_decision text, p_note text` | `jsonb` |
| 8 | `jenjara_end_break_glass` | `p_session_id uuid, p_reason text` | `void` |
| 9 | `jenjara_process_break_glass_lifecycle` | *(tanpa argumen)* | `jsonb` |
| 10 | `jenjara_request_break_glass` | `p_ticket_ref text, p_reason text, p_scope text, p_target_submission_id uuid` | `uuid` |
| 11 | `jenjara_resolve_escalation` | `p_escalation_id uuid, p_override_approver_id uuid, p_resolution_note text` | `jsonb` |
| 12 | `jenjara_review_break_glass` | `p_session_id uuid, p_result text, p_note text` | `void` |
| 13 | `jenjara_revoke_delegation` | `p_delegation_id uuid, p_reason text` | `void` |
| 14 | `jenjara_submit_submission` | `p_submission_id uuid` | `jsonb` |

*(Catatan: `private` schema memiliki 8 fungsi `SECURITY DEFINER`, `search_path = ""`, `anon EXECUTE = false`: 5 helper RLS `auth_exec = true` (`can_view_submission`, `has_active_break_glass`, `has_active_delegation`, `has_active_role`, `is_active_user`) dan 3 trigger `auth_exec = false` (`guard_submission_approval_self_approval`, `reject_mutation`, `reject_truncate_audit`).)*

---

## 4. Tinjauan 14 Supabase Advisor Warnings (Lint `0029_authenticated_security_definer_function_executable`)

Seluruh **14 warning** berlevel `WARN` (kategori `SECURITY`) berasal dari aturan `authenticated_security_definer_function_executable`: fungsi `SECURITY DEFINER` di schema `public` dapat dipanggil oleh role `authenticated` melalui `/rest/v1/rpc/<name>`.
Link remediasi: `https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable`

> **Prinsip:** **Jangan** langsung me-revoke `EXECUTE` dari `authenticated` tanpa memahami workflow. Karena tabel bisnis terkunci write-nya oleh RLS, RPC `SECURITY DEFINER` ini adalah **jalur transaksi yang disengaja**. Namun **setiap fungsi wajib diaudit preconditions internalnya** dan diuji negatif.

| No | Fungsi | Apakah Memang Harus Callable oleh `authenticated`? | Risiko Utama Jika Precondition Kurang | Mitigasi & Test Wajib |
|---:|---|---|---|---|
| 1 | `jenjara_create_draft` | **Ya** (semua user aktif) | Spam/unit spoofing/nominal negatif | Cek `is_active_user()`, validasi amount/type/length; uji user nonaktif ditolak |
| 2 | `jenjara_submit_submission` | **Ya** (pemilik `Draft`) | Submit draf orang lain / rule demo aktif | Cek `applicant_id = auth.uid()`, `status = 'Draft'`, `is_demo_assumption = false` |
| 3 | `jenjara_cancel_draft` | **Ya** (pemilik `Draft`) | Cancel draf orang lain / dokumen Approved | Cek `applicant_id = auth.uid()`, `status = 'Draft'` |
| 4 | `jenjara_decide_submission` | **Ya** (approver/delegate sah) | Self-approval, lompat tahap, double approve | Cek `FOR UPDATE`, `applicant_id <> auth.uid()`, assignment/delegasi aktif, urutan step |
| 5 | `jenjara_create_delegation` | **Ya** (approver sah) | Delegasi > 90 hr, re-delegasi, self-delegation | Cek kepemilikan role langsung di `role_assignments`, durasi <= 90 hr |
| 6 | `jenjara_revoke_delegation` | **Ya** (delegator/otoritas) | Revoke delegasi orang lain | Cek kepemilikan delegasi / otoritas pencabut |
| 7 | `jenjara_create_rule_change_request` | **Ya** (`business_policy_admin` `MAKER`) | Non-maker mengusulkan perubahan aturan | Cek `has_active_role('business_policy_admin', null, 'MAKER')` |
| 8 | `jenjara_decide_rule_change_request` | **Ya** (`business_policy_admin` `CHECKER`) | Maker menyetujui request sendiri (SoD bypass) | Cek `CHECKER` capability + `maker_id <> auth.uid()` |
| 9 | `jenjara_resolve_escalation` | **Ya** (otoritas eskalasi) | User biasa / applicant resolve eskalasi sendiri | Cek role/capability resmi + `override_approver_id <> applicant_id` |
| 10 | `jenjara_request_break_glass` | **Ya** (`tech_admin`) | User non-admin membuka tiket darurat | Cek `has_active_role('tech_admin')` + panjang alasan/tiket |
| 11 | `jenjara_decide_break_glass` | **Ya** (otoritas pemberi izin) | Self-approve break-glass / durasi > 4 jam | Cek `requester_id <> auth.uid()`, role sah, durasi <= 240 menit |
| 12 | `jenjara_end_break_glass` | **Ya** (pemberi izin/peminta/otoritas) | User tak terkait mengakhiri sesi | Cek otoritas & isi `session_ended_at` + `review_due_at` (+24j) |
| 13 | `jenjara_review_break_glass` | **Ya** (`compliance_auditor` independen) | Self-review / approver mereview sesi sendiri | Cek `compliance_auditor`, `reviewed_by <> requester_id AND <> approved_by` |
| 14 | `jenjara_process_break_glass_lifecycle` | **Perlu Tinjauan Ketat** (sebaiknya worker/`service_role`) | Dipicu berulang oleh sembarang user login (DoS/state sweep noise) | Verifikasi body auth check internal; pertimbangkan membatasi ke `service_role`/cron jika tidak dibutuhkan dari UI |
