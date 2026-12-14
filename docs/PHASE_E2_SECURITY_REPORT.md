# JENJARA — Phase E2: Security Report

**Tanggal:** 14 Desember 2026  
**Status Pengujian Live Multi-User:** **`BLOCKED`** (database produksi `zndjbimzymrmxgcfaebk` kosong; staging & akun uji terpisah belum tersedia)

---

## 1. Ringkasan Audit Keamanan
1. **Audit Kode SQL Live 14 RPC `public.jenjara_*` ([RPC_SECURITY_AUDIT.md](./RPC_SECURITY_AUDIT.md)):**
   - Seluruh 14 fungsi memiliki `SECURITY DEFINER = true`, `SET search_path = ""`, pemilik `postgres`, `anon EXECUTE = false`, `authenticated EXECUTE = true`.
   - **Temuan MEDIUM:** `jenjara_request_break_glass` hanya memeriksa `is_active_user()`, **belum** memeriksa `has_active_role('tech_admin')`. Setiap user aktif dapat membuat permintaan `PENDING` break-glass + log audit.
   - **Drift LOW–MED:** `jenjara_end_break_glass` hanya mengizinkan `requester_id` mengakhiri sesi aktif; `approved_by`/`direktur`/`executive_authority` belum dapat mencabut sesi darurat lebih awal via RPC.
   - **Drift LOW:** `jenjara_process_break_glass_lifecycle` sudah terkunci ke `compliance_auditor` (bukan sembarang user login), namun berbeda dari spesifikasi cron/`service_role`.
2. **Column Privilege Check:** `profiles.email` terverifikasi `anon = false`, `authenticated = false` untuk `SELECT` dan `UPDATE`.
3. **Storage Privat:** Bucket `jenjara-attachments` (`public = false`, 10 MB, 5 MIME) + 3 policy `storage.objects`. RPC `register_attachment` belum ada → upload tetap dinonaktifkan.
4. **Secret Scan `src/`:** Bersih (tidak ada `service_role`, JWT, atau `sb_secret_`; hanya komentar di `accessControl.ts`).
5. **`npm audit`:**
   - **Runtime dependencies (`--omit=dev`):** **`0` vulnerabilities**.
   - **DevDependencies (3 advisories):**
     - `vitest` (`critical`, direct, `0.0.95 - 4.1.10`) → fix `vitest@5.1.2` (breaking major upgrade)
     - `tinypool` (`critical`, transitive, `<=2.1.1`) → fix via `vitest@5.1.2` (breaking)
     - `@vitest/mocker` (`moderate`, transitive, `<=4.1.11`) → fix via `vitest@5.1.2` (breaking)
     *(Tidak dilakukan upgrade mayor otomatis agar kompatibilitas tetap aman.)*
