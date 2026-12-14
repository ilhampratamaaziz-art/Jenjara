# JENJARA — Final Architecture Audit Report

**Tanggal Audit:** 14 Desember 2026  
**Branch Aktif:** `main` (Baseline commit: `aec37a6`)  
**Scope:** Audit & remediasi final kelima dokumen arsitektur database, RLS, Storage, workflow, dan migrasi.  
**SQL Migration / Perubahan Database / Perubahan `src/`:** **Tidak ada** (`SQL_COUNT = 0`, `src/` tidak diubah).

---

## 1. Ringkasan Hasil Audit

Seluruh lima dokumen arsitektur telah diaudit sebagai satu kesatuan dan diselaraskan:
- **16 tabel inti** (`units`, `profiles`, `role_assignments`, `authority_delegations`, `rule_change_requests`, `approval_rules`, `approval_rule_steps`, `submissions`, `submission_approvals`, `administrative_escalations`, `submission_attachments`, `submission_timeline_events`, `audit_logs`, `audit_export_batches`, `notifications`, `break_glass_sessions`) konsisten di keempat dokumen utama.
- `docs/SECURITY_AND_AUTH_ARCHITECTURE.md` dipertahankan berstatus **`SUPERSEDED`** sebagai arsip lama dan bukan sumber kebenaran implementasi.
- Seluruh keputusan **teknis** diselesaikan secara final (desain paling aman & konsisten) langsung pada dokumen. Seluruh keputusan **organisasi** yang belum tersedia dipertahankan sebagai `OPEN DECISION` tanpa mengarang kebijakan.

---

## 2. Daftar Temuan yang Ditemukan

1. **Perilaku 3-nilai SQL (`NULL`) pada `CHECK` constraint:**
   - `profiles.email` belum memaksa lowercase/trim.
   - `role_assignments.unit_id` belum mewajibkan `NOT NULL` untuk `role = 'kepala_unit'`.
   - `authority_delegations` dan `rule_change_requests` belum mengunci kolom pencabutan/checker harus `NULL` ketika status bukan `REVOKED` / `APPROVED`/`REJECTED`.
   - `submissions` state integrity `CHECK` belum mencakup `submitted_at` dan `completed_at`.
   - `submission_approvals` belum mengunci arah `is_escalated = false` → `original_approver_level IS NULL AND escalation_reason IS NULL`.
   - `administrative_escalations` belum memiliki `CHECK` konsistensi antara `status`, `resolved_by`, `resolved_at`, `assigned_override_approver_id`, dan `resolution_note`.
   - `break_glass_sessions` belum mengunci state `PENDING`, `REJECTED`, `ACTIVE`, `EXPIRED`, `REVOKED`, `OVERDUE`, dan status review final secara menyeluruh terhadap `NULL` & transisi ilegal.
2. **Aturan lintas tabel perlu ditegakkan via trigger/RPC:** SoD `role_assignments`, anti-self-approval `submission_approvals` & `administrative_escalations`, dan transisi status `break_glass_sessions` tidak dapat ditegakkan dengan `CHECK` tabel tunggal.
3. **Signature & perilaku `NULL` pada helper RLS:** `RLS_POLICY_MATRIX.md` memanggil `private.has_active_break_glass('AUDIT_EXPORT','AUDIT_LOG',submission_id,'READ')` padahal `audit_logs.submission_id` boleh `NULL`, dan signature lengkap beserta default parameter Tier 1 belum tercantum penuh.
4. **Potensi paparan `profiles.email`:** `SELECT` penuh `profiles` sebelumnya terbuka untuk semua role penyetuju.
5. **Storage & concurrency lampiran:** Konfigurasi level bucket (`file_size_limit`, `allowed_mime_types`), regex format path di `submission_attachments`, penguncian `FOR UPDATE` saat upload paralel (batas 10 file / 50 MB), dan prosedur pembersihan orphan object belum tertulis lengkap.
6. **Audit export WORM:** Semantik `EXPORTED` vs `VERIFIED` vs `FAILED`, penanganan gap `seq_no` akibat rollback, constraint anti-overlap yang mengizinkan retry `'FAILED'`, dan penegasan bahwa SHA-256 bukan jaminan immutability belum tertulis eksplisit.
7. **Urutan migration DDL:** Extension (`btree_gist`), view `directory_profiles`, helper functions, trigger, public RPC, RLS, dan Storage bucket belum disusun dalam urutan eksekusi 11 langkah lengkap.

