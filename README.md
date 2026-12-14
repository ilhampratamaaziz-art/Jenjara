# JENJARA — Intelligent Approval Workspace

**Bright Premium Glassmorphism | Global Motion System | Full Interactive Application**  
Versi `2.0.0` • Target: **AXIS 2026 Competition** • Bahasa Indonesia

---

## Ringkasan Produk

**JENJARA** adalah aplikasi web pengelolaan pengajuan dan persetujuan dokumen secara berjenjang. Sistem mengubah proses administrasi manual menjadi workflow digital yang terstruktur, otomatis, transparan, dan akuntabel.

### Fitur Utama
- **Dashboard Analitik Aktual**: Menampilkan statistik *Total Pengajuan*, *Dalam Proses*, *Disetujui*, dan *Ditolak* yang dihitung langsung dari data real-time, lengkap dengan *Simulasi Jalur Persetujuan*, *Pengajuan Terbaru*, dan *Aktivitas Terbaru*.
- **Pengajuan Saya**: Pencarian, filter 6 status (`Draft`, `Pending`, `In Review`, `Approved`, `Rejected`, `Cancelled`), cakupan unit, dan tampilan tabel responsif (berubah menjadi daftar kartu pada layar seluler).
- **Buat Pengajuan (3 Tahap)**: Panduan langkah `Isi Formulir → Konfirmasi → Selesai`, validasi menyeluruh, unggah metadata lampiran opsional, simpan draf, serta pratinjau **Jalur Persetujuan (Otomatis)** secara real-time.
- **Approval Inbox & Detail Approval**: Antrean persetujuan berbasis giliran jenjang (`Kepala Unit`, `Manajer`, `Direktur`), aksi *Setujui* dan *Tolak* (wajib alasan minimal 5 karakter), pencegahan persetujuan ganda & lompatan tahap, serta panel keputusan interaktif.
- **Detail Pengajuan & Audit Timeline**: Visualisasi stepper jalur persetujuan, status setiap tahap, catatan penyetuju, pembatalan pengajuan, dan jejak audit kronologis.
- **Riwayat Persetujuan**: Rekap seluruh keputusan dan perubahan status lengkap dengan filter status hasil, filter aktor, dan pencarian.
- **Simulator Jalur**: Eksplorasi nominal pengajuan dengan input angka, slider interaktif, dan tombol uji cepat tanpa memodifikasi data pengajuan asli.
- **Bantuan & Dokumentasi**: Panduan interaktif langkah demi langkah, legenda status, dokumentasi arsitektur, tabel aturan persetujuan, dan matriks peran.
- **Global Search (`Ctrl+K`) & Notifikasi**: Pencarian cepat lintas pengajuan & halaman, popover notifikasi, pengaturan tampilan, dan tombol **Reset Data Demo**.

---

## Sistem Desain — Bright Premium Glassmorphism

JENJARA dirancang dengan estetika **Bright Premium Glassmorphism**: cerah, bersih, berlapis, dan tetap mengutamakan keterbacaan (*readability*).

| Token | Nilai | Penggunaan |
|---|---|---|
| Background | `#F8FAFC` | Latar utama dengan bias pastel lembut |
| Surface | `#FFFFFF` | Permukaan frosted glass berlapis |
| Primary | `#78BDF5` | Aksi utama & aksen navigasi |
| Secondary | `#B9AEFF` | Aksen pendukung |
| Powder Blue | `#DCEEFF` | Permukaan aktif & sorotan lembut |
| Lavender | `#E9E4FF` | Aksen sekunder |
| Success | `#64CD94` | Status Disetujui |
| Warning | `#F5D068` | Status Menunggu |
| Danger | `#FF8A9A` | Status Ditolak |
| Text Primary | `#344256` | Teks utama kontras tinggi |
| Text Secondary | `#8B98A9` | Teks sekunder & metadata |

Tipografi menggunakan **Plus Jakarta Sans** (heading/display) dan **Inter** (body/UI).

---

## Sistem Animasi Global (Global Motion System)

