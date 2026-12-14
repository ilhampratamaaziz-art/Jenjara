# JENJARA — Phase F: Staging Project Assessment (`zznmlbioswinpddxjfpk`)

**Tanggal Pemeriksaan:** 14 Desember 2026  
**Metode:** Read-only via `npx supabase orgs list` dan `npx supabase projects list` (0 perubahan, 0 restore, 0 koneksi ke `zndjbimzymrmxgcfaebk`).

---

## 1. Identitas & Status Project
| Atribut | `zznmlbioswinpddxjfpk` | `rvdyenspajhhrlnvhpmb` *(Pembanding)* | `zndjbimzymrmxgcfaebk` *(Pembanding)* |
|---|---|---|---|
| **Nama Project** | `ilhampratamaaziz-art's Project` | `d-laundry` | `ilhampratamaaziz-art's Project` |
| **Organization ID** | **`ewsqrhknbravttxozojr`** | **`ewsqrhknbravttxozojr`** | `bycerrkiwabdlsmslcto` |
| **Organization Name** | **`dlaundry`** | **`dlaundry`** | **`Jenjara`** |
| **Region** | `ap-southeast-1` (Singapore) | `ap-southeast-1` (Singapore) | `ap-northeast-1` (Tokyo) |
| **Status** | **`INACTIVE`** (paused) | `ACTIVE_HEALTHY` | `ACTIVE_HEALTHY` |
| **Postgres Version** | `17.12.0.002` | `17.12.0.002` | `17.12.0.002` |
| **Created At** | `2026-12-12T12:53:53Z` | `2026-12-12T15:45:29Z` | `2026-12-14T09:55:23Z` |

## 2. Apakah Bisa Digunakan Sebagai Staging JENJARA?
**TIDAK DISARANKAN.** Project `zznmlbioswinpddxjfpk` berada di **organization `dlaundry` (`ewsqrhknbravttxozojr`)**, bukan di organization **`Jenjara` (`bycerrkiwabdlsmslcto`)**, dan dibuat pada hari yang sama (12 Desember 2026, ~3 jam lebih awal) dengan project aktif `d-laundry`.

## 3. Risiko & Keterbatasan
1. **Pelanggaran Isolasi Organisasi / Produk:** `zznmlbioswinpddxjfpk` termasuk dalam organization `dlaundry`; mencampur billing, RBAC anggota tim, kuota project, dan data staging JENJARA ke dalam organization D'Laundry berisiko secara operasional maupun keamanan.
2. **Isi Database Tidak Dapat Diverifikasi Tanpa Restore:** Karena berstatus `INACTIVE`, isi schema/data lama di dalamnya tidak dapat diinspeksi secara read-only tanpa me-restore project terlebih dahulu (berpotensi berisi skema atau sisa uji D'Laundry).
3. **Perbedaan Region:** `zznmlbioswinpddxjfpk` berada di `ap-southeast-1`, sedangkan produksi JENJARA (`zndjbimzymrmxgcfaebk`) berada di `ap-northeast-1`.
4. **Status Pemulihan:** Project `INACTIVE` di Supabase biasanya dapat dipulihkan dari dashboard, tetapi memulihkannya melanggar larangan modifikasi pada tahap pemeriksaan ini dan tetap tidak menyelesaikan masalah lintas-organisasi.

## 4. Estimasi Biaya
- CLI tidak menampilkan data paket billing aktual untuk kedua organisasi (`dlaundry` maupun `Jenjara`).
- **Perkiraan umum Supabase (perlu diverifikasi pemilik di dashboard billing):**
  - Jika organization **`Jenjara` (`bycerrkiwabdlsmslcto`)** menggunakan **Free Plan** dan masih memiliki slot (maks 2 project aktif gratis per user/org tergantung aturan akun): **\$0/bulan**.
  - Jika membutuhkan **Pro Plan** / slot tambahan: mulai **\$25/bulan** + biaya compute project tambahan (sesuai halaman billing Supabase).

## 5. Rekomendasi Final
# **`CREATE NEW`**

Buat **1 project staging baru** di dalam organization **`Jenjara` (`bycerrkiwabdlsmslcto`)** dengan region yang sama (`ap-northeast-1`) agar isolasi organisasi, billing, IAM, dan paritas region terjaga sepenuhnya. **Jangan** memakai ulang `zznmlbioswinpddxjfpk` dari organization `dlaundry`.
