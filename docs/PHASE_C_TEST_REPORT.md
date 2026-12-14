# JENJARA — Phase C Test & Validation Report

**Tanggal:** 14 Desember 2026  
**Scope:** Fondasi Autentikasi (`src/core/auth/`) dan Typed Service Layer (`src/services/`).  
**Status UI / Demo Mode:** **Tidak diubah** (`PRODUCTION_AUTH_IMPLEMENTED = false`).  
**Status Database Remote:** **Tidak diubah** (seluruh unit test memakai mocked Supabase client).

---

## 1. Hasil Validasi Akhir

| Perintah | Exit Code | Hasil Aktual | Catatan |
|---|---:|---|---|
| `npm run typecheck` (`tsc --noEmit`) | `0` | **PASS** | `0` errors |
| `npm run lint` (`eslint .`) | `0` | **PASS** | `0` errors, `0` warnings *(setelah memisahkan `AuthContext` ke `authContext.ts`)* |
| `npm test` (`vitest run`) | `0` | **PASS** | **7 test files, 41/41 tests passed, 0 unhandled errors** |
| `npm run build` (`tsc -b && vite build`) | `0` | **PASS** | `2.078` modul; JS `608.61 kB` (gzip `176.65 kB`), CSS `77.42 kB` (gzip `12.66 kB`) |

---

## 2. Rincian Automated Tests (41/41 PASS)

| Test File | Jumlah | Status | Cakupan |
|---|---:|---|---|
| `src/test/routingEngine.test.ts` | 9 | PASS | Regression baseline routing & validasi |
| `src/test/accessControl.test.ts` | 5 | PASS | Regression baseline RBAC & auth config |
| `src/test/workflow.test.ts` | 6 | PASS | Regression baseline workflow, audit, LocalStorage recovery |
| `src/test/supabase.test.ts` | 3 | PASS | Regression baseline singleton client & connectivity check |
| `src/test/uiNavigation.test.tsx` | 8 | PASS | Regression baseline global shell, motion, filters, dashboard sync |
| `src/test/authFoundation.test.tsx` | 5 | PASS | Demo Mode default, no `profiles.email` select, `session.user.email`, unconfigured mode, session init + `SIGNED_OUT`, safe error mapping |
| `src/test/services.test.ts` | 5 | PASS | `NOT_CONFIGURED` error, safe Postgres error normalization, `directory_profiles` explicit columns, mapping `submissions`, validasi & exact args seluruh **14 RPC `jenjara_*`** |

---

## 3. Verifikasi Nol Regresi Visual / Bundle
- Bundle produksi sebelum Tahap C: `dist/assets/index-D1c28chp.js` (`608.61 kB`, gzip `176.65 kB`), `dist/assets/index-rnIkTmjU.css` (`77.42 kB`, gzip `12.66 kB`).
- Bundle produksi sesudah Tahap C: **identik** (`dist/assets/index-D1c28chp.js`, `dist/assets/index-rnIkTmjU.css`), karena `src/core/auth/` dan `src/services/` belum dipasang ke `src/App.tsx` maupun halaman Demo Mode.

---

## 4. Yang Belum Diuji (Blockers)
- Pengujian live multi-user dengan JWT asli (`SEC-01` s.d. `SEC-10` di [AUTH_AND_RLS_TEST_MATRIX.md](./AUTH_AND_RLS_TEST_MATRIX.md)) tetap **`BLOCKED`** karena database remote kosong dan belum ada akun uji resmi.
- Upload lampiran belum diaktifkan karena RPC `register_attachment` belum tersedia di database live.