Seluruh 10 halaman menggunakan sistem animasi terpusat di [`src/motion/`](src/motion/):
1. **Sidebar Active Indicator (`NavigationIndicator`)**: Shared-layout animation (`layoutId`) yang berpindah mulus antar menu tanpa *unmount*.
2. **Page-to-Page Transition (`PageTransition` + `AnimatePresence mode="wait"`)**: Halaman lama menjalankan *exit animation* terlebih dahulu sebelum halaman baru masuk, tanpa *flicker*, *blank screen*, atau *layout jump*.
3. **Sequential Content Reveal (`StaggerContainer` & `StaggerItem`)**: Elemen halaman baru muncul bertahap sesuai hierarki informasi (judul → kontrol/KPI → konten utama → informasi pendukung).
4. **Aksesibilitas**: Mendukung `prefers-reduced-motion` secara penuh melalui `<MotionConfig reducedMotion="user">` dan aturan CSS media query.

---

## Arsitektur & Struktur Folder

```text
src/
├── core/
│   ├── types.ts              # Model data bertipe penuh
│   ├── routingEngine.ts      # Modul terpusat aturan & eksekusi workflow persetujuan
│   ├── seedData.ts           # Dataset demo awal (12 pengajuan, audit log, persona)
│   ├── persistence.ts        # PersistenceAdapter berbasis LocalStorage (siap diganti backend)
│   └── formatters.ts         # Format Rupiah, tanggal Indonesia, nomor pengajuan
├── store/
│   └── useWorkspaceStore.ts  # State management Zustand terintegrasi dengan core logic
├── motion/
│   ├── variants.ts           # Konfigurasi timing & varian animasi terpusat
│   └── MotionPrimitives.tsx  # NavigationIndicator, PageTransition, Stagger, Modal, Dropdown, Toast
├── components/
│   ├── ui/                   # GlassCard, Button, StatusBadge, Modal, Toast, Stepper, BrandLogo
│   └── shell/                # Persistent AppShell, Sidebar, Topbar, GlobalSearchModal, SettingsModal
├── pages/                    # Seluruh 10 halaman aplikasi
└── test/                     # Unit test routing engine, workflow, persistensi, dan navigasi
```

---

## Aturan Routing & Asumsi Demo

Konfigurasi batas nominal berikut merupakan **asumsi demonstrasi AXIS 2026** (bukan kebijakan organisasi baku) dan dapat diubah secara terpusat di `src/core/routingEngine.ts`:

| Nominal | Jalur Persetujuan |
|---|---|
| `< Rp1.000.000` | Kepala Unit |
| `Rp1.000.000 – < Rp5.000.000` | Kepala Unit → Manajer |
| `≥ Rp5.000.000` | Kepala Unit → Manajer → Direktur |

### Mode Peran Demonstrasi (Role Switcher)
Gunakan **Role Switcher** di kanan atas Topbar untuk beralih peran kapan saja:
- **Pemohon**: `Ilham Pratama`
- **Penyetuju — Kepala Unit (Tingkat 1)**: `Dr. Andi Saputra`
- **Penyetuju — Manajer (Tingkat 2)**: `Nadia Kusuma, M.M.`
- **Penyetuju — Direktur (Tingkat 3)**: `Ir. Hendra Wijaya`
- **Juri / Pengunjung**: `Dewi Kartika`

> **Catatan Keamanan & Penyimpanan**: Role Switcher dan penyimpanan `LocalStorage` (`jenjara_workspace_state_v3`) ditujukan semata untuk demonstrasi prototipe lokal, bukan sistem autentikasi atau basis data multi-user produksi.

---

## Cara Menjalankan Proyek

### Prasyarat
- Node.js `>= 18`
- npm `>= 9`

### Perintah
```bash
# Instal dependensi
npm install

# Jalankan server pengembangan
npm run dev

# Cek tipe TypeScript
npm run typecheck

# Jalankan ESLint
npm run lint

# Jalankan seluruh automated test (Vitest)
npm test

# Build produksi
npm run build
```

Lihat laporan pengujian lengkap di [`TESTING_REPORT.md`](TESTING_REPORT.md).
