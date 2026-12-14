# JENJARA — Enterprise Database Architecture Specification (Tahap 2D — Final Architecture Freeze)

**Status Dokumen:** **FINAL ARCHITECTURE FREEZE** (Self-Contained Specification — Siap Menuju Tahap 3 setelah Persetujuan)  
**Basis Audit Kode Aktual:** `src/core/types.ts`, `src/core/routingEngine.ts`, `src/core/accessControl.ts`, `src/core/persistence.ts`, `src/core/seedData.ts`, `src/core/formatters.ts`, `src/core/authConfig.ts`, `src/core/supabase.ts`, `src/store/useWorkspaceStore.ts`, dan `src/pages/`  
**Dokumen Terkait:** [ENTITY_RELATIONSHIP.md](./ENTITY_RELATIONSHIP.md), [RLS_POLICY_MATRIX.md](./RLS_POLICY_MATRIX.md), [DATA_MIGRATION_PLAN.md](./DATA_MIGRATION_PLAN.md)  
**Catatan Kepatuhan:** Belum ada SQL, migrasi, tabel, RPC, trigger, atau perubahan kode aplikasi (`src/`) dan Demo Mode yang dijalankan pada tahap ini.

---

## 1. Baseline Keputusan Final (Architecture Freeze)

1. **`executive_authority` Dinamis:** Otoritas di atas Direktur ditetapkan secara dinamis melalui `public.role_assignments (role = 'executive_authority', is_active = true)`. Jika tidak ada pemegang role aktif saat Direktur mengajukan dokumen, pengajuan otomatis masuk status **`On Hold`** dan tercatat di `administrative_escalations`.
2. **Penugasan Role Tata Kelola Dinamis:** Personel `tech_admin`, `business_policy_admin` (`MAKER`), `business_policy_admin` (`CHECKER`), dan `compliance_auditor` ditetapkan melalui `public.role_assignments` dengan kontrol Separation of Duties (SoD). Identitas personil aktual menunggu struktur resmi organisasi saat provisioning.
3. **Isolasi Ketat Threshold Demo:** Threshold demo (`< Rp1.000.000`, `Rp1.000.000 – < Rp5.000.000`, `>= Rp5.000.000`, maks `Rp1.000.000.000`) berstatus **`is_demo_assumption = true`** dan hanya untuk pengembangan/Demo Mode. **Aturan demo dilarang digunakan untuk pengajuan produksi** sebelum kebijakan resmi disahkan melalui Maker-Checker (`rule_change_requests`).
4. **SLA Post-Use Review Break-Glass Maks 24 Jam:** Sesi Break-Glass berdurasi maks **4 jam**, dan pemeriksaan pasca-penggunaan (`post_review_status`) wajib diselesaikan maks **24 jam** setelah sesi berakhir (`review_due_at = session_ended_at + interval '24 hours'`). Keterlambatan ditandai **`OVERDUE`** dan dieskalasikan tanpa menghapus histori sesi maupun audit.
5. **Menu `Riwayat Persetujuan` bagi `applicant`:** `applicant` memperoleh akses menu `Riwayat Persetujuan` di UI produksi yang membaca `public.submission_timeline_events` untuk pengajuannya sendiri, terpisah total dari `public.audit_logs` internal.
6. **Ekspor Audit Log Eksternal Anti-Manipulasi (`WORM`):** Sistem menyediakan pelacakan batch ekspor (`public.audit_export_batches`) menuju penyimpanan eksternal bersifat *Write-Once-Read-Many (WORM / Object Lock)* di mana administrator aplikasi (`tech_admin` maupun `business_policy_admin`) **tidak memiliki kredensial ubah atau hapus**.
7. **Kebijakan Operasional & Keamanan yang Ditetapkan:**
   - `Kepala Unit` mengakses unit sendiri + pengajuan lintas unit yang ditugaskan secara eksplisit atau delegasi sah.
   - Semua pegawai aktif dapat membuat pengajuan; **self-approval dilarang mutlak**; konflik jalur normal otomatis dieskalasi ke pejabat berikutnya yang sah.
   - `Manajer` dan `Direktur` memperoleh akses baca berdasar penugasan, histori kewenangan, dan kebutuhan pengawasan (*oversight* non-Draft).
   - Delegasi maksimal **90 hari**, **non-transferable**, dapat **dicabut kapan saja (`REVOKED`)**, dan dilarang untuk self-approval.
   - Lampiran maksimal **10 MB/file**, **50 MB total/pengajuan**, **10 file/pengajuan**, format **PDF, JPG, PNG, DOCX, XLSX**, disimpan pada **private storage**.

---

## 2. Pemisahan Role Database Owner/Superuser vs Pengguna Aplikasi

| Lapisan Role | Identitas PostgreSQL | Kepemilikan & Privilege | Penggunaan |
|---|---|---|---|
| **Database Owner / Migration Admin** | `postgres` / `supabase_admin` | Pemilik seluruh 16 tabel (termasuk `audit_logs` & `audit_export_batches`), trigger, dan schema `private`. | Eksklusif untuk migrasi DDL (`supabase/migrations/`). **Tidak pernah** dipakai runtime klien/browser. |
| **Isolated Server Service** | `service_role` *(bypass RLS)* | Dibatasi hanya untuk Auth Admin provisioning, cron deteksi `OVERDUE` Break-Glass, dan worker ekspor WORM eksternal. | **Tidak pernah** dikirim ke bundle Vite (`VITE_*`) atau dipakai membypass alur bisnis UI. |
| **Application Authenticated** | `authenticated` | Hak baca/tulis minimal (`SELECT` ber-RLS + eksekusi RPC bisnis). **Tidak memiliki** hak `INSERT/UPDATE/DELETE/TRUNCATE` pada `audit_logs` & `audit_export_batches`. | Seluruh pengguna aplikasi (`applicant` s.d. `compliance_auditor`). |
| **Anonymous** | `anon` | Ditolak total (`0` akses ke seluruh 16 tabel & private storage). | Pengunjung sebelum login. |

---

## 3. Arsitektur Entitas Final: 16 Tabel Inti di Schema `public`