---

## 3. Perbaikan yang Benar-Benar Dilakukan

- **[docs/DATABASE_ARCHITECTURE.md](file:///c:/Users/ADVAN/Downloads/JENJARA/docs/DATABASE_ARCHITECTURE.md):**
  - Melengkapi seluruh `CHECK` constraint 3-nilai SQL untuk `profiles`, `role_assignments`, `authority_delegations`, `rule_change_requests`, `approval_rules`, `submissions`, `submission_approvals`, `administrative_escalations`, `submission_attachments`, `audit_export_batches`, dan `break_glass_sessions`.
  - Menetapkan `EXCLUDE USING gist` pada `approval_rules` aktif produksi dan `audit_export_batches` (`status IN ('EXPORTED','VERIFIED')`) dengan ekstensi `btree_gist`.
  - Menetapkan trigger + `pg_advisory_xact_lock` untuk SoD `role_assignments`, trigger anti-self-approval, trigger transisi `break_glass_sessions`, penguncian `FOR UPDATE` untuk `rpc_register_attachment`, dan prosedur orphan object (`> 1 jam`).
  - Mendefinisikan `EXPORTED` / `VERIFIED` / `FAILED`, penanganan gap `seq_no`, dan batasan fungsi `SHA-256` pada `audit_export_batches`.
  - Mengubah Open Decisions teknis yang dapat diputuskan secara aman menjadi **Keputusan Teknis Final** (`btree_gist` overlap, view `public.directory_profiles` tanpa `email`, default terkunci `direktur` pada `administrative_escalations`).
- **[docs/RLS_POLICY_MATRIX.md](file:///c:/Users/ADVAN/Downloads/JENJARA/docs/RLS_POLICY_MATRIX.md):**
  - Memperketat `SELECT` `public.profiles` hanya untuk pemilik akun, `tech_admin`, dan `compliance_auditor` (resolusi nama lintas peran melalui view `public.directory_profiles` tanpa `email`).
  - Mengunci default `direktur` non-miliknya pada `administrative_escalations`.
  - Menambahkan konfigurasi bucket privat `jenjara-attachments` (`public = false`, `file_size_limit = 10485760`, `allowed_mime_types` 5 MIME) dan prosedur orphan cleanup.
  - Melengkapi signature penuh, tipe data, default parameter, serta perilaku `NULL` untuk seluruh helper Tier 1 (`private.*`), menegaskan tidak ada parameter `p_user_id` untuk mencegah *confused deputy*.
- **[docs/DATA_MIGRATION_PLAN.md](file:///c:/Users/ADVAN/Downloads/JENJARA/docs/DATA_MIGRATION_PLAN.md):**
  - Memperbarui urutan eksekusi DDL menjadi 11 langkah lengkap dari extension `btree_gist`, schema `private`, 16 tabel topologis, index, view `directory_profiles`, helper functions, trigger, RPC, RLS & privileges, Storage bucket & policies, hingga verifikasi pascamigrasi.
  - Menyelaraskan daftar Open Decisions organisasi yang bersifat *pre-go-live* (tidak menghalangi migration pertama).
- **[docs/ENTITY_RELATIONSHIP.md](file:///c:/Users/ADVAN/Downloads/JENJARA/docs/ENTITY_RELATIONSHIP.md):** Konsisten 16 tabel, relasi lengkap (`created_by`, `revoked_by`), relasi logis non-FK `audit_logs` → `audit_export_batches`, serta state diagram Break-Glass terpisah (`status` & `post_review_status`).
- **[docs/SECURITY_AND_AUTH_ARCHITECTURE.md](file:///c:/Users/ADVAN/Downloads/JENJARA/docs/SECURITY_AND_AUTH_ARCHITECTURE.md):** Tetap berstatus `SUPERSEDED` dengan rujukan ke empat dokumen utama.

---

## 4. Temuan yang Belum Selesai

- **Koneksi Supabase Lingkungan Target:** Pada sesi MCP saat ini, akses ke project `zndjbimzymrmxgcfaebk` / org `bycerrkiwabdlsmslcto` masih menghasilkan `MCP error -32600` (tidak memiliki izin). Hal ini harus diselesaikan sebelum menjalankan migration remote (namun tidak menghalangi review file SQL migration).
- **Perubahan Pra-Ada di Working Tree:** `package.json`, `package-lock.json`, dan `supabase/.temp/` (dari instalasi/linking Supabase CLI `3.6.0` sebelumnya) tetap ada dan tidak disentuh.

---

## 5. Open Decisions Organisasi (Wajib Sebelum Go-Live Produksi)

Tidak menghalangi pembuatan/review SQL migration pertama, namun **wajib** ditetapkan sebelum pengajuan produksi dibuka:
1. Threshold nominal & batas min/maks resmi pada `approval_rules`.
2. Personel/jabatan resmi `executive_authority`.
3. Personel resmi `tech_admin`, `business_policy_admin` (`MAKER` & `CHECKER`), dan `compliance_auditor`.
4. Struktur organisasi dan daftar resmi `public.units`.
5. Penyedia penyimpanan eksternal WORM (`S3_OBJECT_LOCK_WORM`, `GCS_BUCKET_LOCK`, atau `SIEM_IMMUTABLE_SINK`) beserta masa retensi arsip audit.
6. Konfirmasi apakah default terkunci visibilitas `direktur` pada `administrative_escalations` dipertahankan atau diperluas read-only.

---

## 6. Risiko Teknis yang Masih Tersisa

1. **Runtime Aplikasi Masih Demo Mode (`LocalStorage`):** Seluruh kontrol keamanan baru berada pada level spesifikasi arsitektur, belum diuji di PostgreSQL live.
2. **Ketergantungan Eksternal untuk WORM & Scheduler:** Penegakan immutability eksternal dan penandaan otomatis `OVERDUE` (24 jam) membutuhkan kredensial IAM WORM terpisah serta cron (`pg_cron` / Edge Cron) pada tahap implementasi.
3. **Konflik Kepentingan Non-Identitas:** Sistem mencegah `applicant_id = decided_by` dan `delegator_id = applicant_id`, namun hubungan personal antar dua akun berbeda tidak dapat terdeteksi tanpa data relasi HR tambahan.
4. **`service_role` Tetap Bypass RLS:** Kunci `service_role` wajib tetap server-only dan tidak pernah masuk bundle frontend (`VITE_*`).

---

## 7. Konsistensi Kelima Dokumen

| Dokumen | Status | Tabel Inti | Peran dalam Implementasi |
|---|---|---|---|
| `docs/DATABASE_ARCHITECTURE.md` | **Konsisten (16/16 tabel)** | Lengkap | Sumber kebenaran kolom, constraint, trigger, index |
| `docs/ENTITY_RELATIONSHIP.md` | **Konsisten (16/16 tabel)** | Lengkap | Sumber kebenaran relasi FK, non-FK logis, `ON DELETE`, state diagram |
| `docs/RLS_POLICY_MATRIX.md` | **Konsisten (16/16 tabel)** | Lengkap | Sumber kebenaran RLS, `storage.objects`, helper `private.*`, privilege |
| `docs/DATA_MIGRATION_PLAN.md` | **Konsisten (16/16 tabel)** | Lengkap | Sumber kebenaran urutan migration 11 langkah & strategi rollback |
| `docs/SECURITY_AND_AUTH_ARCHITECTURE.md` | **`SUPERSEDED`** | Arsip lama | **Bukan** sumber spesifikasi migration/RLS |

---

## 8. Urutan Migration yang Direkomendasikan

1. Extension `btree_gist`.
2. Schema `private` (`REVOKE ALL FROM PUBLIC, anon, authenticated`) & `public.submission_number_seq`.
3. 16 tabel inti sesuai urutan topologis (`units` → `profiles` → `role_assignments` → `authority_delegations` → `rule_change_requests` → `approval_rules` → `approval_rule_steps` → `submissions` → `submission_approvals` → `administrative_escalations` → `submission_attachments` → `submission_timeline_events` → `audit_logs` → `audit_export_batches` → `notifications` → `break_glass_sessions`).
4. Seluruh index FK, composite, dan partial unique index.
5. View aman `public.directory_profiles` (tanpa kolom `email`).
6. Helper functions Tier 1 (`private.*`) & Tier 3 (`private.append_audit_log`).
7. Triggers (SoD, anti-self-approval, immutability, transisi Break-Glass, `updated_at`).
8. Public RPCs Tier 2 (`public.rpc_*`).
9. `ENABLE` + `FORCE ROW LEVEL SECURITY`, `REVOKE`/`GRANT`, dan policy 16 tabel.
10. Private Storage bucket `jenjara-attachments` + policy `storage.objects`.
11. Pengujian pascamigrasi dalam transaksi `ROLLBACK` + Supabase advisors.

---

## 9. Daftar Pemeriksaan yang Benar-Benar Dijalankan

- Verifikasi branch Git & working tree (`git branch --show-current`, `git status --short`).
- Verifikasi statis keberadaan seluruh **16 tabel** pada keempat dokumen utama (`NONE` missing pada keempatnya).
- Verifikasi penanda `SUPERSEDED` pada `docs/SECURITY_AND_AUTH_ARCHITECTURE.md` (`True`).
- Verifikasi **`src/` tidak berubah** (`src modified: False`).
- Verifikasi **`SQL_COUNT = 0`** (tidak ada file `.sql` atau migration yang dibuat maupun dijalankan).
- *Belum dijalankan (di luar scope dokumentasi):* eksekusi SQL DDL/RLS, uji runtime trigger/RPC, dan Supabase database advisors pada database live.

---

## 10. Status Akhir

# **`READY FOR MIGRATION REVIEW`**

**Alasan:** Seluruh inkonsistensi teknis antar dokumen, perilaku 3-nilai SQL `CHECK`, signature helper `private.*`, isolasi `profiles.email`, konfigurasi Storage privat & concurrency lampiran, lifecycle Break-Glass, dan semantik WORM export telah diselaraskan dan dikunci. Spesifikasi siap ditinjau dan diterjemahkan menjadi file SQL migration konkret (Tahap implementasi database). *Status ini bukan `READY FOR MIGRATION` ke produksi karena belum ada SQL yang dijalankan maupun diuji di database live.*


---

## 11. Addendum Koreksi Independen — 14 Desember 2026

Pemeriksaan ulang terhadap file aktual setelah laporan ini dibuat menemukan tiga blocker yang sebelumnya terlewat. Koreksi berikut telah diterapkan pada salinan final dokumen:

1. **`role_assignments.policy_capability`:** CHECK kini secara eksplisit mewajibkan `policy_capability IS NOT NULL` untuk `business_policy_admin`, sehingga hasil `NULL` tidak lagi lolos melalui perilaku CHECK tiga-nilai PostgreSQL.
2. **Break-Glass post-use review:** `post_review_status` kini nullable tanpa default. Status review tetap `NULL` pada `PENDING`, `REJECTED`, dan `ACTIVE`; baru dimulai sebagai `PENDING_REVIEW` ketika sesi yang pernah aktif berakhir (`EXPIRED`/`REVOKED`). CHECK mengikat status sesi, deadline, overdue, dan hasil review.
3. **Overlap `approval_rules`:** exclusion constraint kini membatasi konflik pada `rule_code` yang sama, rentang nominal yang beririsan, dan periode efektif `[effective_from, effective_to)` yang beririsan. Ini memungkinkan aturan berbeda dan versi berurutan tanpa overlap waktu.
4. **Audit export:** `record_count` dibatasi agar tidak melebihi panjang rentang `seq_no`; RPC tetap wajib menghitung jumlah baris aktual dan mencatat gap sequence pada manifest.
5. **Storage path:** regex UUID diperketat menjadi format kanonis lowercase dengan versi/variant valid.
6. **View direktori:** owner, daftar kolom, `security_barrier`, dan GRANT/REVOKE dijelaskan eksplisit; seluruh kolom yang diproyeksikan dinyatakan sebagai informasi yang dapat dibaca semua pengguna authenticated.
7. **Migration plan:** referensi urutan DDL `1–17` diperbaiki menjadi 11 langkah sesuai daftar yang benar-benar terdokumentasi.

**File salinan final yang dikoreksi:** `DATABASE_ARCHITECTURE_FINAL.md`, `RLS_POLICY_MATRIX_FINAL.md`, `DATA_MIGRATION_PLAN_FINAL.md`, dan `ENTITY_RELATIONSHIP_FINAL.md`. `SECURITY_AND_AUTH_ARCHITECTURE(2).md` tetap menjadi arsip `SUPERSEDED` dan tidak diubah.

**Batas verifikasi:** koreksi ini adalah koreksi dokumentasi dan pemeriksaan konsistensi teks. Tidak ada SQL migration dibuat/dijalankan, tidak ada koneksi atau perubahan database live, dan tidak ada pengujian PostgreSQL. Karena itu statusnya adalah `READY FOR SQL DRAFTING REVIEW — NOT READY FOR EXECUTION`. Migration SQL berikutnya tetap harus direview dan diuji di staging sebelum remote execution.
