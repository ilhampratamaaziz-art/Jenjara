# JENJARA — Enterprise Role Authorization, RLS Matrix & Security Audit (Tahap 3.1D — Final Security Spec)

**Status Dokumen:** **FINAL ARCHITECTURE FREEZE (Remediated — Ready for Final Review)**  
**Dokumen Terkait:** [DATABASE_ARCHITECTURE.md](./DATABASE_ARCHITECTURE.md), [ENTITY_RELATIONSHIP.md](./ENTITY_RELATIONSHIP.md), [DATA_MIGRATION_PLAN.md](./DATA_MIGRATION_PLAN.md)  
**Catatan Kepatuhan:** Belum ada SQL, migrasi, tabel, RPC, atau trigger yang dibuat pada tahap ini.

---

## 1. Pemisahan Database Owner, Runtime Service, & Pengguna Aplikasi

1. **Database Owner / Migration Role (`postgres` / `supabase_admin`):** Memegang kepemilikan skema `public` & `private`, seluruh 16 tabel, trigger immutability, dan seluruh fungsi `SECURITY DEFINER`. Tidak pernah dipakai oleh runtime aplikasi klien.
2. **Application Roles (`authenticated` & `anon`):** Terhubung melalui PostgREST/Supabase client dengan *least privilege* dan `ENABLE` + `FORCE ROW LEVEL SECURITY`. Role `anon` ditolak mutlak pada seluruh 16 tabel dan bucket privat `jenjara-attachments`.
3. **Isolated Service Account (`service_role` & External WORM Worker):** `service_role` dibatasi untuk provisioning Auth Admin, cron deteksi `OVERDUE` Break-Glass, dan worker ekspor WORM eksternal. Worker ekspor memakai kredensial IAM **append-only (`PutObject`)** ke storage WORM; administrator aplikasi (`tech_admin`, `business_policy_admin`, `compliance_auditor`) tidak memiliki akses ubah/hapus pada storage eksternal.

---

## 2. Matriks Permission & Role Bisnis vs Tata Kelola

- **Role Operasional Dinamis:** `applicant`, `kepala_unit`, `manajer`, `direktur`, `executive_authority` (bila 0 pemegang aktif, pengajuan Direktur masuk **`On Hold`**).
- **Role Tata Kelola SoD Dinamis:** `tech_admin`, `business_policy_admin` (`policy_capability` `'MAKER'` atau `'CHECKER'`), `compliance_auditor`.
- **Role `jury`:** Hanya untuk Demo Mode lokal dan **dilarang** di produksi.

| Aksi / Kapabilitas | `applicant` | `kepala_unit` | `manajer` | `direktur` | `executive_authority` | `business_policy_admin` (`MAKER`/`CHECKER`) | `tech_admin` | `compliance_auditor` |
|---|---|---|---|---|---|---|---|---|
| **Buat pengajuan (`Draft`/`Pending`)** *(wajib aturan resmi non-demo)* | **Ya** | **Ya** | **Ya** | **Ya** | **Ya** | **Ya** | **Ya** | **Ya** |
| **Lihat pengajuan sendiri + `Riwayat Persetujuan` (`submission_timeline_events`)** | **Ya** *(milik sendiri)* | **Ya** | **Ya** | **Ya** | **Ya** | **Ya** | **Ya** | **Ya** |
| **Lihat pengajuan lain (non-Draft)** | **Tidak** | Unit sendiri + tugas eksplisit / delegasi | Penugasan + histori + pengawasan | Penugasan + histori + pengawasan | Eskalasi + histori + pengawasan | Hanya `On Hold` / eskalasi | **Tidak** *(kecuali Break-Glass aktif)* | Sesuai audit |
| **Approve / Reject (bukan milik sendiri)** | **Tidak** | Tahap 1 | Tahap 2 | Tahap 3 | Tahap eskalasi | **Tidak** | **Tidak** | **Tidak** |
| **Lihat `audit_logs` Internal & `audit_export_batches`** | **Tidak** | **Tidak** | **Tidak** | **Read-Only** | **Read-Only** | Kategori rule & eskalasi | **Tidak** *(kecuali `AUDIT_EXPORT` Break-Glass)* | **Full Read-Only** |
| **Usul / Sahkan Aturan (`rule_change_requests`)** | **Tidak** | **Tidak** | **Tidak** | **Tidak** | **Tidak** | `MAKER` usul / `CHECKER` sahkan | **Tidak** | **Tidak** |
| **Kelola Akun, Unit, & `role_assignments`** | **Tidak** | **Tidak** | **Tidak** | **Tidak** | **Tidak** | **Tidak** | **Ya** *(RPC teraudit)* | **Tidak** |
| **Break-Glass (maks 4 jam), Review (maks 24 jam), & Handle Overdue** | **Tidak** | **Tidak** | **Tidak** | Approve / Terima eskalasi overdue | Approve / Terima eskalasi overdue | Approve (`CHECKER`) | Ajukan sesi *(dilarang self-approve)* | **Review Independen** *(`PENDING_REVIEW` & `OVERDUE`)* |

