# JENJARA — Sistem Persetujuan Organisasi

**Dark Luxury Gold — Soft Executive | Enterprise Multi-Tier Approval & Governance**
Bahasa Indonesia

---

## Ringkasan Produk

**JENJARA** adalah aplikasi untuk mengelola pengajuan, proses persetujuan bertingkat, delegasi wewenang, dan riwayat aktivitas organisasi dalam satu sistem terintegrasi.

### Fitur Utama
- **Dashboard Analitik Aktual**: Menampilkan statistik *Total Pengajuan*, *Menunggu Persetujuan*, *Disetujui*, dan *Ditolak* yang dihitung langsung dari data aktual, dilengkapi grafik *Tren Pengajuan (6 Bulan Terakhir)*, donut *Distribusi Status*, *Alur Persetujuan Bertingkat*, *Pengajuan Terbaru*, dan *Aktivitas Terbaru*.
- **Pengajuan Saya**: Pencarian, filter 6 status (`Draft`, `Pending`, `In Review`, `Approved`, `Rejected`, `Cancelled`), cakupan unit, dan tampilan tabel responsif.
- **Buat Pengajuan (3 Tahap)**: Alur `Isi Formulir → Konfirmasi → Selesai`, validasi input, lampiran dokumen, simpan draf, serta pratinjau jalur persetujuan otomatis secara real-time.
- **Approval Inbox & Detail Approval**: Antrean persetujuan berbasis giliran jenjang (`Kepala Unit`, `Manajer`, `Direktur`), aksi *Setujui* dan *Tolak* (wajib alasan minimal 5 karakter), pencegahan persetujuan ganda & lompatan tahap, serta panel keputusan.
- **Delegasi Wewenang & Tata Kelola (Maker-Checker)**: Pelimpahan wewenang berbatas waktu dan peninjauan perubahan kebijakan dengan pemisahan peran *Maker* dan *Checker*.
- **Detail Pengajuan, Riwayat Persetujuan & Audit Trail**: Stepper jalur persetujuan, status setiap tahap, pembatalan draf/pending, serta log audit kronologis.
- **Simulator Jalur**: Simulasi rute persetujuan berdasarkan nominal pengajuan tanpa mengubah data aktif.
- **Global Search (`Ctrl+K`), Notifikasi & Pengaturan**: Pencarian cepat lintas pengajuan dan halaman, popover notifikasi, serta pengelolaan preferensi workspace lokal.

---

## Sistem Desain — Dark Luxury Gold (Soft Executive)

JENJARA menggunakan satu tema gelap permanen **Dark Luxury Gold — Soft Executive**:

| Token | Nilai | Penggunaan |
|---|---|---|
| Background Canvas | `#101010` | Latar utama aplikasi |
| Sidebar | `#171715` | Panel navigasi vertikal |
| Surface / Card | `#1E1D1A` | Kartu dan panel konten |
| Elevated / Hover | `#26241F` | Permukaan interaktif dan hover |
| Primary Gold | `#C5A46D` | Aksi utama & aksen aktif |
| Soft Gold | `#D6BD8A` | Sorotan teks & angka utama |
| Text Primary | `#F0ECE3` | Teks utama kontras tinggi |
| Text Secondary | `#A9A397` | Teks sekunder & metadata |
| Border Soft | `#37332B` | Garis pemisah & border kartu |

Tipografi menggunakan **Plus Jakarta Sans** (heading/display) dan **Inter** (body/UI).

---

## Arsitektur & Struktur Folder

```text
src/
├── core/
│   ├── types.ts              # Model data bertipe penuh
│   ├── accessControl.ts      # Matriks peran & otorisasi klien
│   ├── appMode.ts            # Pemisahan eksplisit mode lokal vs produksi (fail-closed)
│   ├── routingEngine.ts      # Modul terpusat aturan & eksekusi workflow persetujuan
│   ├── referenceCache.ts     # Cache TTL per-client untuk data referensi statis
│   ├── seedData.ts           # Data awal simulasi lokal & persona
│   ├── persistence.ts        # PersistenceAdapter berbasis LocalStorage
│   └── auth/                 # Integrasi Supabase Auth & context pengguna produksi
├── services/                 # Layanan Supabase RPC & query terketik (Production Mode)
├── store/
│   └── useWorkspaceStore.ts  # State management Zustand
├── motion/                   # Sistem animasi Framer Motion & dukungan prefers-reduced-motion
├── components/               # Komponen UI, Intro, Dashboard & Shell
├── pages/                    # Halaman aplikasi (mode simulasi lokal & pages/production/)
└── test/                     # Unit & integration tests (Vitest + Testing Library)
```

---

## Aturan Jalur Persetujuan & Pemisahan Mode

Konfigurasi standar di `src/core/routingEngine.ts`:

| Nominal | Jalur Persetujuan |
|---|---|
| `< Rp1.000.000` | Kepala Unit |
| `Rp1.000.000 – < Rp5.000.000` | Kepala Unit → Manajer |
| `≥ Rp5.000.000` | Kepala Unit → Manajer → Direktur |

- **Mode Simulasi Lokal (`VITE_AUTH_MODE` selain `production`):** Berjalan mandiri dengan penyimpanan `LocalStorage` dan fitur *Ganti Peran* untuk peninjauan alur kerja lintas peran (`Pemohon`, `Kepala Unit`, `Manajer`, `Direktur`, `Auditor / Peninjau`).
- **Production Mode (`VITE_AUTH_MODE=production`):** Terhubung ke Supabase Auth, Row Level Security (RLS), dan PostgreSQL RPC (`jenjara_create_draft`, `jenjara_submit_submission`, `jenjara_decide_submission`, `jenjara_create_delegation`, `jenjara_decide_rule_change_request`) dengan pemeriksaan fail-closed apabila konfigurasi Supabase belum tersedia.

---

## Cara Menjalankan Proyek

### Prasyarat
- Node.js `>= 22`
- npm `>= 10`

### Perintah
```bash
# Instal dependensi
npm install

# Jalankan server pengembangan (mode simulasi lokal)
npm run dev:demo

# Cek tipe TypeScript
npm run typecheck

# Jalankan ESLint
npm run lint

# Jalankan seluruh unit & integration tests
npx vitest run src/test --pool=forks --poolOptions.forks.maxForks=1

# Build produksi (Mode Simulasi / Production)
npm run build:demo
npm run build
```
