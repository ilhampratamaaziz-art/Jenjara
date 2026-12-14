# JENJARA — Enterprise Data Migration Plan (Tahap 2D — Final Architecture Freeze)

**Status Dokumen:** **FINAL ARCHITECTURE FREEZE**  
**Dokumen Terkait:** [DATABASE_ARCHITECTURE.md](./DATABASE_ARCHITECTURE.md), [ENTITY_RELATIONSHIP.md](./ENTITY_RELATIONSHIP.md), [RLS_POLICY_MATRIX.md](./RLS_POLICY_MATRIX.md)  
**Catatan Kepatuhan:** Tidak ada SQL, migrasi, atau perubahan kode aplikasi (`src/`) dan Demo Mode yang dijalankan pada tahap ini.

---

## 1. Inventarisasi Sumber Data vs Target Final (16 Tabel)

- **Sumber Saat Ini:** `localStorage` (`jenjara_workspace_state_v3`, `SCHEMA_VERSION = 3` di `src/core/persistence.ts`) + `src/core/seedData.ts` + `src/core/routingEngine.ts`.
- **Target Produksi:** 16 tabel di schema `public`, schema `private` (RLS helper & internal audit writer), `submission_number_seq`, trigger immutability `audit_logs` & `audit_export_batches`, trigger anti-self-approval, bucket privat Storage `jenjara-attachments`, serta integrasi WORM external storage untuk ekspor audit log.

---

## 2. Pemetaan Data & Penyelarasan Tahap 2D

1. **Master Organisasi & Role Dinamis (`units`, `profiles`, `role_assignments`):**
   - `jury` (`usr-jury-01`) dikecualikan dari produksi.
   - `executive_authority`, `tech_admin`, `business_policy_admin` (`MAKER` & `CHECKER`), dan `compliance_auditor` disiapkan lewat penugasan dinamis `role_assignments` (menunggu daftar personil resmi organisasi saat cutover).
2. **Isolasi Aturan Demo vs Aturan Resmi (`approval_rules`, `rule_change_requests`):**
   - `DEFAULT_APPROVAL_RULES` (`Rp1 juta`, `Rp5 juta`, maks `Rp1 miliar`) diberi flag `is_demo_assumption = true` dan **hanya dipakai di Demo Mode / dev seed** — **tidak diaktifkan untuk pengajuan produksi**.
   - Sebelum pengajuan produksi pertama dibuka, `business_policy_admin` (`MAKER`) mengusulkan threshold resmi dan `business_policy_admin` (`CHECKER` berbeda orang) mengesahkannya menjadi aturan berstatus `is_demo_assumption = false`.
3. **Pemisahan `Riwayat Persetujuan` vs Audit Internal (`submission_timeline_events`, `audit_logs`, `audit_export_batches`):**
   - Data historis pengajuan dimigrasikan ke `submission_timeline_events` untuk melayani detail timeline & menu **`Riwayat Persetujuan`** milik `applicant` (hanya miliknya sendiri), sementara `audit_logs` terisolasi untuk pengawasan & auditor dan secara periodik diekspor ke `audit_export_batches` (WORM eksternal).
4. **Break-Glass Review SLA 24 Jam & Lampiran:**
   - `break_glass_sessions` memulai dengan 0 baris saat go-live; scheduler backend menandai sesi lewat 24 jam pasca berakhir sebagai `'OVERDUE'` dan mengirim eskalasi tanpa menghapus histori.
   - `submission_attachments` mengikuti batas **10 file**, **10 MB/file**, **50 MB total/pengajuan**, dan 5 format MIME (`PDF`, `JPG`, `PNG`, `DOCX`, `XLSX`).

---

## 3. Penyesuaian Frontend pada Tahap Integrasi Nanti (Belum Dikerjakan Sekarang)

1. Tambah status `'On Hold'` pada `SubmissionStatus` (`src/core/types.ts`) & `StatusBadge.tsx`.
2. Perbarui validasi upload di `CreateSubmissionPage.tsx` menjadi maks 10 file, 10 MB/file, 50 MB total, 5 format MIME + unggah ke private bucket `jenjara-attachments`.
3. Pada `ApprovalHistoryPage.tsx`, saat Production Mode: jika role adalah `applicant`, ambil data dari `submission_timeline_events` milik sendiri; jika role memiliki otoritas audit/eksekutif, sajikan tampilan sesuai cakupan RLS.
4. Sediakan `supabaseRepository` di balik interface persistence sambil mempertahankan `localStoragePersistence` untuk Demo Mode.