---

## 3. Matriks Kebijakan RLS Konkret (16 Tabel — Role `authenticated`)

Seluruh 16 tabel mengaktifkan `ENABLE` + `FORCE ROW LEVEL SECURITY`. Role `anon` memiliki `USING (false)` / `WITH CHECK (false)` (tidak diberi `GRANT`). Seluruh pemanggilan `auth.uid()` wajib dibungkus `(select auth.uid())`, dan **dilarang** membaca `auth.jwt() -> 'user_metadata'`.

**View direktori aman:** `public.directory_profiles` hanya mengekspos kolom non-sensitif yang disebut eksplisit (tanpa `email`). View dimiliki role database tepercaya, menggunakan `security_barrier = true` dan perilaku owner-rights (`security_invoker = false` pada PostgreSQL yang mendukung opsi tersebut) agar dapat menyajikan direktori tanpa membuka `profiles` secara langsung. Wajib `REVOKE ALL` dari `PUBLIC` dan `anon`, lalu `GRANT SELECT` hanya ke `authenticated`. Karena view ini merupakan direktori bersama, seluruh baris/kolom yang diproyeksikan dapat dibaca semua pengguna terautentikasi; jangan masukkan kolom sensitif atau data yang tidak boleh terlihat lintas unit.

| Tabel | `SELECT` — Predikat `USING` | `INSERT` — `WITH CHECK` | `UPDATE` — `USING` / `WITH CHECK` | `DELETE` — `USING` |
|---|---|---|---|---|
| **`units`** | `(select private.is_active_user())` | `false` *(via RPC `tech_admin`)* | `false` *(via RPC `tech_admin`)* | `false` |
| **`profiles`** | `(id = (select auth.uid())) OR (select private.has_active_role('tech_admin')) OR (select private.has_active_role('compliance_auditor'))` — **Email terlindungi:** peran penyetuju/lainnya membaca nama & avatar melalui view aman `public.directory_profiles` (tanpa kolom `email`) | `false` *(Auth Admin provisioning)* | `USING (id = (select auth.uid()) AND (select private.is_active_user()))` / `WITH CHECK (id = (select auth.uid()))` — **`REVOKE UPDATE (id, email, job_title, unit_id, is_active, created_at, updated_at)` dari `authenticated`** (hanya `full_name`, `avatar_initials`, `avatar_bg`) | `false` |
| **`role_assignments`** | `(user_id = (select auth.uid())) OR (select private.has_active_role('tech_admin')) OR (select private.has_active_role('compliance_auditor'))` | `false` *(via RPC `tech_admin` + cek SoD)* | `false` *(via RPC `tech_admin` + cek SoD)* | `false` |
| **`authority_delegations`** | `(delegator_id = (select auth.uid())) OR (delegate_id = (select auth.uid())) OR (select private.has_active_role('direktur')) OR (select private.has_active_role('executive_authority')) OR (select private.has_active_role('compliance_auditor')) OR (select private.has_active_role('business_policy_admin'))` | `false` *(via `rpc_create_delegation` maks 90 hr & non-transferable)* | `false` *(via `rpc_revoke_delegation`)* | `false` |
| **`approval_rules`** | `(is_active = true AND is_demo_assumption = false) OR (select private.has_active_role('business_policy_admin')) OR (select private.has_active_role('compliance_auditor')) OR EXISTS (SELECT 1 FROM public.submissions s WHERE s.rule_id = approval_rules.id AND (select private.can_view_submission(s.id)))` | `false` *(hanya dipublikasi oleh `rpc_decide_rule_change`)* | `false` | `false` |
| **`approval_rule_steps`** | `EXISTS (SELECT 1 FROM public.approval_rules r WHERE r.id = approval_rule_steps.rule_id AND ((r.is_active = true AND r.is_demo_assumption = false) OR (select private.has_active_role('business_policy_admin')) OR (select private.has_active_role('compliance_auditor')) OR EXISTS (SELECT 1 FROM public.submissions s WHERE s.rule_id = r.id AND (select private.can_view_submission(s.id)))))` | `false` | `false` | `false` |
| **`rule_change_requests`** | `(select private.has_active_role('business_policy_admin')) OR (select private.has_active_role('compliance_auditor'))` | `false` *(via RPC `MAKER`)* | `false` *(via RPC `CHECKER`)* | `false` |
| **`submissions`** | `(applicant_id = (select auth.uid())) OR (status <> 'Draft' AND (select private.can_view_submission(id)))` | `false` *(via `rpc_create_submission`, wajib `is_demo_assumption = false`)* | `false` *(via RPC `submit_draft`, `cancel_submission`, `process_approval_decision`, `resolve_admin_escalation` dengan `FOR UPDATE`)* | `false` |
| **`submission_approvals`** | `(select private.can_view_submission(submission_id))` | `false` *(RPC server)* | `false` *(RPC cek anti-self-approval + delegasi)* | `false` |
| **`administrative_escalations`** | `(select private.has_active_role('business_policy_admin')) OR (select private.has_active_role('compliance_auditor')) OR (select private.has_active_role('executive_authority')) OR EXISTS (SELECT 1 FROM public.submissions s WHERE s.id = submission_id AND s.applicant_id = (select auth.uid()))` *(default *least privilege*: `direktur` non-miliknya terkunci hingga organisasi memutuskan perluasan pengawasan)* | `false` *(routing server)* | `false` *(via `rpc_resolve_admin_escalation`)* | `false` |
| **`submission_attachments`** | `(select private.can_view_submission(submission_id))` | `false` *(wajib via `rpc_register_attachment` — cek pemilik `Draft`, 10 file, 10 MB/file, 50 MB total, 5 MIME)* | `false` | `(uploaded_by = (select auth.uid())) AND EXISTS (SELECT 1 FROM public.submissions s WHERE s.id = submission_id AND s.applicant_id = (select auth.uid()) AND s.status = 'Draft')` |
| **`submission_timeline_events`** | `(select private.can_view_submission(submission_id))` *(sumber menu `Riwayat Persetujuan` bagi `applicant`)* | `false` *(RPC server)* | `false` | `false` |
| **`audit_logs`** | `(select private.has_active_role('compliance_auditor')) OR (select private.has_active_role('direktur')) OR (select private.has_active_role('executive_authority')) OR ((select private.has_active_role('business_policy_admin')) AND event_category IN ('RULE_GOVERNANCE','ADMIN_ESCALATION','DELEGATION')) OR (select private.has_active_break_glass('AUDIT_EXPORT','AUDIT_LOG',submission_id,'READ'))` *(**`applicant` TIDAK PERNAH bisa membaca `audit_logs`**)* | **`false` mutlak** *(RLS + `REVOKE`)* | **`false` mutlak** *(RLS + `REVOKE` + trigger immutable)* | **`false` mutlak** *(RLS + `REVOKE` + trigger immutable)* |
| **`audit_export_batches`** | `(select private.has_active_role('compliance_auditor')) OR (select private.has_active_role('direktur')) OR (select private.has_active_role('executive_authority'))` | **`false` mutlak** *(worker ekspor terisolasi)* | **`false` mutlak** *(trigger immutable)* | **`false` mutlak** *(trigger immutable)* |
| **`notifications`** | `recipient_id = (select auth.uid())` | `false` *(RPC server)* | `USING (recipient_id = (select auth.uid()))` / `WITH CHECK (recipient_id = (select auth.uid()))` — `REVOKE UPDATE (id, recipient_id, submission_id, title, message, tone, created_at)` dari `authenticated` (hanya `is_read`, `read_at`) | `false` |
| **`break_glass_sessions`** | `(requester_id = (select auth.uid())) OR (approved_by = (select auth.uid())) OR (escalated_to_user_id = (select auth.uid())) OR (select private.has_active_role('compliance_auditor')) OR (select private.has_active_role('direktur')) OR (select private.has_active_role('executive_authority')) OR (select private.has_active_role('business_policy_admin'))` | `false` *(via `rpc_request_break_glass`)* | `false` *(via `rpc_approve/revoke/overdue/review` — tanpa delete histori)* | `false` |