| No | Tabel | Domain | Fungsi Kunci |
|---:|---|---|---|
| 1 | `public.units` | Organisasi | Master unit/divisi organisasi. |
| 2 | `public.profiles` | Identitas | Profil pegawai (`1:1` dengan `auth.users`). |
| 3 | `public.role_assignments` | Otorisasi & SoD | Role operasional + tata kelola (`tech_admin`, `business_policy_admin` `MAKER`/`CHECKER`, `compliance_auditor`, `executive_authority`). |
| 4 | `public.authority_delegations` | Delegasi | Pelimpahan wewenang maks **90 hari**, non-transferable, revocable, anti-self-approval. |
| 5 | `public.approval_rules` | Routing Engine | Aturan berversi dengan `is_demo_assumption`, `effective_from`, `effective_to`, dan jejak `source_change_request_id`. |
| 6 | `public.approval_rule_steps` | Routing Engine | Tahapan (`kepala_unit`, `manajer`, `direktur`, `executive_authority`) per versi aturan. |
| 7 | `public.rule_change_requests` | Maker-Checker | Usulan & pengesahan aturan resmi oleh Maker dan Checker berbeda orang. |
| 8 | `public.submissions` | Workflow Inti | Dokumen pengajuan + snapshot aturan + status `On Hold`. |
| 9 | `public.submission_approvals` | Workflow Inti | Snapshot tahap, metadata eskalasi konflik, dan `delegation_id`. |
| 10 | `public.administrative_escalations` | Eskalasi Admin | Tiket penahanan pengajuan `On Hold` saat belum ada otoritas sah. |
| 11 | `public.submission_attachments` | Lampiran | Metadata berkas di bucket privat (maks 10 file, 10 MB/file, 50 MB/pengajuan, 5 format). |
| 12 | `public.submission_timeline_events` | Timeline Pengguna | Histori kronologis aman untuk `applicant` (`Riwayat Persetujuan` milik sendiri) & penyetuju terkait. |
| 13 | `public.audit_logs` | Audit Internal | Log forensik/kepatuhan **append-only & immutable** (`seq_no`, `before_state`, `after_state`, `metadata`). |
| 14 | `public.audit_export_batches` | Ekspor WORM | Buku besar batch ekspor `audit_logs` (`from_seq_no..to_seq_no`, `sha256_digest`, target WORM eksternal). |
| 15 | `public.notifications` | Notifikasi | Notifikasi per pengguna (`recipient_id`). |
| 16 | `public.break_glass_sessions` | Break-Glass | Sesi darurat maks **4 jam** + deadline post-review **24 jam** + status **`OVERDUE`** & eskalasi. |

### Entitas yang Sengaja Tidak Dipisah
- **`roles` / `permissions`:** Divalidasi lewat constraint domain + SoD di `role_assignments` tanpa membebani join RLS.
- **`submission_approval_routes`:** Kardinalitas `1:1` dengan `submissions` sehingga tercakup oleh snapshot di `submissions` + `submission_approvals`.
- **`approval_actions`:** Tercakup oleh status keputusan pada `submission_approvals`, `submission_timeline_events`, dan `audit_logs`.

---

## 4. Spesifikasi Lengkap Kolom, Constraint, & Index (16 Tabel)

> **Standar PostgreSQL:** Primary Key `uuid` (bukan perlindungan IDOR — seluruh akses baris dikontrol RLS), `numeric(15,2)` untuk nilai uang, `timestamptz` untuk seluruh timestamp, indeks wajib pada setiap Foreign Key.

### 4.1 `public.units`
| Kolom | Tipe | Nullability | Default | Constraint & Keterangan |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` |
| `code` | `text` | `NOT NULL` | — | `UNIQUE`, `CHECK (char_length(trim(code)) BETWEEN 2 AND 16)` |
| `name` | `text` | `NOT NULL` | — | `CHECK (char_length(trim(name)) BETWEEN 2 AND 120)` |
| `is_active` | `boolean` | `NOT NULL` | `true` | Nonaktif lunak |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Timestamp pembuatan |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | Timestamp pembaruan |

**Index:** `units_pkey (id)`, `units_code_uidx (code)`, `units_active_idx (is_active) WHERE is_active = true`.

### 4.2 `public.profiles`
| Kolom | Tipe | Nullability | Default | Constraint & Keterangan |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | — | `PRIMARY KEY`, `FK REFERENCES auth.users(id) ON DELETE CASCADE` |
| `full_name` | `text` | `NOT NULL` | — | `CHECK (char_length(trim(full_name)) BETWEEN 2 AND 120)` |
| `email` | `text` | `NOT NULL` | — | `UNIQUE`, `CHECK (email = lower(trim(email)) AND char_length(trim(email)) >= 3)` |
| `job_title` | `text` | `NOT NULL` | `'Pegawai'` | Jabatan tampilan |
| `unit_id` | `uuid` | `NULL` | — | `FK REFERENCES public.units(id) ON DELETE RESTRICT`, `CHECK (role <> 'kepala_unit' OR unit_id IS NOT NULL)` |
| `avatar_initials` | `text` | `NOT NULL` | `''` | `CHECK (char_length(avatar_initials) <= 4)` |
| `avatar_bg` | `text` | `NOT NULL` | `'from-primary to-[#5B9EE8]'` | Token gradien UI |
| `is_active` | `boolean` | `NOT NULL` | `true` | Nonaktif pegawai tanpa memutus histori |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Timestamp pembuatan |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | Timestamp pembaruan |

**Index:** `profiles_pkey (id)`, `profiles_email_uidx (lower(email))`, `profiles_unit_id_idx (unit_id)`.

### 4.3 `public.role_assignments`
| Kolom | Tipe | Nullability | Default | Constraint & Keterangan |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` |
| `user_id` | `uuid` | `NOT NULL` | — | `FK REFERENCES public.profiles(id) ON DELETE CASCADE` |
| `role` | `text` | `NOT NULL` | — | `CHECK (role IN ('applicant','kepala_unit','manajer','direktur','executive_authority','tech_admin','business_policy_admin','compliance_auditor'))` |
| `policy_capability` | `text` | `NULL` | — | `CHECK ((role = 'business_policy_admin' AND policy_capability IS NOT NULL AND policy_capability IN ('MAKER','CHECKER')) OR (role <> 'business_policy_admin' AND policy_capability IS NULL))` |
| `unit_id` | `uuid` | `NULL` | — | `FK REFERENCES public.units(id) ON DELETE RESTRICT`, `CHECK (role <> 'kepala_unit' OR unit_id IS NOT NULL)` |
| `is_active` | `boolean` | `NOT NULL` | `true` | Penanda assignment aktif |
| `assigned_by` | `uuid` | `NULL` | — | `FK REFERENCES public.profiles(id) ON DELETE SET NULL` |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Timestamp penugasan |
| `revoked_at` | `timestamptz` | `NULL` | — | Timestamp pencabutan |

**Aturan SoD Server-Side (Trigger `BEFORE INSERT OR UPDATE` + `pg_advisory_xact_lock(hashtext(user_id::text))`):** `tech_admin` dan `compliance_auditor` saling eksklusif terhadap satu sama lain dan terhadap role approver/policy; satu `business_policy_admin` tidak boleh merangkap `MAKER` dan `CHECKER`. *(Ditegakkan lewat trigger/RPC, bukan `CHECK` lintas baris.)*  
**Index:** `role_assignments_active_uidx (user_id, role, COALESCE(unit_id, '00000000-0000-0000-0000-000000000000'::uuid)) WHERE is_active = true`, `role_assignments_user_active_idx (user_id, role, policy_capability) WHERE is_active = true`, `role_assignments_unit_id_idx (unit_id)`, `role_assignments_assigned_by_idx (assigned_by)`.