---

## 4. Urutan Pembuatan Objek DDL (Dependency-Safe — Lengkap)

Pembuatan objek database wajib mengikuti urutan dependensi nyata berikut:

1. **Extension:** `btree_gist` (untuk exclusion constraint non-overlap `approval_rules` & `audit_export_batches`).
2. **Schema & Sequence:** schema `private` (di luar PostgREST `db_schemas`, `REVOKE ALL FROM PUBLIC, anon, authenticated`) dan `public.submission_number_seq`.
3. **Tabel 1–16 (Urutan Topologis Bebas Circular FK):**
   - `public.units`
   - `public.profiles` (`FK -> auth.users`, `units`)
   - `public.role_assignments` (`FK -> profiles`, `units`)
   - `public.authority_delegations` (`FK -> profiles`, `units`)
   - `public.rule_change_requests` (`FK -> profiles`)
   - `public.approval_rules` (`FK -> rule_change_requests`, `profiles`)
   - `public.approval_rule_steps` (`FK -> approval_rules`, `profiles`)
   - `public.submissions` (`FK -> profiles`, `units`, `approval_rules`)
   - `public.submission_approvals` (`FK -> submissions`, `profiles`, `authority_delegations`)
   - `public.administrative_escalations` (`FK -> submissions`, `profiles`)
   - `public.submission_attachments` (`FK -> submissions`, `profiles`)
   - `public.submission_timeline_events` (`FK -> submissions`)
   - `public.audit_logs` (`FK -> submissions`, `profiles`)
   - `public.audit_export_batches` (relasi logis rentang `seq_no`, non-FK)
   - `public.notifications` (`FK -> profiles`, `submissions`)
   - `public.break_glass_sessions` (`FK -> profiles`, `submissions`)
4. **Indexes:** seluruh index FK, composite, dan partial unique index.
5. **View Aman:** `public.directory_profiles` (kolom eksplisit non-sensitif tanpa `email`), dimiliki role database tepercaya, `security_barrier = true`, `security_invoker = false`/owner-rights sesuai versi PostgreSQL, `REVOKE ALL` dari `PUBLIC` dan `anon`, serta `GRANT SELECT` hanya ke `authenticated`. Karena view adalah direktori bersama, seluruh proyeksi yang ditampilkan memang boleh dibaca semua pengguna terautentikasi.
6. **Helper Functions (`private.*`):** Tier 1 RLS evaluator (`REVOKE FROM PUBLIC, anon`, `GRANT USAGE` + `EXECUTE` ke `authenticated`) dan Tier 3 `private.append_audit_log` (`REVOKE ALL FROM PUBLIC, anon, authenticated`).
7. **Triggers:** SoD `role_assignments`, anti-self-approval `submission_approvals` & `administrative_escalations`, immutability `audit_logs` & `audit_export_batches`, transition guard `break_glass_sessions`, dan `updated_at`.
8. **Public RPCs (`public.rpc_*`):** Tier 2 transaksi (`FOR UPDATE`, anti-self-approval, anti-race attachment 10 file / 50 MB, `is_demo_assumption = false`).
9. **RLS & Privileges:** `ENABLE` + `FORCE ROW LEVEL SECURITY`, `REVOKE`/`GRANT` kolom sensitif, serta policy seluruh 16 tabel.
10. **Private Storage & Policies:** bucket `jenjara-attachments` (`public = false`, `file_size_limit = 10485760`, `allowed_mime_types` 5 MIME) + policy `storage.objects` + jadwal pembersihan orphan object (`> 1 jam`).
11. **Verifikasi Pascamigrasi:** uji negatif/positif RLS dalam transaksi `ROLLBACK`, uji constraint 3-valued logic (termasuk `policy_capability = NULL` untuk `business_policy_admin`), uji seluruh kombinasi status Break-Glass dan NULL review, uji overlap `approval_rules` untuk rule code/periode/rentang nominal, uji batas `record_count` dan gap sequence, cek advisory Supabase, serta verifikasi `audit_logs` immutable.

