# JENJARA — Android Performance Optimization Report

- **Target Device Profile**: Mid-range Android (`Xiaomi Poco M3 Pro 5G` — Dimensity 700 / Mali-G57 MC2, Chrome Android)
- **Active Branch**: `design/glassmorphism-day-night` (baseline `7b38ed3`)
- **Final Decision**: **PASS** *(emulated 6× CPU verification complete; physical Poco M3 Pro 5G hardware testing still required to confirm real-world Mali-G57 GPU behavior)*

---

## 1. File yang Berubah (`4` file)

1. `src/components/shell/Sidebar.tsx`
2. `src/pages/HelpPage.tsx`
3. `src/motion/variants.ts`
4. `src/motion/MotionPrimitives.tsx`

---

## 2. Perubahan Teknis yang Diimplementasikan

1. **Tahap 1 — Mobile Sidebar (`src/components/shell/Sidebar.tsx`)**:
   - Menghapus `backdrop-blur-[5px]` dari backdrop scrim mobile dan menggantinya dengan scrim solid transparan ringan (`bg-ink/38`, `backdropFilter: "none"`), sehingga tidak ada double `backdrop-filter` saat drawer `.glass-floating` (`blur(10px)`) bergeser (`duration: 0.2s`).
   - Menambahkan body scroll lock (`document.body.style.overflow = 'hidden'`) saat `mobileOpen` aktif dan mengembalikannya saat drawer ditutup.
   - Menghilangkan `<LayoutGroup>` dan `<NavigationIndicator layoutId=...>` khusus pada drawer mobile (`layoutIdSuffix === 'mobile'`), menggantinya dengan static active pill sehingga tidak memicu `measureScroll` forced reflow saat membuka drawer (desktop tetap mempertahankan `<LayoutGroup>` + `<NavigationIndicator>`).
   - Menambahkan selective route preload (`HelpPage`, `MySubmissionsPage`, `ApprovalInboxPage`, `ApprovalHistoryPage`) saat `mobileOpen` aktif.
2. **Tahap 2 — Halaman Bantuan (`src/pages/HelpPage.tsx`)**:
   - Menghapus pembungkus `<StaggerContainer>` dan `<StaggerItem>` di sekitar 8 `<GlassCard variant="elevated">` agar tidak membentuk 8 Backdrop Root dengan animasi `opacity` simultan, sambil mempertahankan seluruh kartu, grid, accordion, `StatusBadge`, dan hierarki visualnya.
3. **Tahap 3 — Navigasi & Page Transition (`src/motion/variants.ts`, `src/motion/MotionPrimitives.tsx`)**:
   - Menambahkan `pageTransitionMobileVariants` (`enter: 140 ms`, `exit: 80 ms`) dan menggunakannya pada `PageTransition` saat viewport `< 768px` (`!isDesktopMd && !useInitialEntrance && !prefersReduced`), mempertahankan `AnimatePresence mode="wait"` di `DemoWorkspace.tsx` tanpa double mount atau race condition.

---

## 3. Hasil Pengujian Sebelum dan Sesudah (Emulasi `390×844`, DPR 2, Android 12 Chrome UA, CPU 6×)

| Metrik / Interaksi | Sebelum | Sesudah | Perubahan |
|---|---:|---:|---|
| **Forced Synchronous Reflow (`measureScroll`)** | `270 ms` | **`191 ms`** | **`-79 ms` (`-29.3%`)** |
| **Layout Recalc (`DOMSize`)** | `127 ms` (`208/293`) | **`78–119 ms`** | Lebih ringan |
| **Intro → Dashboard (`Masuk`) DOM / Paint** | `1,618 ms` / `2,748.6 ms` | **`1,481.6 ms`** / **`2,624.6 ms`** | **`-136.4 ms`** / **`-124 ms`** |
| **Intro → Dashboard Long Tasks** | `10` (`2,001 ms`) | **`7` (`1,744 ms`)** | **`-257 ms`** |
| **Mobile Sidebar Open Long Tasks** | `2` (`377 ms`, max `317 ms`) | **`1` (`106 ms`)** | **`-271 ms` (`-71.9%`)** |
| **Mobile Sidebar Open DOM / Paint** | `171.2 ms` / `375.6 ms` | `319.7 ms` / `668 ms` | *(Catatan: preload 4 lazy chunk di `mobileOpen`)* |
| **Mobile Sidebar Close Long Tasks** | `2` (`141 ms`) | **`1` (`56 ms`)** | **`-85 ms` (`-60.3%`)** |
| **Cold `/bantuan` URL Changed** | `781.9 ms` | **`155.9 ms`** | **`-626.0 ms` (`-80.1%`)** |
| **Cold `/bantuan` Paint-Ready** | `1,727.3 ms` | **`1,491.6 ms`** | **`-235.7 ms`** |
| **Cold `/bantuan` Long Tasks / Max Frame** | `7` (`929 ms`) / `400.6 ms` | **`4` (`516 ms`)** / **`333.8 ms`** | **`-413 ms`** / **`-66.8 ms`** |
| **Warm `/` (Dashboard) DOM / Paint** | `733.9 ms` / `1,115.8 ms` | **`562.2 ms`** / **`973.2 ms`** | **`-171.7 ms`** / **`-142.6 ms`** |
| **Warm `/bantuan` Paint / Long Tasks** | `665.3 ms` / `5` (`385 ms`) | `705.6 ms` / **`3` (`254 ms`)** | Long task turun **`-131 ms`** |

---

## 4. Dampak Visual & Interaksi

- Identitas Aqua Blue (Light) dan Midnight Navy (Dark), frosted/smoked glass pada kartu, topbar, dan drawer `.glass-floating` tetap utuh.
- Backdrop scrim mobile menjadi solid transparan bersih (`bg-ink/38`) tanpa double blur; scroll lock (`overflow: hidden`) berfungsi normal.
- Light Mode & Dark Mode pada `/` dan `/bantuan` terverifikasi dengan `0` console error dan `0` warning; `CLS` tetap `0.00`.

---

## 5. Hasil Test Otomatis (`PASS` / `FAIL`)

- **`npm run typecheck`**: **PASS** (exit 0)
- **`npm run lint`**: **PASS** (exit 0)
- **Full Vitest (`npx vitest run --pool=forks --poolOptions.forks.maxForks=1`)**: **PASS** — **15/15** test files, **79/79** tests (`51.59s`, `0` skipped, `0` failed)
- **`npm run build:demo`**: **PASS** (`✓ built in 7.78s`)
- **`git diff --check`**: **PASS** (exit 0)

---

## 6. Risiko Tersisa & Perbedaan Emulasi vs Perangkat Fisik

1. **Preload 4 Lazy Chunk saat `mobileOpen`**: Mempercepat navigasi `/bantuan` secara drastis (`781.9 ms → 155.9 ms` URL change), namun memindahkan sedikit pekerjaan JS saat pertama kali drawer mobile dibuka.
2. **Perbedaan Emulasi vs Xiaomi Poco M3 Pro 5G Nyata**: Pengujian dilakukan di Windows desktop headless Chrome dengan CPU throttling `6×` (`localhost`, 0 ms RTT). GPU Mali-G57 MC2 nyata memiliki keterbatasan fill-rate `backdrop-filter` dan jaringan seluler 4G/3G memiliki latensi download chunk yang tidak sepenuhnya direplikasi oleh emulasi CPU-only. Performa pada perangkat fisik Poco M3 Pro 5G belum diuji langsung.