### 4.4 `public.authority_delegations`
| Kolom | Tipe | Nullability | Default | Constraint & Keterangan |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` |
| `delegator_id` | `uuid` | `NOT NULL` | — | `FK REFERENCES public.profiles(id) ON DELETE RESTRICT` |
| `delegate_id` | `uuid` | `NOT NULL` | — | `FK REFERENCES public.profiles(id) ON DELETE RESTRICT` |
| `role` | `text` | `NOT NULL` | — | `CHECK (role IN ('kepala_unit','manajer','direktur','executive_authority'))` |
| `unit_id` | `uuid` | `NULL` | — | `FK REFERENCES public.units(id) ON DELETE RESTRICT`, `CHECK (role <> 'kepala_unit' OR unit_id IS NOT NULL)` |
| `reason` | `text` | `NOT NULL` | — | `CHECK (char_length(trim(reason)) BETWEEN 10 AND 500)` |
| `valid_from` | `timestamptz` | `NOT NULL` | — | Mulai berlaku |
| `valid_until` | `timestamptz` | `NOT NULL` | — | `CHECK (valid_until > valid_from AND valid_until <= valid_from + interval '90 days')` |
| `status` | `text` | `NOT NULL` | `'ACTIVE'` | `CHECK (status IN ('ACTIVE','REVOKED','EXPIRED'))` |
| `created_by` | `uuid` | `NOT NULL` | — | `FK REFERENCES public.profiles(id) ON DELETE RESTRICT` |
| `revoked_by` | `uuid` | `NULL` | — | `FK REFERENCES public.profiles(id) ON DELETE RESTRICT` |
| `revoked_at` | `timestamptz` | `NULL` | — | Waktu pencabutan |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Timestamp pembuatan |

**Constraint Tambahan:** `CHECK (delegator_id <> delegate_id)`, `CHECK ((status = 'REVOKED' AND revoked_by IS NOT NULL AND revoked_at IS NOT NULL) OR (status <> 'REVOKED' AND revoked_by IS NULL AND revoked_at IS NULL))`, non-transferable (RPC mewajibkan kepemilikan langsung di `role_assignments`).  
**Index:** `authority_delegations_delegate_active_idx (delegate_id, role, valid_from, valid_until) WHERE status = 'ACTIVE'`, `authority_delegations_delegator_idx (delegator_id, status)`, `authority_delegations_unit_idx (unit_id)`, `authority_delegations_created_by_idx (created_by)`, `authority_delegations_revoked_by_idx (revoked_by)`.

### 4.5 `public.rule_change_requests`
| Kolom | Tipe | Nullability | Default | Constraint & Keterangan |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` |
| `target_rule_code` | `text` | `NOT NULL` | — | Kode aturan sasaran |
| `proposed_version` | `integer` | `NOT NULL` | — | `CHECK (proposed_version >= 1)` |
| `proposed_payload` | `jsonb` | `NOT NULL` | — | Definisi rentang nominal & `steps[]` |
| `effective_from` | `timestamptz` | `NOT NULL` | — | Tanggal efektif usulan (`>= now()` saat disetujui) |
| `change_reason` | `text` | `NOT NULL` | — | `CHECK (char_length(trim(change_reason)) >= 10)` |
| `maker_id` | `uuid` | `NOT NULL` | — | `FK REFERENCES public.profiles(id) ON DELETE RESTRICT` |
| `checker_id` | `uuid` | `NULL` | — | `FK REFERENCES public.profiles(id) ON DELETE RESTRICT` |
| `status` | `text` | `NOT NULL` | `'PENDING_CHECKER'` | `CHECK (status IN ('PENDING_CHECKER','APPROVED','REJECTED','CANCELLED'))` |
| `decision_note` | `text` | `NULL` | — | Catatan Checker |
| `decided_at` | `timestamptz` | `NULL` | — | Waktu keputusan Checker |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Waktu usulan |

**Constraint Maker-Checker:** `CHECK (checker_id IS NULL OR checker_id <> maker_id)`, `CHECK ((status IN ('APPROVED','REJECTED') AND checker_id IS NOT NULL AND decided_at IS NOT NULL) OR (status IN ('PENDING_CHECKER','CANCELLED') AND checker_id IS NULL AND decided_at IS NULL))`.  
**Index:** `rule_change_requests_status_idx (status, created_at DESC)`, `rule_change_requests_maker_idx (maker_id)`, `rule_change_requests_checker_idx (checker_id)`.

### 4.6 `public.approval_rules` & `public.approval_rule_steps`
- **`approval_rules`**:
  - Kolom: `id uuid PK`, `rule_code text NOT NULL`, `version integer NOT NULL CHECK (version >= 1)`, `name text NOT NULL`, `description text NOT NULL`, `min_amount numeric(15,2) NOT NULL CHECK (min_amount >= 0)`, `max_amount numeric(15,2) NULL CHECK (max_amount IS NULL OR max_amount > min_amount)`, `is_active boolean NOT NULL DEFAULT true`, `is_demo_assumption boolean NOT NULL DEFAULT false`, `effective_from timestamptz NOT NULL DEFAULT now()`, `effective_to timestamptz NULL CHECK (effective_to IS NULL OR effective_to > effective_from)`, `source_change_request_id uuid NULL FK -> rule_change_requests(id) ON DELETE RESTRICT`, `created_by uuid NULL FK -> profiles(id) ON DELETE SET NULL`, `created_at timestamptz NOT NULL DEFAULT now()`.
  - **Blokade Demo & Anti-Overlap Produksi:** `CHECK (is_demo_assumption = true OR source_change_request_id IS NOT NULL)`, `EXCLUDE USING gist (rule_code WITH =, numrange(min_amount, max_amount, '[)') WITH &&, tstzrange(effective_from, effective_to, '[)') WITH &&) WHERE (is_active = true AND is_demo_assumption = false)` *(membutuhkan ekstensi `btree_gist`)*, dan di RPC produksi wajib `rule.is_demo_assumption = false AND rule.is_active = true`.
  - Index: `approval_rules_code_version_uidx (rule_code, version)`, `approval_rules_active_range_idx (is_active, is_demo_assumption, min_amount, max_amount, effective_from, effective_to) WHERE is_active = true`, `approval_rules_change_req_idx (source_change_request_id)`, `approval_rules_created_by_idx (created_by)`.
- **`approval_rule_steps`**:
  - Kolom: `id uuid PK`, `rule_id uuid NOT NULL FK -> approval_rules(id) ON DELETE CASCADE`, `step_order integer NOT NULL CHECK (step_order >= 1)`, `approver_level text NOT NULL CHECK (approver_level IN ('kepala_unit','manajer','direktur','executive_authority'))`, `role_label text NOT NULL`, `subtitle text NOT NULL`, `default_approver_id uuid NULL FK -> profiles(id) ON DELETE SET NULL`, `created_at timestamptz NOT NULL DEFAULT now()`.
  - Index: `approval_rule_steps_rule_order_uidx (rule_id, step_order)`, `approval_rule_steps_rule_level_uidx (rule_id, approver_level)`, `approval_rule_steps_default_approver_idx (default_approver_id)`.

