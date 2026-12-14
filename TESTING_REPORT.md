# TESTING REPORT — JENJARA v2.0.0

**Aplikasi:** JENJARA — Intelligent Approval Workspace  
**Target:** AXIS 2026 Competition  
**Tanggal Audit Final:** 14 Desember 2026  
**Status Kesiapan Demo:** **SIAP DEMONSTRASI — 10/10 AREA PASS (0 FAIL, 0 NOT TESTED)**

---

## 1. Static Analysis & Production Build

| Pemeriksaan | Perintah | Hasil | Catatan |
|---|---|---|---|
| TypeScript Check | `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 errors |
| ESLint | `npm run lint` (`eslint .`) | **PASS** | 0 errors, 0 warnings |
| Production Build | `npm run build` (`tsc -b && vite build`) | **PASS** | 2.076 modul terkompilasi ke `dist/` dalam 7,85 detik |

---

## 2. Automated Unit & Integration Tests (`npm test` / Vitest)

Total: **3 test suites, 23 tests — 23/23 PASSED**

### 2.1 Routing Engine & Validation Tests (`src/test/routingEngine.test.ts` — 9/9 PASS)
- Batas nominal `< Rp1.000.000` (`Rp500.000`, `Rp999.999`) → `[Kepala Unit]`
- Batas nominal `Rp1.000.000 – < Rp5.000.000` (`Rp1.000.000`, `Rp3.000.000`, `Rp4.999.999`) → `[Kepala Unit, Manajer]`
- Batas nominal `≥ Rp5.000.000` (`Rp5.000.000`, `Rp7.500.000`) → `[Kepala Unit, Manajer, Direktur]`
- Penolakan nominal tidak valid (`0`, negatif, `NaN`) serta validasi panjang minimum (`10`) & maksimum (`1.000` karakter) deskripsi pengajuan

### 2.2 Workflow, Audit Completeness & Persistence Tests (`src/test/workflow.test.ts` — 6/6 PASS)
- Alur persetujuan 3 tingkat berurutan (`Pending → In Review → Approved`), pencegahan lompatan tahap, pencegahan approval ganda, dan kunci dokumen selesai
- Penolakan pada Tahap 1 dan Tahap 2 (wajib alasan ≥ 5 karakter) menghentikan workflow & menandai tahap lanjutan `Skipped`
- Transisi `Draft → Pending` dan `Cancelled`
- Kelengkapan audit log untuk seluruh 12 data awal (`sub-001`..`sub-012`), generasi ID unik bebas kolisi (`createUniqueId`), serta pemulihan otomatis saat data `LocalStorage` rusak/skema lama (`jenjara_workspace_state_v3`, `SCHEMA_VERSION = 3`)

### 2.3 Global Shell, Motion, Filtering & Integration Tests (`src/test/uiNavigation.test.tsx` — 8/8 PASS)
- Initial entrance mode (`data-entrance-mode="initial-load"` pada muat awal, `route-transition` pada navigasi berikutnya)
- Collapsible sidebar toggle, persistensi `LocalStorage`, dan default collapsed pada tablet (`1024px`)
- Navigasi lintas seluruh halaman & navigasi berulang mempertahankan `<aside>` `sticky` tanpa unmount
- Filter jenis pengajuan & sorting pada `Pengajuan Saya`, antrean berbasis peran pada `Approval Inbox`, dan sinkronisasi statistik `Dashboard` saat pengajuan baru dibuat
- Regression test tombol `Reset Filter` pada EmptyState di `/riwayat-persetujuan` dan `/approval-inbox`

---

## 3. Final Demo Readiness Audit (Live Browser `http://localhost:5177`)

### Ringkasan Temuan & Perbaikan
- **Audit Putaran Awal**: **9 PASS**, **1 WARNING** (Area 8: tombol `Reset Filter` belum ada pada EmptyState `/riwayat-persetujuan`, pesan EmptyState pencarian kosong pada `/approval-inbox` kurang tepat, label non-actionable `Proses` vs `Detail`, serta tautan simulator saat input `0` belum di-clamp ke `1000`).
- **Perbaikan yang Dilakukan (Tanpa Mengubah Fondasi Desain/Motion)**:
  1. `src/pages/ApprovalHistoryPage.tsx`: Menambahkan tombol `Reset Filter` di EmptyState dan filter bar aktif.
  2. `src/pages/ApprovalInboxPage.tsx`: Membedakan kondisi hasil pencarian/filter kosong (`"Tidak ada antrean yang cocok"` + `Reset Filter`) dari antrean peran kosong, serta menyamakan label link non-actionable menjadi `Detail`.
  3. `src/pages/RouteSimulatorPage.tsx`: Memastikan tautan `Buat Pengajuan dengan Nominal Ini` menggunakan `Math.max(1_000, amount || 1_000)`.
