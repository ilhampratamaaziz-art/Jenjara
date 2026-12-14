# JENJARA — Phase F: Staging Setup Report (F1 & F2)

**Tanggal:** 14 Desember 2026  
**Status F1 (Staging Setup):** **`BLOCKED`** — belum ada project staging JENJARA terpisah.  
**Status F2 (Database Baseline):** **`BLOCKED`** — Docker/Podman tidak tersedia untuk `supabase db dump` dan 15 SQL migration asli belum ada.  
**Database Produksi (`zndjbimzymrmxgcfaebk`):** **Tidak digunakan sebagai staging dan tidak diubah.**

---

## 1. Inventaris Project Supabase Saat Ini (`npx supabase projects list`)
| Project Ref | Nama | Region | Status | Peran |
|---|---|---|---|---|
| `zndjbimzymrmxgcfaebk` | `ilhampratamaaziz-art's Project` | `ap-northeast-1` | `ACTIVE_HEALTHY` | **JENJARA Production** *(dilarang untuk uji destruktif)* |
| `rvdyenspajhhrlnvhpmb` | `d-laundry` | `ap-southeast-1` | `ACTIVE_HEALTHY` | Project lain (bukan JENJARA) |
| `zznmlbioswinpddxjfpk` | `ilhampratamaaziz-art's Project` | `ap-southeast-1` | `INACTIVE` | Nonaktif / bukan staging JENJARA |

Tidak ada project/branch berbayar yang dibuat otomatis.

## 2. Estimasi Biaya & Instruksi Pembuatan Staging (Membutuhkan Persetujuan Pemilik)
- **Opsi 1 — Free Tier Project Baru (jika slot organisasi tersedia):** Rp0 / \$0 per bulan (disarankan untuk uji awal JWT/RLS non-produksi).
- **Opsi 2 — Supabase Pro Project / Branching:** mulai \$25/bulan per organisasi (atau biaya branch terpisah) — **wajib persetujuan biaya eksplisit pemilik proyek** sebelum dibuat.
- **Environment terpisah (`.env.local` tidak masuk Git — terverifikasi di `.gitignore`):**
  ```env
  VITE_AUTH_MODE=production
  VITE_SUPABASE_URL=https://<STAGING_PROJECT_REF>.supabase.co
  VITE_SUPABASE_PUBLISHABLE_KEY=<STAGING_PUBLISHABLE_OR_ANON_KEY>
  ```
- **Jangan** menyalin data pengguna produksi ke staging.

## 3. Prasyarat F2 (Baseline)
1. Pulihkan 15 SQL migration asli jika ada; jika tidak, jalankan `supabase db dump` read-only (`public` & `private`) dari mesin yang memiliki Docker/Podman.
2. Simpan sebagai baseline snapshot terpisah (bukan klaim 15 migration historis).
3. Terapkan baseline **hanya ke staging kosong** dan verifikasi 16 tabel, RLS/FORCE RLS, trigger, 14 RPC `jenjara_*`, view `directory_profiles`, dan bucket `jenjara-attachments`.