### 4.7 `public.submissions`
| Kolom | Tipe | Nullability | Default | Constraint & Keterangan |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` |
| `submission_number` | `text` | `NOT NULL` | — | `UNIQUE`, format `'PJ-YYYY-NNN'` via server `SEQUENCE` |
| `applicant_id` | `uuid` | `NOT NULL` | — | `FK REFERENCES public.profiles(id) ON DELETE RESTRICT` |
| `unit_id` | `uuid` | `NOT NULL` | — | `FK REFERENCES public.units(id) ON DELETE RESTRICT` |
| `title` | `text` | `NOT NULL` | — | `CHECK (char_length(trim(title)) BETWEEN 4 AND 140)` |
| `submission_type` | `text` | `NOT NULL` | — | `CHECK (submission_type IN ('Pengadaan Barang','Pengadaan Perangkat','Kegiatan & Acara','Perjalanan Dinas','Operasional & ATK','Lisensi & Layanan'))` |
| `amount` | `numeric(15, 2)` | `NOT NULL` | — | `CHECK (amount > 0)` *(validasi minimum/maksimum nominal ditegakkan dinamis terhadap aturan resmi aktif di `approval_rules`; batas demo Rp1.000–Rp1.000.000.000 tidak di-hardcode di produksi)* |
| `description` | `text` | `NOT NULL` | — | `CHECK (char_length(trim(description)) BETWEEN 10 AND 1000)` |
| `status` | `text` | `NOT NULL` | `'Draft'` | `CHECK (status IN ('Draft','Pending','In Review','On Hold','Approved','Rejected','Cancelled'))` |
| `rule_id` | `uuid` | `NOT NULL` | — | `FK REFERENCES public.approval_rules(id) ON DELETE RESTRICT` |
| `rule_version` | `integer` | `NOT NULL` | — | Snapshot versi aturan |
| `rule_name_snapshot` | `text` | `NOT NULL` | — | Snapshot nama aturan |
| `current_step_order` | `integer` | `NULL` | — | `CHECK (current_step_order IS NULL OR current_step_order >= 1)` |
| `hold_reason` | `text` | `NULL` | — | Wajib terisi jika `status = 'On Hold'` |
| `submitted_at` | `timestamptz` | `NULL` | — | Waktu submit |
| `completed_at` | `timestamptz` | `NULL` | — | Waktu status terminal |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Timestamp pembuatan |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | Timestamp pembaruan |

**Constraint Integritas State `submissions`:**
```sql
CHECK (
  (status = 'Draft' AND current_step_order IS NULL AND hold_reason IS NULL AND submitted_at IS NULL AND completed_at IS NULL)
  OR (status IN ('Pending', 'In Review') AND current_step_order IS NOT NULL AND hold_reason IS NULL AND submitted_at IS NOT NULL AND completed_at IS NULL)
  OR (status = 'On Hold' AND current_step_order IS NULL AND hold_reason IS NOT NULL AND submitted_at IS NOT NULL AND completed_at IS NULL)
  OR (status IN ('Approved', 'Rejected') AND current_step_order IS NULL AND hold_reason IS NULL AND submitted_at IS NOT NULL AND completed_at IS NOT NULL)
  OR (status = 'Cancelled' AND current_step_order IS NULL AND hold_reason IS NULL AND completed_at IS NOT NULL)
)
```

**Index:** `submissions_pkey (id)`, `submissions_number_uidx (submission_number)`, `submissions_applicant_created_idx (applicant_id, created_at DESC)`, `submissions_unit_status_idx (unit_id, status, updated_at DESC)`, `submissions_rule_id_idx (rule_id)`, `submissions_active_status_idx (status, updated_at DESC) WHERE status IN ('Pending','In Review','On Hold')`.

### 4.8 `public.submission_approvals`
| Kolom | Tipe | Nullability | Default | Constraint & Keterangan |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` |
| `submission_id` | `uuid` | `NOT NULL` | — | `FK REFERENCES public.submissions(id) ON DELETE CASCADE` |
| `step_order` | `integer` | `NOT NULL` | — | `CHECK (step_order >= 1)` |
| `approver_level` | `text` | `NOT NULL` | — | `CHECK (approver_level IN ('kepala_unit','manajer','direktur','executive_authority'))` |
| `original_approver_level` | `text` | `NULL` | — | Jenjang sebelum eskalasi konflik |
| `is_escalated` | `boolean` | `NOT NULL` | `false` | Penanda tahap hasil eskalasi |
| `escalation_reason` | `text` | `NULL` | — | Alasan eskalasi |
| `role_label_snapshot` | `text` | `NOT NULL` | — | Snapshot label |
| `subtitle_snapshot` | `text` | `NOT NULL` | — | Snapshot subtitle |
| `assigned_approver_id` | `uuid` | `NULL` | — | `FK REFERENCES public.profiles(id) ON DELETE RESTRICT` |
| `assigned_approver_name_snapshot` | `text` | `NOT NULL` | — | Snapshot nama |
| `status` | `text` | `NOT NULL` | `'Waiting'` | `CHECK (status IN ('Waiting','Current','Approved','Rejected','Skipped'))` |
| `decided_by` | `uuid` | `NULL` | — | `FK REFERENCES public.profiles(id) ON DELETE RESTRICT` (wajib `<> submissions.applicant_id`) |
| `delegation_id` | `uuid` | `NULL` | — | `FK REFERENCES public.authority_delegations(id) ON DELETE RESTRICT` |
| `decided_at` | `timestamptz` | `NULL` | — | Waktu keputusan |
| `decision_note` | `text` | `NULL` | — | Catatan (`>= 5` karakter jika `Rejected`) |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Timestamp pembuatan |

**Constraint Integritas Keputusan & Eskalasi `submission_approvals`:**
- `CHECK ((is_escalated = false AND original_approver_level IS NULL AND escalation_reason IS NULL) OR (is_escalated = true AND original_approver_level IS NOT NULL AND char_length(trim(escalation_reason)) >= 5))` — kedua arah eskalasi terkunci ketat.
- `CHECK ((status <> 'Rejected') OR (decision_note IS NOT NULL AND char_length(trim(decision_note)) >= 5))` — penolakan wajib menyertakan alasan minimal 5 karakter.
- `CHECK ((status IN ('Approved','Rejected') AND decided_by IS NOT NULL AND decided_at IS NOT NULL) OR (status IN ('Waiting','Current','Skipped') AND decided_by IS NULL AND decided_at IS NULL AND delegation_id IS NULL))` — konsistensi aktor, waktu keputusan, dan referensi delegasi terhadap status tahap.
- Sabuk pengaman anti-self-approval lintas tabel: trigger `BEFORE INSERT OR UPDATE` menolak `decided_by` apabila sama dengan `submissions.applicant_id`.

