# JENJARA — Typed Service Layer Contract (Tahap C)

**Basis Kontrak:** [database.types.ts](../src/types/database.types.ts) (digenerate langsung dari schema `public` proyek `zndjbimzymrmxgcfaebk`)  
**Catatan:** Seluruh service menggunakan `SupabaseClient<Database>`, explicit column projection (tanpa `*` dan tanpa `profiles.email`), dan normalisasi error aman via `ServiceError` (`src/services/serviceUtils.ts`).

---

## 1. Daftar Service & Pemetaan RPC Aktual (14/14 Tercakup)

| Service File | Query Read-Only (Explicit Columns) | RPC `public.jenjara_*` | Validasi Input Client (UX) | Catatan Keamanan / Gap |
|---|---|---|---|---|
| `src/services/profiles.service.ts` | `profiles` (tanpa `email`), `directory_profiles`, `role_assignments`, `units` | *(tidak ada)* | UUID, panjang nama | `updateMyProfileDisplay` hanya menyentuh `full_name`, `avatar_initials`, `avatar_bg` |
| `src/services/submissions.service.ts` | `submissions` (paginasi `limit`/`offset`), `submission_timeline_events` | `jenjara_create_draft`, `jenjara_submit_submission`, `jenjara_cancel_draft` | UUID, panjang judul/deskripsi, nominal > 0 | `jenjara_create_draft` tidak menerima `p_unit_id` (unit dari server); belum ada cancel `Pending`/edit draft/register attachment |
| `src/services/approvals.service.ts` | `submission_approvals` | `jenjara_decide_submission` | UUID, keputusan `APPROVED`/`REJECTED`, alasan reject ≥ 5 char | Tidak ada optimistic update; server wajib enforce `FOR UPDATE` & anti-self-approval |
| `src/services/delegations.service.ts` | `authority_delegations` | `jenjara_create_delegation`, `jenjara_revoke_delegation` | UUID, role valid, durasi ≤ 90 hari, alasan ≥ 10/5 char | Server enforce kepemilikan role langsung & non-transferable |
| `src/services/escalations.service.ts` | `administrative_escalations` | `jenjara_resolve_escalation` | UUID, catatan resolusi ≥ 5 char | Server enforce role/capability & anti-self-approval |
| `src/services/rule-governance.service.ts` | `approval_rules` (`is_active=true`, `is_demo_assumption=false`), `approval_rule_steps`, `rule_change_requests` | `jenjara_create_rule_change_request`, `jenjara_decide_rule_change_request` | Kode aturan, versi int ≥ 1, tanggal valid, alasan ≥ 10 char | Server enforce Maker-Checker SoD (`MAKER` ≠ `CHECKER`) |
| `src/services/break-glass.service.ts` | `break_glass_sessions` (mencakup `rejected_by`) | `jenjara_request_break_glass`, `jenjara_decide_break_glass`, `jenjara_end_break_glass`, `jenjara_review_break_glass`, `jenjara_process_break_glass_lifecycle` | Tiket ≥ 3 char, alasan ≥ 20 char, durasi 1–240 menit, review note ≥ 5 char | `jenjara_process_break_glass_lifecycle` **khusus worker/cron**; tinjau Advisor warning `0029` sebelum dipakai di UI |

---

## 2. Normalisasi Error (`ServiceError`)
| Postgres / PostgREST Code | `ServiceErrorCode` | Perilaku |
|---|---|---|
| `42501` | `FORBIDDEN` | Pesan akses ditolak generik (tanpa nama tabel/SQL) |
| `PGRST301`, `28000` | `UNAUTHORIZED` | Pesan sesi tidak valid/kedaluwarsa |
| `PGRST116` | `NOT_FOUND` | Pesan data tidak ditemukan |
| `23505`, `23P01` | `CONFLICT` | Pesan konflik data/duplikasi |
| `22P02`, `23514`, `22023` | `VALIDATION_ERROR` | Pesan validasi server generik |
| Lainnya | `SERVER_ERROR` | Fallback message aman per domain |

---

## 3. Upload Lampiran (Diblokir)
Tidak ada `attachments.service.ts` yang diaktifkan pada Tahap C karena RPC `register_attachment` belum ada di database live `zndjbimzymrmxgcfaebk`.
