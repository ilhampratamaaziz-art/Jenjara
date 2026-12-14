# JENJARA — E-Fix RPC Security & Break-Glass Hardening Report

**Tanggal:** 14 Desember 2026  
**Metode:** Inspeksi langsung `pg_get_functiondef` dari 14 RPC `public.jenjara_*` pada `zndjbimzymrmxgcfaebk` (100% read-only; belum diterapkan ke produksi).

---

## 1. Dua Bug Kontrak Client yang Ditemukan & **SUDAH DIPERBAIKI** di Tahap E-Fix
| RPC | Nilai Aktual di PostgreSQL | Nilai Lama di Service Client | Perbaikan |
|---|---|---|---|
| `jenjara_decide_break_glass` | **`'APPROVE' \| 'REJECT'`** | `'APPROVED' \| 'REJECTED'` | Diperbaiki di [break-glass.service.ts](../src/services/break-glass.service.ts) |
| `jenjara_decide_rule_change_request` | **`'APPROVE' \| 'REJECT'`** + `p_decision_note` **wajib ≥ 5 char** | `'APPROVED' \| 'REJECTED'` + note opsional | Diperbaiki di [rule-governance.service.ts](../src/services/rule-governance.service.ts) |

*(Sementara `jenjara_decide_submission` memang memakai **`'APPROVED' \| 'REJECTED'`**.)*

---

## 2. Analisis Hardening Break-Glass (Usulan SQL Minimal — **BELUM DIEKSEKUSI**)

### A. `jenjara_request_break_glass`
- **Kondisi aktual:** hanya memeriksa `v_uid is null or not private.is_active_user()`. **Tidak** memeriksa `private.has_active_role('tech_admin')`.
- **Risiko (MEDIUM):** setiap user aktif (termasuk `applicant`) dapat membuat baris `PENDING` break-glass dan memicu entri `audit_logs` (`BREAK_GLASS_REQUESTED`).
- **Rekomendasi minimal (setelah konfirmasi kebijakan pemilik proyek):**
  ```sql
  if v_uid is null or not private.is_active_user()
     or not private.has_active_role('tech_admin') then
    raise exception 'Tech admin role required to request break-glass access' using errcode='42501';
  end if;
  ```
  *(Catatan: jangan diterapkan jika kebijakan organisasi mengizinkan role selain `tech_admin` mengajukan Break-Glass.)*

### B. `jenjara_end_break_glass`
- **Kondisi aktual:** hanya mengizinkan `v_bg.requester_id = v_uid` mengakhiri sesi `ACTIVE`.
- **Risiko (LOW–MEDIUM):** `approved_by`, `direktur`, atau `executive_authority` **tidak bisa** mencabut sesi darurat lebih awal via RPC bila terjadi penyalahgunaan.
- **Rekomendasi minimal (uji di staging dulu):** izinkan `v_bg.requester_id = v_uid` **OR** `v_bg.approved_by = v_uid` **OR** `private.has_active_role('executive_authority')` **OR** `private.has_active_role('direktur')` saat `v_bg.status = 'ACTIVE'`.

### C. `jenjara_decide_break_glass`, `jenjara_review_break_glass`, `jenjara_process_break_glass_lifecycle`
- **`jenjara_decide_break_glass`:** **OK** — memeriksa `direktur`/`executive_authority`/`compliance_auditor`, `FOR UPDATE`, `status = 'PENDING'`, `requester_id <> v_uid`, durasi `1–240` menit, audit log.
- **`jenjara_review_break_glass`:** **OK** — memeriksa `compliance_auditor`, `FOR UPDATE`, `v_uid NOT IN (requester_id, approved_by, rejected_by)`, note ≥ 5 char, audit log.
- **`jenjara_process_break_glass_lifecycle`:** **OK** (drift LOW) — sudah terkunci ke `compliance_auditor`; pertimbangkan memindahkan ke cron/`service_role` bila tidak dipicu manual.

---

## 3. Evaluasi 14 Warning Supabase Advisor (`0029`)
- **Jangan** mencabut `EXECUTE` dari `authenticated` secara massal karena seluruh tabel bisnis terkunci tulis oleh RLS.
- Seluruh 14 fungsi memiliki `SECURITY DEFINER = true`, `SET search_path = ""`, `anon_exec = false`, dan `auth.uid()` server-side.
- Hanya `jenjara_request_break_glass` yang memiliki kekurangan role check (temuan MEDIUM di atas).