**Index:** `submission_approvals_sub_step_uidx (submission_id, step_order)`, `submission_approvals_one_current_uidx (submission_id) WHERE status = 'Current'`, `submission_approvals_inbox_idx (approver_level, status, submission_id) WHERE status = 'Current'`, `submission_approvals_assigned_idx (assigned_approver_id, status)`, `submission_approvals_decided_by_idx (decided_by)`, `submission_approvals_delegation_idx (delegation_id)`.

### 4.9 `public.administrative_escalations`
| Kolom | Tipe | Nullability | Default | Constraint & Keterangan |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` |
| `submission_id` | `uuid` | `NOT NULL` | — | `FK REFERENCES public.submissions(id) ON DELETE CASCADE` |
| `blocked_step_order` | `integer` | `NULL` | — | Tahap yang tertahan |
| `reason_code` | `text` | `NOT NULL` | — | `CHECK (reason_code IN ('NO_EXECUTIVE_AUTHORITY_CONFIGURED','NO_ACTIVE_APPROVER','SELF_APPROVAL_CHAIN_EXHAUSTED','UNIT_HEAD_UNASSIGNED','DELEGATION_CONFLICT'))` |
| `reason_detail` | `text` | `NOT NULL` | — | Detail kendala |
| `status` | `text` | `NOT NULL` | `'OPEN'` | `CHECK (status IN ('OPEN','RESOLVED','RETURNED_TO_APPLICANT','CANCELLED'))` |
| `resolved_by` | `uuid` | `NULL` | — | `FK REFERENCES public.profiles(id) ON DELETE RESTRICT` |
| `assigned_override_approver_id` | `uuid` | `NULL` | — | `FK REFERENCES public.profiles(id) ON DELETE RESTRICT` |
| `resolution_note` | `text` | `NULL` | — | Catatan resolusi |
| `resolved_at` | `timestamptz` | `NULL` | — | Waktu penyelesaian |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Timestamp penahanan |

**Constraint `administrative_escalations`:**
- `CHECK ((status = 'OPEN' AND resolved_by IS NULL AND resolved_at IS NULL AND assigned_override_approver_id IS NULL) OR (status = 'RESOLVED' AND resolved_by IS NOT NULL AND resolved_at IS NOT NULL AND assigned_override_approver_id IS NOT NULL AND char_length(trim(COALESCE(resolution_note,''))) >= 5) OR (status IN ('RETURNED_TO_APPLICANT','CANCELLED') AND resolved_by IS NOT NULL AND resolved_at IS NOT NULL))`
- Anti-self-approval lintas tabel: trigger/RPC memverifikasi `assigned_override_approver_id <> submissions.applicant_id`.

**Index:** `admin_escalations_open_uidx (submission_id) WHERE status = 'OPEN'`, `admin_escalations_status_idx (status, created_at DESC)`, `admin_escalations_resolved_by_idx (resolved_by)`, `admin_escalations_override_idx (assigned_override_approver_id)`.

### 4.10 `public.submission_attachments`
- Kolom: `id uuid PK`, `submission_id uuid NOT NULL FK -> submissions(id) ON DELETE CASCADE`, `storage_bucket text NOT NULL DEFAULT 'jenjara-attachments' CHECK (storage_bucket = 'jenjara-attachments')`, `storage_path text NULL CHECK (storage_path IS NULL OR (storage_path !~ '\.\.' AND storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}_[^/]+$'))`, `file_name text NOT NULL CHECK (char_length(trim(file_name)) BETWEEN 1 AND 255)`, `size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760)`, `mime_type text NOT NULL CHECK (mime_type IN ('application/pdf','image/jpeg','image/png','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'))`, `is_demo_placeholder boolean NOT NULL DEFAULT false`, `uploaded_by uuid NOT NULL FK -> profiles(id) ON DELETE RESTRICT`, `created_at timestamptz NOT NULL DEFAULT now()`.
- **Konsistensi Placeholder Demo:** `CHECK (is_demo_placeholder = true OR storage_path IS NOT NULL)`; RPC produksi (`rpc_register_attachment`) selalu menetapkan `is_demo_placeholder = false` dan menolak objek fisik yang belum ada.
- **Konfigurasi Bucket Privat (`jenjara-attachments`):** `public = false`, `file_size_limit = 10485760` (10 MB), `allowed_mime_types` tepat 5 MIME di atas.
- **Agregat Transaksional Anti-Race (Parallel Upload):** `rpc_register_attachment` **wajib** mengunci baris induk `SELECT ... FROM public.submissions WHERE id = p_submission_id FOR UPDATE` sebelum memeriksa `COUNT(*) < 10` dan `COALESCE(SUM(size_bytes),0) + p_size_bytes <= 52428800`.
- **Prosedur Orphan Object:** Jika unggah ke Storage berhasil tetapi `rpc_register_attachment` gagal, worker pembersihan terjadwal menghapus `storage.objects` di `jenjara-attachments` yang tidak memiliki pasangan baris di `submission_attachments` dan berumur `> 1 jam`.
- **Index:** `submission_attachments_path_uidx (storage_bucket, storage_path) WHERE storage_path IS NOT NULL`, `submission_attachments_sub_idx (submission_id, created_at)`, `submission_attachments_uploaded_by_idx (uploaded_by)`.

### 4.11 `public.submission_timeline_events`
- Kolom: `id uuid PK`, `submission_id uuid NOT NULL FK -> submissions(id) ON DELETE CASCADE`, `event_type text NOT NULL CHECK (event_type IN ('CREATED','SUBMITTED','ESCALATED','ON_HOLD','RESUMED','APPROVED_STEP','APPROVED_FINAL','REJECTED','CANCELLED'))`, `actor_display_name text NOT NULL`, `actor_role_label text NOT NULL`, `old_status text NULL CHECK (old_status IS NULL OR old_status IN ('Draft','Pending','In Review','On Hold','Approved','Rejected','Cancelled'))`, `new_status text NOT NULL CHECK (new_status IN ('Draft','Pending','In Review','On Hold','Approved','Rejected','Cancelled'))`, `summary_note text NOT NULL`, `occurred_at timestamptz NOT NULL DEFAULT now()`.
- Menjadi sumber resmi menu **Riwayat Persetujuan** milik `applicant` (hanya untuk `submissions.applicant_id = auth.uid()`).
- **Index:** `submission_timeline_sub_time_idx (submission_id, occurred_at ASC)`.

### 4.12 `public.audit_logs` (Immutable)
- Kolom: `id uuid PK`, `seq_no bigint GENERATED ALWAYS AS IDENTITY UNIQUE`, `event_category text NOT NULL CHECK (event_category IN ('WORKFLOW','DELEGATION','RULE_GOVERNANCE','ACCESS_CONTROL','ADMIN_ESCALATION','BREAK_GLASS','ATTACHMENT'))`, `action text NOT NULL`, `submission_id uuid NULL FK -> submissions(id) ON DELETE RESTRICT`, `submission_number_snapshot text NULL`, `submission_title_snapshot text NULL`, `actor_id uuid NOT NULL FK -> profiles(id) ON DELETE RESTRICT`, `actor_name_snapshot text NOT NULL`, `actor_role_snapshot text NOT NULL`, `old_status text NULL`, `new_status text NULL`, `note text NOT NULL DEFAULT ''`, `before_state jsonb NULL`, `after_state jsonb NULL`, `metadata jsonb NOT NULL DEFAULT '{}'::jsonb`, `created_at timestamptz NOT NULL DEFAULT now()`.
- **Index:** `audit_logs_pkey (id)`, `audit_logs_seq_uidx (seq_no)`, `audit_logs_created_desc_idx (created_at DESC)`, `audit_logs_category_created_idx (event_category, created_at DESC)`, `audit_logs_submission_idx (submission_id, created_at ASC) WHERE submission_id IS NOT NULL`, `audit_logs_actor_idx (actor_id, created_at DESC)`.

### 4.13 `public.audit_export_batches` (Ekspor WORM Eksternal)
| Kolom | Tipe | Nullability | Default | Constraint & Keterangan |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` |
| `from_seq_no` | `bigint` | `NOT NULL` | — | Nomor urut awal `audit_logs.seq_no` |
| `to_seq_no` | `bigint` | `NOT NULL` | — | `CHECK (to_seq_no >= from_seq_no)` |
| `record_count` | `integer` | `NOT NULL` | — | `CHECK (record_count >= 1 AND record_count::bigint <= to_seq_no - from_seq_no + 1)`; jumlah aktual diverifikasi RPC terhadap baris audit dalam rentang, dengan gap sequence dicatat pada manifest |
| `sha256_digest` | `text` | `NOT NULL` | — | Checksum payload ekspor |
| `external_provider` | `text` | `NOT NULL` | — | Mis. `'S3_OBJECT_LOCK_WORM'`, `'GCS_BUCKET_LOCK'`, `'SIEM_IMMUTABLE_SINK'` |
| `external_object_uri` | `text` | `NOT NULL` | — | Path arsip eksternal berproteksi WORM (administrator aplikasi tidak punya hak ubah/hapus) |
| `exported_by_worker` | `text` | `NOT NULL` | — | Identitas worker terisolasi |
| `status` | `text` | `NOT NULL` | `'EXPORTED'` | `CHECK (status IN ('EXPORTED','VERIFIED','FAILED'))` — `'EXPORTED'` = `PutObject` sukses menunggu verifikasi baca balik; `'VERIFIED'` = keberadaan objek & SHA-256 terverifikasi independen; `'FAILED'` = gagal sebelum commit (diizinkan retry tanpa mengunci rentang) |
| `exported_at` | `timestamptz` | `NOT NULL` | `now()` | Timestamp ekspor |

**Constraint Integritas & Catatan WORM:**
- `EXCLUDE USING gist (int8range(from_seq_no, to_seq_no, '[]') WITH &&) WHERE (status IN ('EXPORTED','VERIFIED'))` — mencegah overlap rentang yang sudah terkirim/terverifikasi sambil tetap mengizinkan retry batch `'FAILED'`.
- **Penanganan Gap `seq_no`:** PostgreSQL `IDENTITY` dapat menghasilkan gap akibat transaksi yang di-`ROLLBACK`; `record_count` wajib mencatat jumlah baris aktual dalam rentang (boleh `< to_seq_no - from_seq_no + 1`) dan metadata daftar gap dicatat pada manifest ekspor.
- **Catatan Keamanan:** `sha256_digest` **hanya mendeteksi modifikasi (integritas)**, **bukan** menjamin immutability; immutability sejati berasal dari Object Lock WORM eksternal + pemisahan IAM sehingga administrator aplikasi tidak memiliki izin hapus/timpa.

**Index:** `audit_export_batches_seq_idx (from_seq_no, to_seq_no)`, `audit_export_batches_time_idx (exported_at DESC)`.

### 4.14 `public.notifications`
- Kolom: `id uuid PK`, `recipient_id uuid NOT NULL FK -> profiles(id) ON DELETE CASCADE`, `submission_id uuid NULL FK -> submissions(id) ON DELETE CASCADE`, `title text NOT NULL`, `message text NOT NULL`, `tone text NOT NULL DEFAULT 'info' CHECK (tone IN ('info','success','warning','danger'))`, `is_read boolean NOT NULL DEFAULT false`, `read_at timestamptz NULL`, `created_at timestamptz NOT NULL DEFAULT now()`.
- **Index:** `notifications_recipient_unread_idx (recipient_id, is_read, created_at DESC)`, `notifications_submission_idx (submission_id)`.

### 4.15 `public.break_glass_sessions` (Maks 4 Jam + Post-Review 24 Jam + `OVERDUE`)
| Kolom | Tipe | Nullability | Default | Constraint & Keterangan |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` |
| `requester_id` | `uuid` | `NOT NULL` | — | `FK REFERENCES public.profiles(id) ON DELETE RESTRICT` |
| `approved_by` | `uuid` | `NULL` | — | `FK REFERENCES public.profiles(id) ON DELETE RESTRICT` (`approved_by <> requester_id`) |
| `incident_ticket_ref` | `text` | `NOT NULL` | — | Referensi tiket insiden (`>= 3` karakter) |
| `reason` | `text` | `NOT NULL` | — | `CHECK (char_length(trim(reason)) >= 20)` |
| `access_scope` | `text` | `NOT NULL` | — | `CHECK (access_scope IN ('INCIDENT_SUBMISSION_READ','ESCALATION_DIAGNOSTIC','AUDIT_EXPORT'))` |
| `target_submission_id` | `uuid` | `NULL` | — | `FK REFERENCES public.submissions(id) ON DELETE RESTRICT` |
| `status` | `text` | `NOT NULL` | `'PENDING'` | `CHECK (status IN ('PENDING','ACTIVE','EXPIRED','REVOKED','REJECTED'))` |
| `valid_from` | `timestamptz` | `NULL` | — | Waktu mulai aktif |
| `expires_at` | `timestamptz` | `NULL` | — | `CHECK (expires_at IS NULL OR (valid_from IS NOT NULL AND expires_at > valid_from AND expires_at <= valid_from + interval '4 hours'))` |
| `revoked_by` | `uuid` | `NULL` | — | `FK REFERENCES public.profiles(id) ON DELETE RESTRICT` |
| `revoked_at` | `timestamptz` | `NULL` | — | Waktu pencabutan dini |
| `session_ended_at` | `timestamptz` | `NULL` | — | Diisi `COALESCE(revoked_at, expires_at)` saat sesi selesai |
| `review_due_at` | `timestamptz` | `NULL` | — | `CHECK (review_due_at IS NULL OR (session_ended_at IS NOT NULL AND review_due_at = session_ended_at + interval '24 hours'))` |
| `post_review_status` | `text` | `NULL` | `NULL` | `CHECK (post_review_status IS NULL OR post_review_status IN ('PENDING_REVIEW','OVERDUE','VERIFIED_JUSTIFIED','FLAGGED_VIOLATION'))`; diisi `PENDING_REVIEW` hanya setelah sesi `ACTIVE` berakhir (`EXPIRED`/`REVOKED`) |
| `overdue_marked_at` | `timestamptz` | `NULL` | — | Terisi saat melewati `review_due_at` (`CHECK (post_review_status <> 'OVERDUE' OR overdue_marked_at IS NOT NULL)`) |
| `escalated_to_user_id` | `uuid` | `NULL` | — | `FK REFERENCES public.profiles(id) ON DELETE RESTRICT` |
| `reviewed_by` | `uuid` | `NULL` | — | `FK REFERENCES public.profiles(id) ON DELETE RESTRICT` (`reviewed_by <> requester_id AND reviewed_by <> approved_by`) |
| `reviewed_at` | `timestamptz` | `NULL` | — | Waktu selesai review (histori `overdue_marked_at` tetap utuh) |
| `review_note` | `text` | `NULL` | — | Catatan pemeriksaan auditor |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Timestamp permintaan |

**Constraint Integritas Status & SoD `break_glass_sessions`:**
- `CHECK (approved_by IS NULL OR approved_by <> requester_id)` — melarang self-approval permintaan Break-Glass.
- `CHECK (reviewed_by IS NULL OR (reviewed_by <> requester_id AND reviewed_by <> approved_by))` — pemeriksa pasca-pakai wajib independen.
- `CHECK (status <> 'PENDING' OR (valid_from IS NULL AND expires_at IS NULL AND session_ended_at IS NULL AND review_due_at IS NULL AND post_review_status IS NULL AND overdue_marked_at IS NULL AND escalated_to_user_id IS NULL AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_note IS NULL))`
- `CHECK (status <> 'REJECTED' OR (approved_by IS NOT NULL AND valid_from IS NULL AND expires_at IS NULL AND session_ended_at IS NULL AND review_due_at IS NULL AND post_review_status IS NULL AND overdue_marked_at IS NULL AND escalated_to_user_id IS NULL AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_note IS NULL))`
- `CHECK (status <> 'ACTIVE' OR (approved_by IS NOT NULL AND valid_from IS NOT NULL AND expires_at IS NOT NULL AND expires_at > valid_from AND expires_at <= valid_from + interval '4 hours' AND session_ended_at IS NULL AND review_due_at IS NULL AND post_review_status IS NULL AND overdue_marked_at IS NULL AND escalated_to_user_id IS NULL AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_note IS NULL))`
- `CHECK (status <> 'EXPIRED' OR (approved_by IS NOT NULL AND valid_from IS NOT NULL AND expires_at IS NOT NULL AND session_ended_at = expires_at AND review_due_at = session_ended_at + interval '24 hours' AND post_review_status IN ('PENDING_REVIEW','OVERDUE','VERIFIED_JUSTIFIED','FLAGGED_VIOLATION')))`
- `CHECK (status <> 'REVOKED' OR (approved_by IS NOT NULL AND valid_from IS NOT NULL AND expires_at IS NOT NULL AND revoked_by IS NOT NULL AND revoked_at IS NOT NULL AND session_ended_at = revoked_at AND review_due_at = session_ended_at + interval '24 hours' AND post_review_status IN ('PENDING_REVIEW','OVERDUE','VERIFIED_JUSTIFIED','FLAGGED_VIOLATION')))`
- `CHECK ((status IN ('PENDING','REJECTED','ACTIVE') AND post_review_status IS NULL) OR (status IN ('EXPIRED','REVOKED') AND post_review_status IS NOT NULL AND session_ended_at IS NOT NULL AND review_due_at = session_ended_at + interval '24 hours'))`
- `CHECK (post_review_status IS DISTINCT FROM 'PENDING_REVIEW' OR (overdue_marked_at IS NULL AND escalated_to_user_id IS NULL AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_note IS NULL))`
- `CHECK (post_review_status IS DISTINCT FROM 'OVERDUE' OR (overdue_marked_at IS NOT NULL AND overdue_marked_at > review_due_at AND escalated_to_user_id IS NOT NULL AND reviewed_by IS NULL AND reviewed_at IS NULL))`
- `CHECK (post_review_status NOT IN ('VERIFIED_JUSTIFIED','FLAGGED_VIOLATION') OR (session_ended_at IS NOT NULL AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND char_length(trim(COALESCE(review_note,''))) >= 5))`
- `CHECK (post_review_status IS NOT NULL OR (overdue_marked_at IS NULL AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_note IS NULL))`
- **Trigger Pengaman Transisi:** `BEFORE UPDATE` trigger memblokir reaktivasi sesi dari `EXPIRED`/`REVOKED`/`REJECTED`, perubahan mundur dari `ACTIVE` → `PENDING`, perubahan mundur `post_review_status` ke `PENDING_REVIEW`, serta penghapusan `overdue_marked_at`.

**Index (termasuk seluruh Foreign Key):**
- `break_glass_active_idx (requester_id, status, expires_at) WHERE status = 'ACTIVE'`
- `break_glass_review_due_idx (post_review_status, review_due_at) WHERE post_review_status IN ('PENDING_REVIEW','OVERDUE')`
- `break_glass_requester_idx (requester_id)`
- `break_glass_approved_by_idx (approved_by)`
- `break_glass_revoked_by_idx (revoked_by)`
- `break_glass_reviewed_by_idx (reviewed_by)`
- `break_glass_target_sub_idx (target_submission_id)`
- `break_glass_escalated_to_idx (escalated_to_user_id)`

#### Tabel Transisi State Terpisah `break_glass_sessions`

**1) Lifecycle Sesi Akses (`status`) — Maks 4 Jam:**

