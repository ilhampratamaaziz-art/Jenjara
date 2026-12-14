# JENJARA — Phase F: Break-Glass Hardening Report (F5 & F6)

**Tanggal:** 14 Desember 2026  
**Status Pengujian SQL di Staging:** **`BLOCKED`** (staging belum tersedia; **0 perubahan** dilakukan ke produksi).

---

## 1. Status Audit 5 RPC Break-Glass (Kode SQL Aktual)
| RPC | Status Audit Statis | Catatan Kewenangan & Tindak Lanjut |
|---|---|---|
| `jenjara_request_break_glass` | **TEMUAN MEDIUM** | Hanya memeriksa `is_active_user()`; **belum** memeriksa `has_active_role('tech_admin')`. Menunggu konfirmasi kebijakan pemilik apakah hanya `tech_admin` yang berhak mengajukan. |
| `jenjara_decide_break_glass` | **OK** | Memeriksa `direktur`/`executive_authority`/`compliance_auditor`, `requester_id <> v_uid`, durasi `1–240` menit, literal `'APPROVE'\|'REJECT'` (client sudah disesuaikan di Tahap E-Fix). |
| `jenjara_end_break_glass` | **DRIFT LOW–MED** | Hanya mengizinkan `requester_id = v_uid` mengakhiri sesi `ACTIVE`. Menunggu konfirmasi kebijakan apakah `approved_by`/`executive_authority`/`direktur` boleh mencabut dini. |
| `jenjara_review_break_glass` | **OK** | Memeriksa `compliance_auditor`, `v_uid NOT IN (requester_id, approved_by, rejected_by)`, note ≥ 5 char. |
| `jenjara_process_break_glass_lifecycle` | **OK (DRIFT LOW)** | Terkunci ke `compliance_auditor` (bukan sembarang user login); berbeda dari spec cron/`service_role`. |

## 2. Evaluasi 14 Warning Security Advisor (`0029`)
- Seluruh **14 warning** (`authenticated_security_definer_function_executable`) berasal dari desain transaksi RPC yang memang membutuhkan `EXECUTE` oleh `authenticated` karena penulisan langsung tabel diblokir RLS.
- Seluruh 14 fungsi memiliki `SECURITY DEFINER = true`, `SET search_path = ""`, pemilik `postgres`, `anon_exec = false`, dan `auth.uid()` server-side.
- **Tidak ada** pencabutan `EXECUTE` massal yang dilakukan. Detail per fungsi tersedia di [RPC_SECURITY_AUDIT.md](./RPC_SECURITY_AUDIT.md) dan [EFIX_RPC_SECURITY_REPORT.md](./EFIX_RPC_SECURITY_REPORT.md).
