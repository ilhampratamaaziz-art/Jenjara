# JENJARA — Phase E3: Performance & Code Splitting Report

**Tanggal:** 14 Desember 2026

## 1. Perubahan yang Dilakukan
1. Memisahkan seluruh entry Production Mode (`AuthProvider`, `ProductionGuard`, `ProductionShell`, dan 7 halaman `src/pages/production/*`) ke dalam [src/ProductionApp.tsx](../src/ProductionApp.tsx) menggunakan `React.lazy()` + `<Suspense>` di [src/App.tsx](../src/App.tsx).
2. Memisahkan validasi environment di [src/core/appMode.ts](../src/core/appMode.ts) agar **tidak** mengimpor `src/core/supabase.ts` di graf awal, sehingga `@supabase/supabase-js` benar-benar berada hanya di chunk lazy `ProductionApp`.
3. **Tidak ada** perubahan desain, animasi, transisi, atau file UI yang dilindungi (`AppShell.tsx`, `Sidebar.tsx`, `Topbar.tsx`, `MotionPrimitives.tsx`, `variants.ts`, `index.css`).

## 2. Perbandingan Ukuran Bundle (Build Aktual Vite `6.4.6`)

| Tahap | Initial JS Chunk | Gzip | Lazy `ProductionApp` Chunk | CSS |
|---|---:|---:|---:|---:|
| Sebelum Tahap D (Baseline Demo) | `608.61 kB` | `176.65 kB` | *(belum ada)* | `77.42 kB` (`12.66 kB` gzip) |
| Setelah Tahap D (tanpa code splitting) | `895.85 kB` | `250.97 kB` | *(menyatu di initial)* | `77.79 kB` (`12.71 kB` gzip) |
| **Setelah Tahap E3 (lazy + pure env check)** | **`613.15 kB`** | **`178.19 kB`** | **`285.38 kB` (`74.42 kB` gzip)** | `77.79 kB` (`12.71 kB` gzip) |

**Penghematan Initial Bundle:** **`-282.70 kB` (`-31.6%` raw) / `-72.78 kB` (`-29.0%` gzip)** dibandingkan Tahap D.  
Pengguna Demo Mode (default) **tidak lagi mengunduh** `@supabase/supabase-js`, `AuthProvider`, services, maupun 7 halaman produksi.