| Dari | Ke | Aktor Berwenang | Kondisi & Timestamp Wajib |
|---|---|---|---|
| *(baru)* | `PENDING` | `tech_admin` | Wajib `incident_ticket_ref` (`>= 3` karakter), `reason` (`>= 20` karakter), `access_scope`, `created_at = now()`. |
| `PENDING` | `ACTIVE` | `direktur` / `executive_authority` / `business_policy_admin` (`CHECKER`) | Wajib `approved_by <> requester_id`, `valid_from = now()`, `expires_at <= valid_from + interval '4 hours'`. |
| `PENDING` | `REJECTED` | Otoritas pemberi izin (`<> requester_id`) | Wajib mencatat alasan penolakan di `audit_logs`. |
| `ACTIVE` | `EXPIRED` | Sistem / cron (`service_role`) | Saat `now() > expires_at`; wajib isi `session_ended_at = expires_at` dan `review_due_at = session_ended_at + interval '24 hours'`. |
| `ACTIVE` | `REVOKED` | Pemberi izin / `executive_authority` / `direktur` / `tech_admin` (mencabut miliknya) | Wajib isi `revoked_by`, `revoked_at = now()`, `session_ended_at = revoked_at`, dan `review_due_at = session_ended_at + interval '24 hours'`. |

