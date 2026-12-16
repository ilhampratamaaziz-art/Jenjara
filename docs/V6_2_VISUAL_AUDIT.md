# JENJARA V6.2 — Full Website Visual Audit & Design Diagnosis

## 1. Executive Summary

Audit visual menyeluruh dilakukan secara **read-only** terhadap seluruh implementasi antarmuka JENJARA pada branch `design/glassmorphism-day-night` (commit `77d9b2a`) melalui inspeksi source code (`src/index.css`, `src/pages/**`, `src/components/**`) serta verifikasi browser langsung di `http://localhost:4175` (Demo Mode) pada Light Mode, Dark Mode, dan tiga ukuran viewport (`1440×900`, `768×1024`, `390×844`).

Secara keseluruhan, fondasi **Aqua Blue Daylight** dan **Midnight Navy Smoked Glass** sudah kuat, konsisten, dan bebas error console (`0 errors, 0 warnings`). Namun audit menemukan **0 temuan P0**, **2 temuan P1**, **6 temuan P2**, dan **4 temuan P3** yang perlu disempurnakan pada tahap refinement berikutnya (V6.3).

---

## 2. Project and Branch Verification

- **Repository**: `ilhampratamaaziz-art/Jenjara`
- **Active branch**: `design/glassmorphism-day-night`
- **Baseline commit**: `77d9b2a` (`chore: prepare JENJARA for Cloudflare Pages preview`)
- **Branch `staging`**: Tidak disentuh.
- **Source code / CSS / config mutations during V6.2**: **0** (audit murni).

---

## 3. Complete Route Inventory

### Demo Mode Routes (`src/DemoWorkspace.tsx`)
1. `/` — `FirstEntryIntro` (jika belum masuk sesi) → `DashboardPage`
2. `/pengajuan-saya` — `MySubmissionsPage`
3. `/pengajuan-saya/baru` — `CreateSubmissionPage`
4. `/pengajuan/:id` — `SubmissionDetailPage`
5. `/approval-inbox` — `ApprovalInboxPage`
6. `/approval-inbox/:id` — `ApprovalDetailPage`
7. `/riwayat-persetujuan` — `ApprovalHistoryPage`
8. `/delegasi` — `DelegationsPage`
9. `/governance` — `GovernancePage`
10. `/audit-trail` — `AuditTrailPage`
11. `/simulator-jalur` — `RouteSimulatorPage`
12. `/bantuan` — `HelpPage`
13. `/dokumentasi` — `DocumentationPage`
14. `*` — Redirect ke `/`

### Production Mode Routes (`src/ProductionApp.tsx`, tidak diaudit langsung di browser karena membutuhkan sesi Supabase)
- `/`, `/pengajuan-saya`, `/pengajuan-saya/baru`, `/pengajuan/:id`, `/approval-inbox`, `/approval-inbox/:id`, `/riwayat-persetujuan`, `/simulator-jalur`, `/bantuan`, `/dokumentasi`, serta `LoginPage` (`ProductionGuard`).
- **Catatan Role Admin**: Di Demo Mode, persona yang tersedia adalah Pemohon, Kepala Unit, Manajer, dan Dewan Juri (`jury`); fitur tata kelola tersedia di `/governance`, `/delegasi`, dan `/audit-trail`. Halaman CRUD manajemen pengguna/unit terpisah **tidak ditemukan** di aplikasi Demo maupun Production UI.

---

## 4. Page-by-Page Audit & Summary Table

