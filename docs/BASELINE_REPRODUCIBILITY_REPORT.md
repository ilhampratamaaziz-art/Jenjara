# JENJARA — Baseline Reproducibility Report (E-Fix)

**Status:** **BLOCKED (Membutuhkan Workstation Docker/Podman + Project Staging Kosong)**

## Objek yang Sudah Terverifikasi Read-Only
- **16 tabel `public`**, semuanya `RLS enabled` dan `FORCE RLS`, semuanya `0` rows (`auth.users = 0`).
- **View `public.directory_profiles`** (`security_barrier=true`, `security_invoker=true`, tanpa kolom `email`).
- **8 fungsi `private.*`** + **14 RPC `public.jenjara_*`** (`SECURITY DEFINER`, `search_path = ""`, `anon_exec = false`).
- **5 trigger `public`** (immutability `audit_logs`/`audit_export_batches`, anti-self-approval `submission_approvals`).
- **1 bucket privat** (`jenjara-attachments`, `10485760` byte, 5 MIME) + **3 policy `storage.objects`**.
- **Generated TypeScript types:** [src/types/database.types.ts](../src/types/database.types.ts).

## Langkah Menjadikan Baseline Reproducible (Di Mesin Ber-Docker)
1. Dump `public` dan `private` read-only dari `zndjbimzymrmxgcfaebk`.
2. Simpan sebagai snapshot referensi terpisah dari histori 15 migration remote.
3. Terapkan ke project **staging kosong** (bukan produksi) dan verifikasi kesamaan tabel, RLS, trigger, RPC, view, dan bucket.