*Transisi dilarang (`status`):* `ACTIVE` → `PENDING`, `EXPIRED`/`REVOKED`/`REJECTED` → `ACTIVE`, serta perpanjangan `expires_at` melewati `valid_from + interval '4 hours'` (harus membuat sesi baru dengan tiket & persetujuan baru).

**2) Lifecycle Pemeriksaan Pasca-Penggunaan (`post_review_status`) — SLA 24 Jam:**

| Dari | Ke | Aktor Berwenang | Kondisi & Timestamp Wajib |
|---|---|---|---|
| *(sesi berakhir)* | `PENDING_REVIEW` | Sistem | Aktif otomatis begitu `session_ended_at` dan `review_due_at` (`+ 24 jam`) terisi. |
| `PENDING_REVIEW` | `VERIFIED_JUSTIFIED` | `compliance_auditor` independen | `reviewed_by <> requester_id AND reviewed_by <> approved_by`, `now() <= review_due_at`, wajib isi `reviewed_at` & `review_note`. |
| `PENDING_REVIEW` | `FLAGGED_VIOLATION` | `compliance_auditor` independen | Idem di atas; memicu eskalasi temuan di `audit_logs` & notifikasi pimpinan. |
| `PENDING_REVIEW` | `OVERDUE` | Sistem / cron (`service_role`) | Saat `now() > review_due_at` & belum direview; wajib isi `overdue_marked_at = now()`, `escalated_to_user_id`, dan catat ke `audit_logs` tanpa menghapus histori. |
| `OVERDUE` | `VERIFIED_JUSTIFIED` | `compliance_auditor` independen | `reviewed_by <> requester_id AND reviewed_by <> approved_by`, wajib `reviewed_at` & `review_note`; **`overdue_marked_at` tetap dipertahankan**. |
| `OVERDUE` | `FLAGGED_VIOLATION` | `compliance_auditor` independen | Idem di atas; histori keterlambatan tetap tersimpan permanen. |