| Page / State | Light Mode | Dark Mode | Responsive | Main Issues | Priority |
|---|---|---|---|---|---|
| **Intro (`/`)** | **9/10** (tajam, modern) | **9.5/10** (sinematik, bulan & lampu kota jelas) | **9/10** (proporsional) | Heading `JENJARA` Light Mode dekat tiang jendela gelap | **P3** |
| **Dashboard (`/`)** | **8.5/10** (KPI & glass bersih) | **9/10** (kontras kuat) | **9/10** (0 overflow; `768px` search terpotong `Cari pen...`) | `Dokumentasi` terpotong di scroll Sidebar; judul `Pengajuan Terbaru` terpotong; panah stepper tipis | **P1 / P2** |
| **Pengajuan Saya** | **8.5/10** (tabel & badge rapi) | **9/10** (teks & badge jelas) | **8.5/10** (filter wrap rapi) | Placeholder search terpotong (`...atau u`) | **P3** |
| **Buat Pengajuan Baru** | **8/10** (form & preview jelas) | **9/10** (kontras tinggi) | **8.5/10** (stacking rapi) | Link `<- Kembali` & subjudul tanpa backing di atas tiang jendela gelap (Light) | **P2** |
| **Detail Pengajuan** | **8/10** (stepper & timeline rapi) | **9.5/10** (sangat tajam) | **8.5/10** (stacking rapi) | Link kembali & subjudul `PJ-2026-001` di atas tiang jendela gelap (Light) | **P2** |
| **Approval Inbox** | **8.5/10** (role banner & tab jelas) | **9/10** (badge giliran jelas) | **8.5/10** (wrap bersih) | Judul panjang terpotong dini pada list | **P3** |
| **Detail Persetujuan** | **8/10** (2 kolom terstruktur) | **9.5/10** (active step & panel jelas) | **8.5/10** (panel keputusan turun rapi) | Link `<- Kembali ke Approval Inbox` & subjudul di atas tiang jendela gelap (Light) | **P2** |
| **Riwayat Persetujuan** | **8.5/10** (pagination `1–10/32` rapi) | **9/10** (quote & timestamp tajam) | **8.5/10** (filter stack rapi) | Beberapa teks sekunder `#7D8EA3` / `#70829A` | **P3** |
| **Simulator Jalur** | **8.5/10** (preset & slider responsif) | **8.5/10** (stepper overflow saat 3 tahap) | **8.5/10** (preset wrap rapi) | Box stepper 3-tahap memotong `Persetujuan Akh` (scrollbar horizontal) pada `1440×900` | **P1** |
| **Bantuan & Dokumentasi** | **8/10** (heading unboxed di Light) | **9/10** (tabel RBAC & FAQ tajam) | **8.5/10** (tabel scroll aman) | Heading seksi `/bantuan` tanpa card di atas tiang jendela gelap (Light) | **P2** |
| **Audit Trail / Delegasi / Governance** | **8.5/10** (badge & tabel terbaca) | **9/10** (status Maker-Checker jelas) | **8.5/10** (tabel responsif) | Ketiga route tidak ada di Sidebar (hanya via URL / Search / link footer) | **P2** |
| **Global Modals & Dropdowns** | **9/10** (Search & Settings bersih) | **7.5/10** (dropdown terlalu transparan) | **9/10** (Mobile drawer halus) | Dropdown Notifikasi & Role Switcher Dark Mode mengalami bleed-through dari KPI di belakangnya | **P2** |

---

## 5. Light Mode Audit

- **Kelebihan**: Nuansa frosted aqua (`--glass-card`, `--glass-sidebar`, `--glass-topbar`), latar kantor siang hari terlihat jelas, kartu KPI, tabel, dan tombol primer cyan/sky memiliki hierarki yang matang.
- **Kekurangan Nyata**:
  1. Elemen teks yang berdiri **tanpa card/glass backing** di atas background kantor (`<- Kembali ke ...`, subjudul nomor pengajuan, serta heading seksi di `HelpPage.tsx`) kehilangan kontras ketika melintasi tiang jendela gelap vertikal.
  2. Panah konektor `#94BDE6` pada `ApprovalFlowStepper` di atas kaca transparan tampak terlalu samar di atas gedung gelap.

---

## 6. Dark Mode Audit

- **Kelebihan**: Smoked midnight-navy glass berpadu sangat baik dengan langit malam, bulan, dan lampu kota; keterbacaan tabel dan kartu utama sangat tinggi (`9–9.5/10`).
- **Kekurangan Nyata**:
  1. **8 hardcoded hex text classes** di `src/pages/` dan `src/components/ui/` **belum memiliki aturan harmonisasi** di `src/index.css` (`html[data-theme="dark"]`):
     `text-[#4A617B]`, `text-[#5B4BB8]`, `text-[#5B6C82]`, `text-[#3C6E54]`, `text-[#7D434E]`, `text-[#BE324A]`, `text-[#94A3B8]`, `text-[#3D8CE5]`.
  2. Dropdown mengambang (`Topbar.tsx` Notification & Role Switcher menggunakan `.glass-floating` dengan alpha `0.64–0.76`) membiarkan badge KPI terang di belakangnya tembus pandang dan sedikit mengganggu keterbacaan item dropdown.

---

## 7. Glassmorphism Evaluation

- **Blur & Ordering**: Perbaikan V5.1 (`-webkit-backdrop-filter` sebelum `backdrop-filter`) dan selective tiers V5.2 (`sidebar: 14px`, `topbar: 12px`, `card-elevated: 10px`, `card: 8px`, `floating: 14px`, `subtle: 6px`, nested: `none`) mempertahankan karakter kaca nyata tanpa nested blur ganda.
- **Layer Separation**: Sangat baik antara latar kantor, panel utama, dan modal. Hanya dropdown mengambang di Dark Mode yang memerlukan sedikit peningkatan opasitas agar isi teks tetap dominan di atas konten di belakangnya.