**Kontrak `post_review_status`:** Nilai harus `NULL` selama `status` masih `PENDING`, `REJECTED`, atau `ACTIVE`. Nilai `PENDING_REVIEW` baru ditetapkan ketika sesi yang pernah `ACTIVE` berakhir sebagai `EXPIRED` atau `REVOKED`, bersamaan dengan `session_ended_at` dan `review_due_at`. Constraint tabel mengikat status sesi, review, overdue, dan timestamp; cron hanya mengubah sesi yang telah berakhir dan belum direview.

> **Pencegahan Infinite Recursion:** Seluruh relasi lintas tabel (`submissions` ↔ `submission_approvals`, `submission_attachments` → `submissions`, `submission_timeline_events` → `submissions`) dievaluasi melalui `private.can_view_submission(uuid)` bertipe `SECURITY DEFINER` (`owner = postgres`, `SET search_path = ''`), sehingga tidak memicu rekursi RLS.

---

## 4. Matriks Akses Private Storage (`storage.objects` — Bucket `jenjara-attachments`)

> **Prinsip Kritis:** Validasi format path saja **tidak pernah cukup** sebagai kontrol keamanan. Kepemilikan dan hak akses objek wajib divalidasi silang terhadap `public.submissions` (`applicant_id`, `unit_id`, `status`), `public.submission_attachments` (metadata tervalidasi), dan `private.can_view_submission()`.