- **Re-Verifikasi Akhir**: **10/10 AREA PASS (0 FAIL, 0 WARNING, 0 NOT TESTED)**.

### Tabel Hasil Audit 10 Area

| No | Area Audit | Status | Hasil Observasi |
|---:|---|---|---|
| 1 | Seluruh Halaman & Navigasi | **PASS** | Semua 10 rute (`/`, `/pengajuan-saya`, `/pengajuan-saya/baru`, `/pengajuan/sub-012`, `/approval-inbox`, `/approval-inbox/sub-012`, `/riwayat-persetujuan`, `/simulator-jalur`, `/bantuan`, `/dokumentasi`), fallback `/halaman-tidak-ada`, dan `/pengajuan/tidak-ada` (`EmptyState`) berfungsi tanpa error. |
| 2 | Seluruh 3 Role Demo | **PASS** | `Ilham Pratama (Pemohon)`, 3 tingkat `Penyetuju` (`Kepala Unit`, `Manajer`, `Direktur`), dan `Dewi Kartika (Juri / Pengunjung)` menampilkan hak akses, antrean, dan label `Detail` sesuai peran. |
| 3 | Workflow Pengajuan Penuh | **PASS** | `Draft → Submit → Cancel` (`PJ-2026-013`) dan `Create → 3-Tier Approve → Disetujui 100%` (`PJ-2026-014`) berjalan penuh hingga panel keputusan terkunci. |
| 4 | Kondisi Approve & Reject | **PASS** | Penolakan `< 5` karakter diblokir di modal & detail; penolakan valid menghentikan tahap lanjutan (`Dihentikan`) dan tercatat di audit; dokumen selesai tidak dapat diproses ulang. |
| 5 | Batas Nominal Routing | **PASS** | `Rp500.000`/`Rp999.999` (1 tingkat), `Rp1.000.000`/`Rp3.000.000`/`Rp4.999.999` (2 tingkat), `Rp5.000.000`/`Rp7.500.000` (3 tingkat); input `0` ter-clamp aman ke `Rp 1.000` termasuk tautan pengajuan (`?nominal=1000`). |
| 6 | Konsistensi Dashboard, Inbox & Audit | **PASS** | Angka statistik, progres penyelesaian (`75%` awal, `79%` setelah mutasi), antrean Inbox, dan timestamp audit di Dashboard, Riwayat, dan Detail selalu sinkron. |
| 7 | Reset Demo & Pemulihan Skema | **PASS** | Data `LocalStorage` rusak (`{"schemaVersion":1,"broken":true}`) pulih otomatis ke 12 data awal; `Reset Data Demo` memulihkan dataset awal, notifikasi, dan peran default. |
| 8 | Empty, Error & Feedback State | **PASS** | EmptyState + `Reset Filter` aktif di `/pengajuan-saya`, `/approval-inbox`, `/riwayat-persetujuan`, dan `Ctrl+K`; validasi inline, Toast, dan `Tandai dibaca` notifikasi bekerja bersih. |
| 9 | Responsive Layout | **PASS** | `scrollWidth <= innerWidth` di Desktop (`1440×900`), Tablet (`900×800`, default collapsed `88px`), dan Mobile (`390×844`, `0px` overflow, drawer & kartu mobile rapi). |
| 10 | Accessibility & Keyboard Nav | **PASS** | `Ctrl+K` membuka & memfokuskan pencarian, `Escape` menutup & mengembalikan fokus, `Tab` dengan `:focus-visible`, `aria-expanded` pada akordeon Bantuan, dan link skip-to-content tersedia. |

---

## Catatan Minor Non-Blocker
- `#main-content` pada `src/components/shell/AppShell.tsx` (bagian *Protected Foundation*) belum memiliki `tabIndex={-1}` sehingga skip-link berpindah secara visual tanpa memindahkan fokus programatik di seluruh browser; tidak menghalangi demo dan dibiarkan demi mematuhi larangan mengubah `AppShell.tsx`.
- Bundle JS produksi berukuran `601.79 kB` (gzip `174.71 kB`) karena seluruh halaman dimuat sekaligus; disarankan *route-level lazy loading* pada pengembangan lanjutan pasca-kompetisi.