---

## 8. Responsive Audit (`1440×900`, `768×1024`, `390×844`)

- **Horizontal Overflow**: `0` overflow halaman di ketiga breakpoint.
- **Temuan Lokal**:
  - `1440×900`: Sidebar `<nav>` terpotong secara vertikal oleh kartu promo bawah sehingga tautan `Dokumentasi` tersembunyi di bawah lipatan scroll; `Simulator Jalur` memotong label tahap ke-3 (`Persetujuan Akh`).
  - `768×1024`: Sidebar tetap terbuka (`260px`), membuat tombol search Topbar menyempit menjadi `"Cari pen..."`.
  - `390×844`: Hamburger drawer, Topbar, KPI, form, dan pagination tersusun rapi dalam 1 kolom tanpa overlap.

---

## 9. Component Consistency Audit

- **Konsistensi kuat**: `GlassCard`, `Button`, `StatusBadge`, `Modal`, `EmptyState`, dan `AnimatedCounter` konsisten di semua halaman.
- **Inkonsistensi**:
  - Header kembali (`<- Kembali...`) dan judul halaman di beberapa halaman memakai tautan polos di atas background, sedangkan `DashboardPage` memakai Welcome Banner kaca.
  - `ApprovalFlowStepper` pada `RouteSimulatorPage` belum mengizinkan `sm:flex-wrap` seperti pada `DashboardPage` / atau memakai `min-w-27` yang terlalu lebar untuk container 7-kolom.

---

## 10. Design System Audit

- Token warna, blur, border, dan shadow terpusat baik di `src/index.css`.
- **Duplikasi / Hardcoded Debt**: Masih terdapat **63+ kelas warna hex hardcoded** (`bg-[#...]`, `text-[#...]`) di `src/pages/` dan `src/components/ui/` yang bergantung pada blok `!important` di `src/index.css` untuk Dark Mode — sebagian besar sudah ter-cover, namun 8 kelas teks yang tercatat di Bagian 6 belum ter-cover.

---

## 11. Accessibility Findings

- Skip link (`Lewati ke konten utama`), `:focus-visible`, ARIA roles (`switch`, `dialog`, `list`, `aria-current="page"`), `sr-only` pada `AnimatedCounter`, dan `prefers-reduced-motion` berfungsi baik.
- **Peluang perbaikan**: Kontras tautan/heading unboxed di Light Mode di atas tiang jendela gelap & kontras 8 kelas teks Dark Mode yang belum terharmonisasi.

---

## 12. Performance Observations

- `0` console error/warning di semua 12 state.
- Route lazy loading + pagination `Riwayat Persetujuan` (`10` item/halaman) menjaga DOM ringan (`283–513` elemen).
- Trade-off software blur pada headless Lighthouse tetap sesuai catatan V5.2–V5.4.1.

---

## 13. P0–P3 Issue Register

