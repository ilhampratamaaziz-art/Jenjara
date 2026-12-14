# JENJARA — Integration Status (Tahap A & B)

**Tanggal:** 14 Desember 2026  
**Branch / Git:** Direktori kerja `JENJARA_CLEAN_SOURCE` **bukan** repositori Git (`.git` tidak ditemukan).  
**Production Mode:** **`PRODUCTION_AUTH_IMPLEMENTED = false`** (tetap `false` — Demo Mode aktif).

---

## 1. Baseline Pemeriksaan Aktual (Tahap A)

| Perintah | Hasil Aktual | Catatan |
|---|---|---|
| `npm ci` | **PASS** | 313 packages ditambahkan |
| `npm run typecheck` | **PASS** | `0` errors |
| `npm run lint` | **PASS** | `0` errors, `0` warnings |
| `npm test` | **PASS** | **5 test files, 31/31 tests passed** (`routingEngine`, `accessControl`, `workflow`, `supabase`, `uiNavigation`) |
| `npm run build` | **PASS** | 2.078 modules; JS `608.61 kB` (gzip `176.65 kB`), CSS `77.42 kB` (gzip `12.66 kB`) |
| `npm audit --omit=dev` | **PASS** | `0` vulnerabilities di runtime dependencies |
| `npm audit` (termasuk dev) | **INFO** | 3 advisories (1 moderate, 2 critical) pada devDependencies: `vitest`, `@vitest/mocker`, `tinypool` (belum di-upgrade agar tidak breaking) |
| `npx supabase --version` | **PASS** | `3.6.0` (CLI lokal terautentikasi dan dapat mengakses `zndjbimzymrmxgcfaebk`) |

---

## 2. Status Fitur

- **Sudah terintegrasi / terverifikasi:**
  - Generated TypeScript types dari schema `public` live (`src/types/database.types.ts`).
  - Pemetaan lengkap frontend ↔ backend (`docs/FRONTEND_BACKEND_INTEGRATION_MAP.md`).
  - Drift & advisor report lengkap (`docs/SUPABASE_SCHEMA_DRIFT_REPORT.md`).
  - Sinkronisasi daftar 15 remote migrations (`docs/SUPABASE_MIGRATION_SYNC_STATUS.md`).
  - Test matrix keamanan (`docs/AUTH_AND_RLS_TEST_MATRIX.md`).
- **Masih Demo Mode (belum diubah di Tahap A & B):**
  - Seluruh halaman UI (`src/pages/**`), shell (`src/components/shell/**`), `src/store/useWorkspaceStore.ts`, `src/core/authConfig.ts`, `src/core/accessControl.ts`, `src/core/persistence.ts`, `src/core/routingEngine.ts`.
  - Belum ada halaman Login (`/login`), auth state provider, `src/services/`, maupun halaman tata kelola (delegasi, eskalasi `On Hold`, rule governance Maker-Checker, break-glass).

---

## 3. Blockers & Langkah Berikutnya (Sebelum Tahap C–F)

1. **Docker/Podman tidak tersedia** untuk menjalankan `supabase db dump`. Jalankan di mesin dengan Docker untuk snapshot lengkap `public`, `private`, dan Storage policies.
2. **15 SQL migration bodies asli tidak tersedia** (release blocker untuk reproducible deployments).
3. **Database live kosong (`0` rows di semua 16 tabel & `auth.users`)** — perlu keputusan resmi pemilik proyek untuk unit, personel, dan approval rules (serta strategi staging/akun uji untuk SEC-01 s.d. SEC-15).
4. **Gap schema vs spec yang terverifikasi:** belum ada RPC `register_attachment` (memblokir upload lampiran aman) dan hanya 5 trigger terpasang di `public` (perlu review body RPC/trigger untuk SoD `role_assignments`, eskalasi, dan break-glass).
5. **Pengembangan Tahap C (berikutnya setelah persetujuan):** bangun `src/core/auth/` dan `src/services/` typed memakai kontrak aktual `jenjara_*` dan `src/types/database.types.ts` tanpa mengubah desain UI maupun mengaktifkan `PRODUCTION_AUTH_IMPLEMENTED`.
