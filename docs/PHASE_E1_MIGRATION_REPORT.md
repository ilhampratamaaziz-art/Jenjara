# JENJARA — Phase E1: Database Migration Reproducibility Report

**Tanggal:** 14 Desember 2026  
**Project Ref:** `zndjbimzymrmxgcfaebk` (`ap-northeast-1`, Postgres `17.12.0.002`)  
**Status Reproducibility:** **NOT SYNCHRONIZED (Release Blocker)**

---

## 1. Hasil Audit 15 Migration Remote
Terverifikasi read-only melalui `npx supabase migration list --remote=zndjbimzymrmxgcfaebk`:
- **15 migration** tercatat di remote (`20261214153605` s.d. `20261214154959`), daftar lengkap ada di [SUPABASE_MIGRATION_SYNC_STATUS.md](./SUPABASE_MIGRATION_SYNC_STATUS.md).
- **0 file migration SQL lokal** ditemukan di checkout `JENJARA_CLEAN_SOURCE`.
- **Tidak ada** file migration palsu yang dibuat dan **tidak ada** `db push`, `db reset`, atau `migration repair` yang dijalankan.

## 2. Kendala Schema Dump
- `npx supabase db dump --remote=zndjbimzymrmxgcfaebk --schema public` gagal dijalankan karena mesin ini tidak memiliki Docker atau Podman (`DockerRunError`).
- Oleh karena itu, file SQL dump lengkap (`public`, `private`, Storage policies) **belum** dapat dihasilkan di mesin ini.

## 3. Verifikasi Alternatif Read-Only yang Berhasil
- `supabase gen types typescript --project-id zndjbimzymrmxgcfaebk --schema public` → [src/types/database.types.ts](../src/types/database.types.ts).
- Introspeksi metadata & definisi fungsi live via `supabase db query --read-only`:
  - 16/16 tabel `public` (`RLS = true`, `FORCE RLS = true`, `0` rows).
  - 14/14 public RPC `jenjara_*` (exact signatures + full function definitions diaudit di [RPC_SECURITY_AUDIT.md](./RPC_SECURITY_AUDIT.md)).
  - 8 fungsi `private.*` (`SECURITY DEFINER`, `search_path = ""`, `anon_exec = false`).
  - 1 private storage bucket (`jenjara-attachments`, 10 MB, 5 MIME) + 3 policy `storage.objects`.
  - 5 trigger `public` (daftar lengkap & gap di [SUPABASE_SCHEMA_DRIFT_REPORT.md](./SUPABASE_SCHEMA_DRIFT_REPORT.md)).