| ID | Halaman | Komponen | Masalah Aktual | Dampak | Prioritas | Rekomendasi Perbaikan |
|---|---|---|---|---|---|---|
| **VIS-01** | Global (`1440×900`, `768×1024`, Mobile Drawer) | `Sidebar.tsx` (`<nav>` + bottom promo card) | Item `Dokumentasi` di bawah `PANDUAN` tersembunyi di bawah lipatan scroll `<nav>` | Pengguna tidak langsung melihat menu `Dokumentasi` tanpa scroll | **P1** | Perkecil tinggi promo card / padding nav atau buat sidebar footer lebih ringkas agar seluruh item utama + Panduan terlihat tanpa scroll di `900px` |
| **VIS-02** | `Simulator Jalur` (`/simulator-jalur`) | `ApprovalFlowStepper.tsx` | Saat jalur 3-tahap aktif di `1440×900`, label `Persetujuan Akhir` terpotong (`Persetujuan Akh`) dengan scrollbar horizontal | Teks tahap akhir terpotong pada desktop lebar | **P1** | Gunakan `compact` atau `sm:flex-wrap` / kurangi `min-w-27` pada container Simulator agar 4 node muat penuh tanpa scroll horizontal |
| **VIS-03** | Global Navigation | `Sidebar.tsx` | Route `/audit-trail`, `/delegasi`, dan `/governance` tidak ada di menu Sidebar | Fitur penting AXIS 2026 sulit ditemukan tanpa URL langsung atau Ctrl+K | **P2** | Tambahkan grup navigasi ringkas (mis. `Tata Kelola`: Delegasi, Governance, Audit Trail) atau tautan terstruktur yang tidak memadati viewport |
| **VIS-04** | `Buat Pengajuan`, `Detail Pengajuan`, `Detail Persetujuan`, `Bantuan` | Unboxed back links, subjudul, section heading | Teks tanpa backing kaca di Light Mode melintasi tiang jendela gelap sehingga kontras turun | Teks navigasi kembali & heading kurang nyaman dibaca di Light Mode | **P2** | Bungkus link kembali dengan pill `glass-subtle` / naikkan `text-shadow` lokal di Light Mode |
| **VIS-05** | Global Dark Mode | `Topbar.tsx` (Notification & Role Switcher dropdowns) | Opasitas `.glass-floating` di Dark Mode membiarkan badge KPI terang di bawahnya sedikit tembus | Mengurangi keterbacaan baris dropdown di Dark Mode | **P2** | Tambah sedikit opasitas background khusus dropdown `.glass-floating` Dark Mode (mis. `0.86–0.90`) tanpa mengubah kartu utama |
| **VIS-06** | Global Dark Mode | `src/index.css` | 8 kelas `text-[#...]` hardcoded belum masuk rule Dark Mode | Sebagian label kecil di halaman internal tampak agak gelap pada Dark Mode | **P2** | Tambahkan 8 kelas hex tersebut ke harmonisasi Dark Mode di `src/index.css` |
| **VIS-07** | `Dashboard` (`768×1024`) | `Topbar.tsx` | Tombol search terpotong menjadi `Cari pen...` saat sidebar terbuka di tablet | Tampilan placeholder terpotong di tablet | **P2** | Sembunyikan teks placeholder search di bawah `lg` (hanya ikon + `Ctrl K` pada desktop) atau kecilkan `sm` text |
| **VIS-08** | `Dashboard` (`/`) | `ApprovalFlowStepper.tsx` | Panah konektor `#94BDE6` terlalu samar di Light Mode | Alur panah antar peran kurang menonjol | **P3** | Gunakan `#0284C7/70` atau `text-primary/75` |
| **VIS-09** | `Pengajuan Saya` | Filter Search Input | Placeholder `Cari nomor pengajuan, judul, jenis, atau u...` terpotong | Terkesan terpotong secara visual | **P3** | Persingkat menjadi `"Cari nomor, judul, atau pemohon..."` |
| **VIS-10** | `Dashboard` & `Approval Inbox` | `Pengajuan Terbaru` / List card | Judul dokumen terpotong dini (`Pengadaan Perangka...`) | Informasi judul kurang penuh | **P3** | Beri ruang kolom judul lebih proporsional / hilangkan `min-w-45` yang membatasi |
| **VIS-11** | `Intro (/)` | `FirstEntryIntro.tsx` | Heading `JENJARA` di Light Mode berada dekat tiang jendela vertikal | Kontras masih terbaca via shadow, tetapi bisa lebih bersih | **P3** | Tambah subtle radial glow halus di belakang heading Light Mode |

---

## 14. Recommended Refinement Roadmap (Untuk V6.3)

1. **Tahap 1 (P1 — Impact Tertinggi)**:
   - Perbaiki scroll/clipping `Sidebar.tsx` agar seluruh item navigasi (termasuk `Dokumentasi` + opsi tata kelola) tampil nyaman.
   - Perbaiki clipping `ApprovalFlowStepper` pada `/simulator-jalur` di `1440×900`.
2. **Tahap 2 (P2 — Konsistensi Light & Dark Mode)**:
   - Tambahkan harmonisasi 8 kelas `text-[#...]` yang tertinggal di `src/index.css`.
   - Tingkatkan opasitas background dropdown Dark Mode agar tidak bleed-through.
   - Beri pill/backing `glass-subtle` pada tautan `<- Kembali` dan heading unboxed di Light Mode.
   - Rapikan tombol search Topbar di breakpoint Tablet `768px`.
3. **Tahap 3 (P3 — Polish Kosmetik)**:
   - Persingkat placeholder `Pengajuan Saya`, perjelas panah stepper, dan longgarkan truncation judul di `Pengajuan Terbaru`.

---

## 15. Final Assessment

JENJARA sudah memiliki identitas **Aqua Daylight & Midnight Smoked Glass** yang sangat kuat, fungsionalitas workflow berjenjang yang solid, dan performa stabil tanpa error console. Menyelesaikan **2 item P1** dan **5–6 item P2** di atas pada tahap V6.3 akan mengangkat kualitas visual seluruh halaman ke level produksi SaaS yang merata tanpa mengubah business logic maupun arsitektur aplikasi.
