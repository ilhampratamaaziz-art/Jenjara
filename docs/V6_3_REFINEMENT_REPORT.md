# JENJARA V6.3 — Visual Refinement Report

- **Repository**: `ilhampratamaaziz-art/Jenjara`
- **Branch**: `design/glassmorphism-day-night`
- **Baseline commit**: `77d9b2a`
- **Date**: `2026-12-16`

---

## 1. Temuan V6.2 yang Diperbaiki

| ID | Prioritas | Masalah V6.2 | Perbaikan V6.3 | Status |
|---|---|---|---|---|
| **VIS-01** | **P1** | `Dokumentasi` di `Sidebar` terpotong di bawah scroll fold (`1440×900` & `768×1024`) | Merapikan tinggi promo card bawah (dari stacked icons `h-14` menjadi baris horizontal ringkas) & padding link navigasi (`py-2`, `space-y-1`) | **Fixed & Verified** (`scrollHeight === clientHeight === 708`) |
| **VIS-02** | **P1** | `ApprovalFlowStepper` 3-tahap di `/simulator-jalur` memotong `Persetujuan Akh` dengan scrollbar horizontal | Memperhalus `min-w-27` → `min-w-23`, mengizinkan `sm:flex-wrap xl:flex-nowrap`, serta menyamakan wrapper box Simulator menjadi `glass-subtle p-4 sm:p-5` | **Fixed & Verified** (`docScrollWidth === docClientWidth`) |
| **VIS-03** | **P2** | Route `/audit-trail`, `/delegasi`, `/governance` belum terakses mudah dari menu | Menambahkan `Audit Trail`, `Delegasi Persetujuan`, dan `Tata Kelola Aturan` ke `QUICK_ROUTES` di `GlobalSearchModal.tsx` (`Ctrl+K`) tanpa memadati Sidebar utama | **Fixed & Verified** |
| **VIS-04** | **P2** | Tautan kembali unboxed & `h2` di Light Mode kehilangan kontras di atas tiang jendela gelap | Mengubah tautan `<- Kembali` pada `CreateSubmissionPage`, `SubmissionDetailPage`, dan `ApprovalDetailPage` menjadi pill `glass-subtle`; menambah `text-shadow` pada `main h2` & `main div + p.text-ink-muted` di Light Mode | **Fixed & Verified** |
| **VIS-05** | **P2** | Dropdown Notifikasi & Role Switcher Dark Mode mengalami *bleed-through* dari KPI di belakangnya | Menambahkan kelas `.glass-dropdown` (`rgba(248,253,255,0.88)` Light / `rgba(8,22,42,0.92)` Dark + `blur(14px) saturate(1.7)`) pada `Topbar.tsx` | **Fixed & Verified** |
| **VIS-06** | **P2** | 8 kelas `text-[#...]` hardcoded belum terharmonisasi di Dark Mode | Mengharmonisasikan seluruh 8 kelas (`#4A617B`, `#5B6C82`, `#94A3B8`, `#5B4BB8`, `#3C6E54`, `#7D434E`, `#BE324A`, `#3D8CE5`) di `src/index.css` sesuai makna semantiknya | **Fixed** |
| **VIS-07** | **P2** | Search Topbar di Tablet `768×1024` terpotong menjadi `"Cari pen..."` | Mengubah breakpoint label/expand search dari `sm:` ke `lg:`, sehingga `768px` menampilkan tombol ikon ringkas `36×40`px yang rapi | **Fixed & Verified** |
| **VIS-08** | **P3** | Panah konektor `#94BDE6` pada stepper samar di Light Mode | Mengubah ke `text-primary/80` pada `ApprovalFlowStepper.tsx` | **Fixed** |
| **VIS-09** | **P3** | Placeholder search `Pengajuan Saya` terlalu panjang dan terpotong | Diringkas menjadi `"Cari nomor, judul, atau unit..."` di `MySubmissionsPage.tsx` | **Fixed** |
| **VIS-10** | **P3** | Judul `Pengajuan Terbaru` di `DashboardPage` terpotong dini | Melonggarkan `min-w-45` → `min-w-36` pada sel judul | **Fixed** |

---