---

## 5. Strategi Rollback

1. **Migration Gagal Sebelum Commit (Error SQL di Dalam Transaksi):** PostgreSQL menjalankan migrasi dalam blok transaksi; seluruh DDL yang gagal otomatis di-`ROLLBACK` tanpa meninggalkan objek setengah jadi. Perbaiki file migration dan jalankan ulang di staging.
2. **Migration Gagal Setelah Sebagian Objek Terbuat:** Khusus DDL non-transaksional atau eksekusi multi-file yang berhenti di tengah jalan, identifikasi objek yang sudah tercatat di `supabase_migrations.schema_migrations`, lalu jalankan migration korektif yang idempoten (atau reset database staging ke snapshot sebelumnya).
3. **Rollback di Staging:** Diizinkan melakukan reset/re-apply `supabase/migrations/` dari commit Git baseline `main` (`aec37a6` atau revisi terakhir yang disetujui) karena staging tidak berisi arsip resmi produksi.
4. **Penanganan Produksi (Backup & Forward-Fix):** **Dilarang** melakukan destructive rollback (`DROP TABLE`, `TRUNCATE`, atau menghapus `audit_logs`) di produksi jika sudah terdapat data resmi. Gunakan **backup/PITR** sebelum deployment dan terapkan strategi **forward-fix migration** (menambahkan kolom/constraint/policy perbaikan baru secara aditif tanpa membuang histori).
5. **Pemulihan Demo Mode:** Selama cutover produksi belum selesai, aplikasi dapat segera dikembalikan ke Demo Mode melalui environment runtime (`VITE_AUTH_MODE=demo`) dengan `localStoragePersistence` yang tetap utuh, tanpa kehilangan UI maupun alur demonstrasi.

---

## 6. Urutan Eksekusi Tahap 3 & Open Decisions

1. **Tahap 3.1 (Database Foundation):** Eksekusi 11 langkah DDL di atas, ownership `postgres`, `REVOKE` akses `anon`/`authenticated` sebelum RLS siap.
2. **Tahap 3.2 (Security Foundation & RLS):** Pasang helper schema `private`, RLS seluruh 16 tabel, Storage bucket privat `jenjara-attachments` + policy `storage.objects`, trigger immutability `audit_logs`/`audit_export_batches`, dan trigger anti-self-approval.
3. **Tahap 3.3 (RPC, Jobs, & WORM Worker):** Pasang seluruh RPC transaksi (`FOR UPDATE`), job penandaan `OVERDUE` 24 jam Break-Glass, serta konfigurasi worker ekspor WORM eksternal.
4. **Tahap 3.4 (Pre-Flight Verification):** Uji penolakan aturan demo `is_demo_assumption = true` di produksi, eskalasi `Direktur` (`On Hold` vs `executive_authority` aktif), dan seluruh skenario RLS/SoD/Audit sebelum integrasi UI Tahap 4.

**Open Decisions Organisasi (Tidak Menghalangi Migration Pertama — Wajib Sebelum Go-Live Produksi):**
- Threshold nominal resmi pada `approval_rules` (menggantikan aturan demo `is_demo_assumption = true`).
- Personel resmi `executive_authority`, `tech_admin`, `business_policy_admin` (`MAKER`/`CHECKER`), dan `compliance_auditor`.
- Struktur organisasi dan daftar `public.units` resmi.
- Provider penyimpanan eksternal WORM (`S3_OBJECT_LOCK_WORM`, `GCS_BUCKET_LOCK`, atau `SIEM_IMMUTABLE_SINK`) dan kebijakan masa retensi arsip audit.
- Konfirmasi apakah default terkunci visibilitas `direktur` pada `administrative_escalations` dipertahankan atau dibuka read-only.

*(Keputusan teknis — `btree_gist` exclusion constraint non-overlap `approval_rules`/`audit_export_batches` dan pemisahan email lewat `public.directory_profiles` — telah ditetapkan sebagai baseline final.)*

> **Catatan Dokumen Lama:** [SECURITY_AND_AUTH_ARCHITECTURE.md](./SECURITY_AND_AUTH_ARCHITECTURE.md) telah berstatus **`SUPERSEDED`** dan tidak lagi menjadi sumber kebenaran implementasi database/RLS.