- **Konfigurasi Bucket Privat (`jenjara-attachments`):** `public = false`, `file_size_limit = 10485760` (10 MB), `allowed_mime_types = ARRAY['application/pdf','image/jpeg','image/png','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']`.
- **Format object path wajib:** `{unit_id}/{submission_id}/{uuid}_{sanitized_filename}` (dua segmen pertama wajib UUID kanonis lowercase dengan pola versi/variant yang valid; filename disanitasi dan path ditolak bila mengandung traversal seperti `..`).
- **Orphan Cleanup:** Worker pembersihan berkala menghapus objek di `storage.objects` tanpa pasangan `public.submission_attachments` yang berumur `> 1 jam`.
- **Role `anon`:** Ditolak total pada seluruh operasi `storage.objects`.

| Operasi | Predikat `USING` / `WITH CHECK` (`authenticated`) | Kontrol & Mitigasi |
|---|---|---|
| **SELECT** | `bucket_id = 'jenjara-attachments' AND EXISTS (SELECT 1 FROM public.submission_attachments sa WHERE sa.storage_bucket = bucket_id AND sa.storage_path = name AND (select private.can_view_submission(sa.submission_id)))` | Hanya objek yang terdaftar sah di `submission_attachments` dan lolos RLS pengajuan induk yang dapat dibaca via Signed URL. |
| **INSERT** | `bucket_id = 'jenjara-attachments' AND (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' AND (storage.foldername(name))[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' AND EXISTS (SELECT 1 FROM public.submissions s WHERE s.id::text = (storage.foldername(name))[2] AND s.unit_id::text = (storage.foldername(name))[1] AND s.applicant_id = (select auth.uid()) AND s.status = 'Draft')` | Klien tidak dapat memalsukan kepemilikan objek karena `submission_id` dan `unit_id` diverifikasi langsung terhadap baris `submissions` milik `(select auth.uid())` berstatus `'Draft'`. Pencatatan metadata tetap wajib lewat `rpc_register_attachment` (batas 10 file, 10 MB/file, 50 MB total, 5 MIME). |
| **UPDATE** | `false` *(ditolak mutlak)* | Tidak mengizinkan penimpaan berkas bukti in-place. |
| **DELETE** | `bucket_id = 'jenjara-attachments' AND EXISTS (SELECT 1 FROM public.submissions s WHERE s.id::text = (storage.foldername(name))[2] AND s.unit_id::text = (storage.foldername(name))[1] AND s.applicant_id = (select auth.uid()) AND s.status = 'Draft')` | Hanya pemilik pengajuan yang boleh menghapus berkas selama masih `'Draft'`. Setelah dikirim (`Pending` ke atas), objek terkunci permanen. |

---

## 5. Kontrak Kepemilikan, `search_path`, & Privilege Helper Functions

Seluruh fungsi `SECURITY DEFINER` **wajib**: dimiliki `postgres`, memakai `SET search_path = ''`, memakai nama tabel berkualifikasi penuh (`public.*`, `private.*`), dan **tidak** berada pada PostgREST exposed schema kecuali public RPC Tier 2.

- **Schema Privilege:** `REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;` — `GRANT USAGE ON SCHEMA private TO authenticated;` diberikan **hanya** untuk mendukung evaluasi predikat boolean RLS Tier 1 di bawah (karena schema `private` tidak dimasukkan ke PostgREST `db_schemas`, klien tidak dapat memanggilnya lewat endpoint `/rest/v1/rpc/*`).

