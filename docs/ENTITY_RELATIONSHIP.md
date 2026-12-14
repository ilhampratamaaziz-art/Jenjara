# JENJARA — Enterprise Entity Relationship Diagram & State Lifecycle (Tahap 2D — Final Freeze)

**Status Dokumen:** **FINAL ARCHITECTURE FREEZE**  
**Dokumen Terkait:** [DATABASE_ARCHITECTURE.md](./DATABASE_ARCHITECTURE.md), [RLS_POLICY_MATRIX.md](./RLS_POLICY_MATRIX.md), [DATA_MIGRATION_PLAN.md](./DATA_MIGRATION_PLAN.md)

---

## 1. Entity Relationship Diagram (ERD — 16 Tabel Inti)

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 identitas login"
    UNITS ||--o{ PROFILES : "unit asal"
    UNITS ||--o{ ROLE_ASSIGNMENTS : "cakupan unit"
    UNITS ||--o{ AUTHORITY_DELEGATIONS : "cakupan delegasi"
    UNITS ||--o{ SUBMISSIONS : "unit pengaju"

    PROFILES ||--o{ ROLE_ASSIGNMENTS : "memiliki role"
    PROFILES ||--o{ ROLE_ASSIGNMENTS : "menetapkan (assigned_by)"
    PROFILES ||--o{ AUTHORITY_DELEGATIONS : "memberi kuasa (delegator)"
    PROFILES ||--o{ AUTHORITY_DELEGATIONS : "menerima kuasa (delegate)"
    PROFILES ||--o{ RULE_CHANGE_REQUESTS : "mengusulkan (maker)"
    PROFILES ||--o{ RULE_CHANGE_REQUESTS : "menyetujui (checker)"
    PROFILES ||--o{ APPROVAL_RULES : "membuat (created_by)"
    PROFILES ||--o{ APPROVAL_RULE_STEPS : "default approver"
    PROFILES ||--o{ SUBMISSIONS : "mengajukan (applicant)"
    PROFILES ||--o{ SUBMISSION_APPROVALS : "ditugaskan (assigned)"
    PROFILES ||--o{ SUBMISSION_APPROVALS : "memutuskan (decided_by)"
    PROFILES ||--o{ ADMINISTRATIVE_ESCALATIONS : "menangani (resolved_by)"
    PROFILES ||--o{ ADMINISTRATIVE_ESCALATIONS : "pengganti (override_approver)"
    PROFILES ||--o{ SUBMISSION_ATTACHMENTS : "mengunggah (uploaded_by)"
    PROFILES ||--o{ AUDIT_LOGS : "pelaku aksi (actor)"
    PROFILES ||--o{ NOTIFICATIONS : "penerima (recipient)"
    PROFILES ||--o{ BREAK_GLASS_SESSIONS : "meminta (requester)"
    PROFILES ||--o{ BREAK_GLASS_SESSIONS : "mengizinkan (approved_by)"
    PROFILES ||--o{ BREAK_GLASS_SESSIONS : "mencabut (revoked_by)"
    PROFILES ||--o{ BREAK_GLASS_SESSIONS : "eskalasi overdue"
    PROFILES ||--o{ BREAK_GLASS_SESSIONS : "mereview (reviewed_by)"

    RULE_CHANGE_REQUESTS ||--o{ APPROVAL_RULES : "mengesahkan versi resmi"
    APPROVAL_RULES ||--|{ APPROVAL_RULE_STEPS : "memiliki tahap"
    APPROVAL_RULES ||--o{ SUBMISSIONS : "snapshot aturan"

    AUTHORITY_DELEGATIONS ||--o{ SUBMISSION_APPROVALS : "dipakai memutuskan"

    SUBMISSIONS ||--|{ SUBMISSION_APPROVALS : "snapshot tahap jalur"
    SUBMISSIONS ||--o{ ADMINISTRATIVE_ESCALATIONS : "eskalasi administratif"
    SUBMISSIONS ||--o{ SUBMISSION_ATTACHMENTS : "lampiran privat"
    SUBMISSIONS ||--o{ SUBMISSION_TIMELINE_EVENTS : "timeline pengguna"
    SUBMISSIONS ||--o{ AUDIT_LOGS : "audit internal terkait"
    SUBMISSIONS ||--o{ NOTIFICATIONS : "memicu notifikasi"
    SUBMISSIONS ||--o{ BREAK_GLASS_SESSIONS : "target insiden"

    AUDIT_LOGS ||..o{ AUDIT_EXPORT_BATCHES : "relasi logis rentang seq_no (non-FK)"

    AUTH_USERS {
        uuid id PK
        text email
    }

    UNITS {
        uuid id PK
        text code UK
        text name
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    PROFILES {
        uuid id PK,FK
        text full_name
        text email UK
        text job_title
        uuid unit_id FK
        text avatar_initials
        text avatar_bg
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    ROLE_ASSIGNMENTS {
        uuid id PK
        uuid user_id FK
        text role
        text policy_capability
        note: business_policy_admin wajib MAKER atau CHECKER; role lain wajib NULL
        uuid unit_id FK
        boolean is_active
        uuid assigned_by FK
        timestamptz created_at
        timestamptz revoked_at
    }

    AUTHORITY_DELEGATIONS {
        uuid id PK
        uuid delegator_id FK
        uuid delegate_id FK
        text role
        uuid unit_id FK
        text reason
        timestamptz valid_from
        timestamptz valid_until
        text status
        uuid created_by FK
        uuid revoked_by FK
        timestamptz revoked_at
        timestamptz created_at
    }

    RULE_CHANGE_REQUESTS {
        uuid id PK
        text target_rule_code
        integer proposed_version
        jsonb proposed_payload
        timestamptz effective_from
        text change_reason
        uuid maker_id FK
        uuid checker_id FK
        text status
        text decision_note
        timestamptz decided_at
        timestamptz created_at
    }

    APPROVAL_RULES {
        uuid id PK
        text rule_code
        integer version
        text name
        text description
        numeric min_amount
        numeric max_amount
        boolean is_active
        boolean is_demo_assumption
        timestamptz effective_from
        timestamptz effective_to
        uuid source_change_request_id FK
        uuid created_by FK
        timestamptz created_at
    }

    APPROVAL_RULE_STEPS {
        uuid id PK
        uuid rule_id FK
        integer step_order
        text approver_level
        text role_label
        text subtitle
        uuid default_approver_id FK
        timestamptz created_at
    }

    SUBMISSIONS {
        uuid id PK
        text submission_number UK
        uuid applicant_id FK
        uuid unit_id FK
        text title
        text submission_type
        numeric amount
        text description
        text status
        uuid rule_id FK
        integer rule_version
        text rule_name_snapshot
        integer current_step_order
        text hold_reason
        timestamptz submitted_at
        timestamptz completed_at
        timestamptz created_at
        timestamptz updated_at
    }

    SUBMISSION_APPROVALS {
        uuid id PK
        uuid submission_id FK
        integer step_order
        text approver_level
        text original_approver_level
        boolean is_escalated
        text escalation_reason
        text role_label_snapshot
        text subtitle_snapshot
        uuid assigned_approver_id FK
        text assigned_approver_name_snapshot
        text status
        uuid decided_by FK
        uuid delegation_id FK
        timestamptz decided_at
        text decision_note
        timestamptz created_at
    }

    ADMINISTRATIVE_ESCALATIONS {
        uuid id PK
        uuid submission_id FK
        integer blocked_step_order
        text reason_code
        text reason_detail
        text status
        uuid resolved_by FK
        uuid assigned_override_approver_id FK
        text resolution_note
        timestamptz resolved_at
        timestamptz created_at
    }

    SUBMISSION_ATTACHMENTS {
        uuid id PK
        uuid submission_id FK
        text storage_bucket
        text storage_path
        text file_name
        bigint size_bytes
        text mime_type
        boolean is_demo_placeholder
        uuid uploaded_by FK
        timestamptz created_at
    }

    SUBMISSION_TIMELINE_EVENTS {
        uuid id PK
        uuid submission_id FK
        text event_type
        text actor_display_name
        text actor_role_label
        text old_status
        text new_status
        text summary_note
        timestamptz occurred_at
    }

    AUDIT_LOGS {
        uuid id PK
        bigint seq_no UK
        text event_category
        text action
        uuid submission_id FK
        text submission_number_snapshot
        text submission_title_snapshot
        uuid actor_id FK
        text actor_name_snapshot
        text actor_role_snapshot
        text old_status
        text new_status
        text note
        jsonb before_state
        jsonb after_state
        jsonb metadata
        timestamptz created_at
    }

    AUDIT_EXPORT_BATCHES {
        uuid id PK
        bigint from_seq_no
        bigint to_seq_no
        integer record_count
        text sha256_digest
        text external_provider
        text external_object_uri
        text exported_by_worker
        text status
        timestamptz exported_at
    }

    NOTIFICATIONS {
        uuid id PK
        uuid recipient_id FK
        uuid submission_id FK
        text title
        text message
        text tone
        boolean is_read
        timestamptz read_at
        timestamptz created_at
    }

    BREAK_GLASS_SESSIONS {
        uuid id PK
        uuid requester_id FK
        uuid approved_by FK
        text incident_ticket_ref
        text reason
        text access_scope
        uuid target_submission_id FK
        text status
        timestamptz valid_from
        timestamptz expires_at
        timestamptz session_ended_at
        timestamptz review_due_at
        uuid revoked_by FK
        timestamptz revoked_at
        text post_review_status
        timestamptz overdue_marked_at
        uuid escalated_to_user_id FK
        uuid reviewed_by FK
        timestamptz reviewed_at
        text review_note
        timestamptz created_at
    }
```

---

## 2. Lifecycle Status Pengajuan & Siklus Post-Review Break-Glass (24 Jam + Overdue)

### 2.1 State Pengajuan
```mermaid
stateDiagram-v2
    [*] --> Draft : Simpan Draf (CREATED)

    [*] --> Pending : Kirim Langsung & Aturan Resmi Aktif & Ada Approver Sah
    [*] --> OnHold : Kirim Langsung Tanpa Approver Sah (mis. Direktur tanpa executive_authority aktif)

    Draft --> Pending : Kirim Draf & Ada Approver Sah
    Draft --> OnHold : Kirim Draf Tanpa Approver Sah
    Draft --> Cancelled : Batalkan Pemohon

    OnHold --> Pending : Eskalasi Admin Tetapkan Approver Sah
    OnHold --> InReview : Eskalasi Admin Lanjut Tahap Berikutnya
    OnHold --> Cancelled : Dikembalikan / Dibatalkan

    Pending --> InReview : Approve Tahap Menengah
    Pending --> Approved : Approve Tahap Terakhir
    Pending --> Rejected : Reject pada Tahap Aktif
    Pending --> Cancelled : Batalkan Pemohon

    InReview --> InReview : Approve Tahap Menengah
    InReview --> Approved : Approve Tahap Akhir
    InReview --> Rejected : Reject pada Tahap Aktif

    Approved --> [*]
    Rejected --> [*]
    Cancelled --> [*]
```

### 2.2 Siklus Sesi Break-Glass (`status` — Maks 4 Jam)
```mermaid
stateDiagram-v2
    [*] --> PENDING : tech_admin ajukan (tiket + alasan >= 20 char)
    PENDING --> ACTIVE : Disetujui pihak kedua (<> requester_id)\nvalid_from = now(), expires_at <= +4h
    PENDING --> REJECTED : Ditolak pihak kedua (<> requester_id)
    ACTIVE --> EXPIRED : now() > expires_at\nsession_ended_at = expires_at, review_due_at = +24h
    ACTIVE --> REVOKED : Dicabut dini\nrevoked_by, revoked_at, session_ended_at, review_due_at = +24h
    REJECTED --> [*]
    EXPIRED --> [*]
    REVOKED --> [*]
```

*(Transisi dilarang: kembali ke `ACTIVE` dari `EXPIRED`/`REVOKED`/`REJECTED`, kembali ke `PENDING` dari `ACTIVE`, atau memperpanjang `expires_at` melewati batas 4 jam dari `valid_from`.)*

### 2.3 Siklus Post-Use Review Break-Glass (`post_review_status` — Maks 24 Jam)

**Aturan NULL lifecycle:** `post_review_status`, `review_due_at`, dan atribut review/overdue harus tetap `NULL` selama sesi `PENDING`, `REJECTED`, atau `ACTIVE`. Ketika sesi yang telah aktif berakhir (`EXPIRED`/`REVOKED`), sistem mengisi `session_ended_at`, `review_due_at = session_ended_at + 24 jam`, dan `post_review_status = 'PENDING_REVIEW'`. Status `OVERDUE` dan hasil review final hanya sah setelah titik tersebut. `REJECTED` tidak memulai post-use review karena sesi tidak pernah aktif.

```mermaid
stateDiagram-v2
    [*] --> PENDING_REVIEW : Sesi Berakhir (expires_at atau revoked_at)\nreview_due_at = session_ended_at + 24h

    PENDING_REVIEW --> VERIFIED_JUSTIFIED : Auditor Review <= 24 Jam (Sah)
    PENDING_REVIEW --> FLAGGED_VIOLATION : Auditor Review <= 24 Jam (Temuan)
    PENDING_REVIEW --> OVERDUE : Lewat 24 Jam Belum Direview\nCatat overdue_marked_at + Eskalasi + Audit Log

    OVERDUE --> VERIFIED_JUSTIFIED : Auditor Selesaikan Review Terlambat\n(Histori overdue tetap tersimpan)
    OVERDUE --> FLAGGED_VIOLATION : Auditor Selesaikan Review Terlambat + Flagged
```

---

## 3. Kamus Lengkap Relasi & Integritas Referensial (`ON DELETE` — Seluruh 16 Tabel)

| Parent | Child | Kolom FK | `ON DELETE` | Jenis & Alasan Integritas |
|---|---|---|---|---|
| `auth.users` | `profiles` | `id` | `CASCADE` | FK fisik `1:1`; operasional harian gunakan `profiles.is_active = false`. |
| `units` | `profiles` | `unit_id` | `RESTRICT` | FK fisik; unit dengan pegawai aktif/historis tidak boleh dihapus. |
| `units` | `role_assignments` | `unit_id` | `RESTRICT` | FK fisik; menjaga histori cakupan unit pada role. |
| `units` | `authority_delegations` | `unit_id` | `RESTRICT` | FK fisik; menjaga histori cakupan unit delegasi. |
| `units` | `submissions` | `unit_id` | `RESTRICT` | FK fisik; menjaga arsip unit pengaju. |
| `profiles` | `role_assignments` | `user_id` | `CASCADE` | FK fisik; pencabutan normal memakai `is_active = false` + `revoked_at`. |
| `profiles` | `role_assignments` | `assigned_by` | `SET NULL` | FK fisik; menjaga assignment tetap utuh bila admin referensi terhapus. |
| `profiles` | `authority_delegations` | `delegator_id`, `delegate_id`, `created_by`, `revoked_by` | `RESTRICT` | FK fisik; menjaga ketelusuran pemberi, penerima, dan pencabut delegasi. |
| `profiles` | `rule_change_requests` | `maker_id`, `checker_id` | `RESTRICT` | FK fisik; menjaga bukti Maker-Checker perubahan threshold. |
| `rule_change_requests` | `approval_rules` | `source_change_request_id` | `RESTRICT` | FK fisik; setiap versi aturan resmi tertelusur ke persetujuan Checker. |
| `profiles` | `approval_rules` | `created_by` | `SET NULL` | FK fisik; menjaga aturan tetap utuh bila akun pembuat referensi dibersihkan. |
| `approval_rules` | `approval_rule_steps` | `rule_id` | `CASCADE` | FK fisik; tahap adalah bagian tak terpisahkan dari versi aturan terkait. |
| `profiles` | `approval_rule_steps` | `default_approver_id` | `SET NULL` | FK fisik; fallback opsional bila profil tidak lagi tersedia. |
| `approval_rules` | `submissions` | `rule_id` | `RESTRICT` | FK fisik; aturan yang pernah dipakai pengajuan tidak boleh dihapus. |
| `profiles` | `submissions` | `applicant_id` | `RESTRICT` | FK fisik; dokumen pengajuan adalah arsip organisasi permanen. |
| `submissions` | `submission_approvals` | `submission_id` | `CASCADE` | FK fisik; snapshot tahap mengikuti dokumen induk (`submissions` tidak di-DELETE user). |
| `profiles` | `submission_approvals` | `assigned_approver_id`, `decided_by` | `RESTRICT` | FK fisik; melindungi jejak penyetuju & pemutus keputusan. |
| `authority_delegations` | `submission_approvals` | `delegation_id` | `RESTRICT` | FK fisik; melindungi bukti delegasi yang dipakai saat memutuskan tahap. |
| `submissions` | `administrative_escalations` | `submission_id` | `CASCADE` | FK fisik; tiket eskalasi terikat ke pengajuan terkait. |
| `profiles` | `administrative_escalations` | `resolved_by`, `assigned_override_approver_id` | `RESTRICT` | FK fisik; menjaga akuntabilitas penyelesaian eskalasi administratif. |
| `submissions` | `submission_attachments` | `submission_id` | `CASCADE` | FK fisik; metadata lampiran mengikuti pengajuan induk. |
| `profiles` | `submission_attachments` | `uploaded_by` | `RESTRICT` | FK fisik; menjaga histori pengunggah berkas. |
| `submissions` | `submission_timeline_events` | `submission_id` | `CASCADE` | FK fisik; timeline pengguna mengikuti dokumen induk. |
| `submissions` | `audit_logs` | `submission_id` | `RESTRICT` | FK fisik; mencegah penghapusan pengajuan yang sudah memiliki jejak audit. |
| `profiles` | `audit_logs` | `actor_id` | `RESTRICT` | FK fisik; menjaga keutuhan pelaku pada audit log immutable. |
| `audit_logs` | `audit_export_batches` | `from_seq_no..to_seq_no` | *(Non-FK)* | **Relasi logis berbasis rentang sequence (`bigint`)**, bukan Foreign Key fisik kolom tunggal. |
| `profiles` | `notifications` | `recipient_id` | `CASCADE` | FK fisik; notifikasi personal mengikuti profil penerima. |
| `submissions` | `notifications` | `submission_id` | `CASCADE` | FK fisik; notifikasi mengikuti pengajuan terkait. |
| `profiles` | `break_glass_sessions` | `requester_id`, `approved_by`, `revoked_by`, `reviewed_by`, `escalated_to_user_id` | `RESTRICT` | FK fisik; menjaga akuntabilitas peminta, pemberi izin, pencabut, auditor, dan penerima eskalasi overdue. |
| `submissions` | `break_glass_sessions` | `target_submission_id` | `RESTRICT` | FK fisik; mencegah penghapusan target insiden Break-Glass. |
