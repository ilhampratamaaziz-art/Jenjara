# Supabase Migration Synchronization Status

**Status: NOT SYNCHRONIZED — do not run `supabase db push` from this checkout.**

**Update Verifikasi Live (14 Desember 2026):** Terverifikasi langsung melalui `npx supabase migration list --remote=zndjbimzymrmxgcfaebk` (CLI v`3.6.0`). Seluruh **15 versi migration** berikut tercatat di remote dan tidak memiliki file lokal (`local: ""`).

| Version | Migration name (riwayat terdokumentasi) |
|---|---|
| 20261214153605 | initial_jenjara_schema_hardened |
| 20261214153633 | security_rls_triggers_hardened |
| 20261214153715 | directory_view_privilege_hardening |
| 20261214153725 | directory_view_privileges_and_fk_index_hardening |
| 20261214153745 | deduplicate_profiles_directory_policy |
| 20261214153953 | workflow_core_rpc_v1 |
| 20261214154207 | delegation_break_glass_workflow_v1 |
| 20261214154227 | break_glass_lifecycle_sweep_v1 |
| 20261214154606 | fix_directory_policy_and_secure_break_glass_worker |
| 20261214154615 | repair_submission_visibility_delegation_guard |
| 20261214154641 | align_submission_visibility_and_break_glass_worker_auth |
| 20261214154857 | add_controlled_escalation_resolution_rpc |
| 20261214154916 | implement_maker_checker_rule_governance |
| 20261214154935 | harden_delegated_approval_and_next_step_validation |
| 20261214154959 | tighten_rule_change_payload_validation |

## Kendala Snapshot Lokal Saat Ini
- `npx supabase db dump --remote=zndjbimzymrmxgcfaebk --schema public -f docs/remote_public_schema_snapshot.sql` **tidak dapat dijalankan di mesin ini** karena Docker/Podman tidak tersedia (`DockerRunError`).
- Introspeksi read-only telah dilakukan via `npx supabase db query --remote=zndjbimzymrmxgcfaebk --read-only` dan `npx supabase gen types typescript --project-id zndjbimzymrmxgcfaebk --schema public` (tersimpan di `src/types/database.types.ts`). Hasil lengkap drift ada di [`SUPABASE_SCHEMA_DRIFT_REPORT.md`](./SUPABASE_SCHEMA_DRIFT_REPORT.md).

## Strategi Baseline & Recovery yang Diusulkan (Jika 15 SQL Asli Tidak Ditemukan)
1. **Jangan** membuat 15 file migration palsu berdasarkan nama migration.
2. **Jangan** menjalankan `db push`, `db reset`, `migration repair`, atau destructive DDL pada remote `zndjbimzymrmxgcfaebk`.
3. Jalankan `supabase db dump` pada workstation yang memiliki Docker/Podman (untuk schema `public`, `private`, dan Storage policies) sebagai **snapshot referensi**.
4. Jika 15 SQL migration bodies asli tidak dapat dipulihkan dari repositori/riwayat asal:
   - Gunakan **satu file baseline jelas bernama snapshot** (mis. `supabase/baseline/YYYYMMDD_jenjara_baseline.sql`) khusus untuk *fresh environment* (staging/local) terpisah dari histori 15 migration remote.
   - Dokumentasikan prosedur recovery & backup/PITR sebelum perubahan skema produksi apa pun dilakukan secara forward-fix.

## Important distinction

The database has 16 public tables, 14 `jenjara_*` public RPCs, 1 private bucket (`jenjara-attachments`), and 15 recorded migrations, **but this repository still does not have reproducible database migrations**. This remains a release blocker for reproducible deployments.