| Tier | Fungsi | Owner & `search_path` | `EXECUTE` Privilege | Fungsi Keamanan |
|---|---|---|---|---|
| **Tier 1 — RLS Evaluator** | `private.is_active_user()` | `postgres`, `''` | `REVOKE FROM PUBLIC, anon`; `GRANT TO authenticated` | Read-only cek `profiles.is_active` milik `(select auth.uid())`. |
| **Tier 1 — RLS Evaluator** | `private.has_active_role(p_role text, p_unit_id uuid DEFAULT NULL, p_capability text DEFAULT NULL) returns boolean` | `postgres`, `''` | `REVOKE FROM PUBLIC, anon`; `GRANT TO authenticated` | Read-only cek `role_assignments` milik `(select auth.uid())` — **tidak menerima `p_user_id`**. |
| **Tier 1 — RLS Evaluator** | `private.has_active_delegation(p_role text, p_unit_id uuid, p_applicant_id uuid) returns boolean` | `postgres`, `''` | `REVOKE FROM PUBLIC, anon`; `GRANT TO authenticated` | Cek delegasi aktif maks 90 hr, non-transferable, kepemilikan langsung delegator, dan blokade `delegate_id = p_applicant_id` atau `delegator_id = p_applicant_id` (`delegate_id` selalu `(select auth.uid())`). |
| **Tier 1 — RLS Evaluator** | `private.has_active_break_glass(p_scope text, p_resource_type text, p_resource_id uuid DEFAULT NULL, p_action text DEFAULT 'READ') returns boolean` | `postgres`, `''` | `REVOKE FROM PUBLIC, anon`; `GRANT TO authenticated` | Cek 5 dimensi Break-Glass (identitas `auth.uid()`, resource, aksi `'READ'` saja, lingkup insiden, waktu real-time maks 4 jam). Untuk `p_scope = 'AUDIT_EXPORT'`, `p_resource_id = NULL` cocok hanya bila `target_submission_id IS NULL`. |
| **Tier 1 — RLS Evaluator** | `private.can_view_submission(p_submission_id uuid) returns boolean` | `postgres`, `''` | `REVOKE FROM PUBLIC, anon`; `GRANT TO authenticated` | Sumber tunggal evaluasi akses baca pengajuan (mengembalikan `false` jika `p_submission_id IS NULL`); mencegah rekursi RLS. |
| **Tier 2 — Public RPC** | `public.rpc_create_submission`, `rpc_submit_draft`, `rpc_cancel_submission`, `rpc_process_approval_decision`, `rpc_register_attachment`, `rpc_create_delegation`, `rpc_revoke_delegation`, `rpc_propose_rule_change`, `rpc_decide_rule_change`, `rpc_resolve_admin_escalation`, `rpc_request_break_glass`, `rpc_approve_break_glass`, `rpc_revoke_break_glass`, `rpc_review_break_glass` | `postgres`, `''` | `REVOKE FROM PUBLIC, anon`; `GRANT TO authenticated` | Satu-satunya jalur mutasi bisnis/workflow; menggunakan `auth.uid()` server-side, `FOR UPDATE`, cek SoD, cek anti-self-approval, cek `is_demo_assumption = false`, dan memanggil `private.append_audit_log`. |
| **Tier 3 — Internal Writer** | `private.append_audit_log(...)` | `postgres`, `''` | **`REVOKE ALL FROM PUBLIC, anon, authenticated`** | Hanya dapat dipanggil secara internal oleh pemilik `postgres` / RPC Tier 2; mustahil dipanggil bebas oleh klien atau role aplikasi. |

---

## 6. Jaminan Anti-Self-Approval di Seluruh Jalur

- **Jalur RPC Approval:** `rpc_process_approval_decision` mengambil `auth.uid()` server-side, mengunci `submissions` (`FOR UPDATE`), dan menolak mutlak jika `auth.uid() = applicant_id` (langsung maupun via delegasi).
- **Jalur Database Sabuk Pengaman:** Trigger `BEFORE INSERT OR UPDATE` pada `submission_approvals` menolak `decided_by = submissions.applicant_id`.
- **Jalur Storage / Attachment:** Pemilik hanya dapat menambah/menghapus berkas pada `Draft`; tidak ada jalur Storage atau `submission_attachments` yang dapat mengubah status persetujuan.
- **Jalur Break-Glass / `tech_admin`:** Hanya memberikan `SELECT` read-only pada `target_submission_id` insiden; tidak pernah memberi izin `Approve`/`Reject`.