*Transisi dilarang (`post_review_status`):* `VERIFIED_JUSTIFIED`/`FLAGGED_VIOLATION`/`OVERDUE` → `PENDING_REVIEW`, penghapusan `overdue_marked_at`, dan review oleh `requester_id` atau `approved_by`.

---

## 5. OPEN DECISION Organisasi & Keputusan Teknis Final

### 5.1 Keputusan Teknis yang Telah Ditetapkan (Final Lock)
1. **Overlap `approval_rules` & `audit_export_batches`:** Menggunakan ekstensi `btree_gist` + `EXCLUDE USING gist`. Untuk `approval_rules`, konflik dibatasi pada `rule_code` yang sama, rentang nominal yang beririsan, dan periode efektif `[effective_from, effective_to)` yang beririsan; untuk `audit_export_batches`, konflik dibatasi pada rentang `seq_no` yang statusnya `EXPORTED`/`VERIFIED`, sehingga retry `FAILED` tetap aman.
2. **Isolasi Email pada `profiles`:** Tabel `public.profiles` membatasi `SELECT` penuh (termasuk `email`) hanya ke pemilik akun, `tech_admin`, dan `compliance_auditor`. Kebutuhan tampilan nama/avatar lintas peran dilayani lewat view aman `public.directory_profiles` (tanpa kolom `email`). View dibuat dengan daftar kolom eksplisit tanpa `email`, `security_barrier = true`, dimiliki role database tepercaya yang dapat membaca tabel sumber, lalu `REVOKE ALL ON public.directory_profiles FROM PUBLIC, anon` dan `GRANT SELECT ... TO authenticated`. View tidak menerima parameter identitas pengguna; seluruh kolom yang ditampilkan harus dianggap dapat dibaca oleh seluruh pengguna terautentikasi. Bila kebutuhan bisnis mengharuskan pembatasan direktori per unit, tambahkan filter/RPC berbasis identitas tervalidasi sebelum migration, bukan mengandalkan filter UI.
3. **Visibilitas `direktur` pada `administrative_escalations`:** Ditetapkan **default terkunci** (hanya `business_policy_admin`, `compliance_auditor`, `executive_authority`, dan `applicant_id` terkait) sesuai prinsip *least privilege* hingga organisasi secara resmi menyetujui perluasan pengawasan.

### 5.2 Open Decisions Organisasi (Tidak Menghalangi Migration Pertama — Wajib Sebelum Go-Live Produksi)
1. **OPEN DECISION — Threshold Nominal Resmi:** Rentang nominal & batas minimum/maksimum resmi organisasi pada `approval_rules` (angka demo Rp1 juta, Rp5 juta, maks Rp1 miliar tidak boleh menjadi kebijakan produksi).
2. **OPEN DECISION — Personel `executive_authority`:** Identitas/jabatan resmi pemegang otoritas di atas Direktur.
3. **OPEN DECISION — Penetapan Role Tata Kelola SoD:** Daftar personel resmi untuk `tech_admin`, `business_policy_admin` (`MAKER` & `CHECKER`), dan `compliance_auditor`.
4. **OPEN DECISION — Struktur Organisasi & Unit Resmi:** Daftar definitif `public.units` yang menggantikan 6 unit demo.
5. **OPEN DECISION — Provider WORM & Kebijakan Retensi:** Pemilihan penyedia penyimpanan eksternal *immutable* (`S3_OBJECT_LOCK_WORM`, `GCS_BUCKET_LOCK`, atau `SIEM_IMMUTABLE_SINK`) beserta masa retensi arsip audit.
6. **OPEN DECISION — Perluasan Visibilitas `direktur` pada `administrative_escalations`:** Konfirmasi apakah default terkunci dipertahankan atau dibuka read-only untuk `direktur` non-konflik.

### 5.3 Risiko Terbuka
1. **Aplikasi Runtime Saat Ini Masih Demo Mode:** Sampai Tahap 3 & Tahap 4 dieksekusi, aplikasi berjalan lokal di `localStorage`.
2. **Blokade Akses Lingkungan Supabase:** Koneksi CLI/MCP ke project target `zndjbimzymrmxgcfaebk` / organisasi `bycerrkiwabdlsmslcto` harus tersedia sebelum migration pertama dapat dijalankan.