## 2. File yang Dimodifikasi (`10` file)
1. [src/components/shell/Sidebar.tsx](file:///c:/Users/ADVAN/Downloads/JENJARA_CLEAN_SOURCE/src/components/shell/Sidebar.tsx)
2. [src/components/shell/Topbar.tsx](file:///c:/Users/ADVAN/Downloads/JENJARA_CLEAN_SOURCE/src/components/shell/Topbar.tsx)
3. [src/components/shell/GlobalSearchModal.tsx](file:///c:/Users/ADVAN/Downloads/JENJARA_CLEAN_SOURCE/src/components/shell/GlobalSearchModal.tsx)
4. [src/components/ui/ApprovalFlowStepper.tsx](file:///c:/Users/ADVAN/Downloads/JENJARA_CLEAN_SOURCE/src/components/ui/ApprovalFlowStepper.tsx)
5. [src/index.css](file:///c:/Users/ADVAN/Downloads/JENJARA_CLEAN_SOURCE/src/index.css)
6. [src/pages/RouteSimulatorPage.tsx](file:///c:/Users/ADVAN/Downloads/JENJARA_CLEAN_SOURCE/src/pages/RouteSimulatorPage.tsx)
7. [src/pages/CreateSubmissionPage.tsx](file:///c:/Users/ADVAN/Downloads/JENJARA_CLEAN_SOURCE/src/pages/CreateSubmissionPage.tsx)
8. [src/pages/SubmissionDetailPage.tsx](file:///c:/Users/ADVAN/Downloads/JENJARA_CLEAN_SOURCE/src/pages/SubmissionDetailPage.tsx)
9. [src/pages/ApprovalDetailPage.tsx](file:///c:/Users/ADVAN/Downloads/JENJARA_CLEAN_SOURCE/src/pages/ApprovalDetailPage.tsx)
10. [src/pages/MySubmissionsPage.tsx](file:///c:/Users/ADVAN/Downloads/JENJARA_CLEAN_SOURCE/src/pages/MySubmissionsPage.tsx) & [src/pages/DashboardPage.tsx](file:///c:/Users/ADVAN/Downloads/JENJARA_CLEAN_SOURCE/src/pages/DashboardPage.tsx) *(11 file total)*

---

## 3. Hasil Pengujian & Screenshot
- **`npm run typecheck`**: **PASS** (0 error)
- **`npm run lint`**: **PASS** (0 error)
- **Full Vitest suite** (`npx vitest run --pool=forks --poolOptions.forks.maxForks=1`): **PASS — `15/15` test files, `79/79` tests** (`53.38s`)
- **`npm run build:demo`**: **PASS** (`11.70s`, `index.js: 236.86 kB`, `gzip: 73.97 kB`)
- **Browser QA (`http://localhost:4175`)**: **PASS** (0 console errors/warnings):
  - Dashboard Light (`1440×900`): `C:\Users\ADVAN\AppData\Local\Temp\chrome-devtools-mcp-qme0y0\screenshot.png`
  - Notification Dropdown Dark: `C:\Users\ADVAN\AppData\Local\Temp\chrome-devtools-mcp-yNYS2H\screenshot.png`
  - Role Switcher Dropdown Dark: `C:\Users\ADVAN\AppData\Local\Temp\chrome-devtools-mcp-8MqeUB\screenshot.png`
  - Simulator Jalur (`1440×900`): `C:\Users\ADVAN\AppData\Local\Temp\chrome-devtools-mcp-DH0jBi\screenshot.png`
  - Detail Pengajuan Light (`/pengajuan/sub-001`): `C:\Users\ADVAN\AppData\Local\Temp\chrome-devtools-mcp-vczAep\screenshot.png`
  - Tablet (`768×1024`): `C:\Users\ADVAN\.gemini\antigravity\brain\89113b84-39f0-4701-905b-a431a0ecd241\.system_generated\steps\115\media_0.png`
  - Mobile (`390×844`): `C:\Users\ADVAN\.gemini\antigravity\brain\89113b84-39f0-4701-905b-a431a0ecd241\.system_generated\steps\122\media_0.png`
  - Session recording: `C:\Users\ADVAN\.gemini\antigravity\brain\89113b84-39f0-4701-905b-a431a0ecd241\recording.mp4`

## 4. Masalah yang Belum Terselesaikan
- **VIS-11 (P3 kosmetik)**: Radial glow halus di belakang heading `JENJARA` pada Intro Light Mode tidak diubah karena `FirstEntryIntro` sudah terbaca jelas dengan `drop-shadow` yang ada.
- **Production Auth Pages**: Tidak diuji langsung di browser selama V6.3 (dilindungi `ProductionGuard`, lulus unit tests `authFoundation.test.tsx` & `productionIntegration.test.tsx`).
