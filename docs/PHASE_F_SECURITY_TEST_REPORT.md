# JENJARA — Phase F: Security Test Report (F3 & F4)

**Tanggal:** 14 Desember 2026  
**Status Live Multi-User JWT (`SEC-01`–`SEC-15`):** **`BLOCKED`**  
**Alasan:** Project staging terpisah dan 9 akun uji non-produksi belum tersedia. Mock unit tests **tidak** dihitung sebagai bukti pengujian RLS/JWT live.

---

## 1. Daftar 9 Identitas Pengujian Non-Produksi (Siap Dibuat di Staging)
*(Jangan membuat akun/role sebelum staging & struktur unit pengujian disetujui pemilik.)*
1. `applicant.test@staging.jenjara.local` — `applicant` (Unit Uji A; tambah `applicant2.test` & `unitb.test` untuk uji lintas user/unit)
2. `kepala-unit.test@staging.jenjara.local` — `kepala_unit` (Unit Uji A)
3. `manajer.test@staging.jenjara.local` — `manajer`
4. `direktur.test@staging.jenjara.local` — `direktur`
5. `policy-maker.test@staging.jenjara.local` — `business_policy_admin` (`MAKER`)
6. `policy-checker.test@staging.jenjara.local` — `business_policy_admin` (`CHECKER`)
7. `auditor.test@staging.jenjara.local` — `compliance_auditor`
8. `executive.test@staging.jenjara.local` — `executive_authority`
9. `tech-admin.test@staging.jenjara.local` — `tech_admin`

## 2. Hasil Test Matrix (`SEC-01`–`SEC-15`)
| ID | Cakupan | Akun / Role Uji | Status Live JWT | Bukti Terakhir yang Ada |
|---|---|---|---|---|
| SEC-01 | RLS antar pengguna / kepemilikan submission | `applicant_a` vs `applicant_b` | **BLOCKED** | Static: RLS + `FORCE RLS` aktif |
| SEC-02 | Unit scope lintas unit | `user_unit_a` vs `user_unit_b` | **BLOCKED** | Static: `can_view_submission` |
| SEC-03 | Self-approval prevention | `applicant_a` | **BLOCKED** | Static: trigger `submission_approvals_no_self_approval` |
| SEC-04 | Role escalation prevention | `applicant_a` | **BLOCKED** | Static: `role_assignments` tanpa policy INSERT/UPDATE |
| SEC-05 | Profil sensitif (`email`) | `authenticated` | **PASS (Static Privilege)** | `has_column_privilege('authenticated','public.profiles','email','SELECT') = false` |
| SEC-06 | Delegation lifecycle (valid/expired/revoked) | `kepala_unit`, delegate | **BLOCKED** | Static: `jenjara_create/revoke_delegation` |
| SEC-07 | Break-Glass authorization (independen) | `tech_admin`, `direktur`/`exec`/`auditor` | **BLOCKED** | Static: **temuan MEDIUM** pada `jenjara_request_break_glass` |
| SEC-08 | Break-Glass scope & expiry | `tech_admin` | **BLOCKED** | Static: `has_active_break_glass`, max 240 menit |
| SEC-09 | Maker-Checker separation | `policy_maker`, `policy_checker` | **BLOCKED** | Static: `checker_id <> maker_id` + literal `'APPROVE'\|'REJECT'` |
| SEC-10 | Approval sequence (no skip / no double) | `kepala_unit`, `manajer`, `direktur` | **BLOCKED** | Static: `FOR UPDATE` pada `jenjara_decide_submission` |
| SEC-11 | RPC privilege (`anon` ditolak) | `anon` | **PASS (Static Privilege)** | `anon_exec = false` pada 14 `jenjara_*` & 8 `private.*` |
| SEC-12 | Audit log immutability | Semua role non-service | **PASS (Static Schema)** | Trigger `reject_mutation` / `reject_truncate_audit` + RLS |
| SEC-13 | Storage private access | `applicant_a` vs `user_unit_b` | **PASS (Static Policy)** | `public = false` + 3 policy `storage.objects` (live **BLOCKED**) |
| SEC-14 | Escalation authorization | `applicant_a` vs `executive_authority` | **BLOCKED** | Static: role check pada `jenjara_resolve_escalation` |
| SEC-15 | Authentication & session lifecycle | Semua role | **BLOCKED** | Unit test mock `authFoundation.test.tsx` PASS (bukan bukti live) |
