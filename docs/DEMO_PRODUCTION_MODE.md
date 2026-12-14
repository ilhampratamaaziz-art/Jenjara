# JENJARA — Demo Mode vs Production Foundation Separation (Tahap C)

**Status Aktif Aplikasi:** **100% Demo Mode (`PRODUCTION_AUTH_IMPLEMENTED = false`)**

---

## 1. Perbandingan Isolasi Mode

| Aspek | Demo Mode *(Aktif Default)* | Production Foundation *(Tersedia, Belum Aktif)* |
|---|---|---|
| **Flag Kontrol** | `PRODUCTION_AUTH_IMPLEMENTED = false` (`src/core/authConfig.ts`) | Baru aktif bila seluruh checklist E2E & security selesai |
| **Sumber Data** | `localStoragePersistence` (`jenjara_workspace_state_v3`) + `src/core/seedData.ts` | Supabase PostgreSQL (`src/services/*.service.ts`) + RLS |
| **Sumber Identitas & Role** | `DEMO_PERSONAS` & Role Switcher Topbar (simulasi lokal) | Supabase Auth (`session.user.email`) + `public.role_assignments` |
| **Koneksi Supabase** | Tidak dibutuhkan; tidak melakukan transaksi produksi | Singleton `supabaseClient` (`VITE_SUPABASE_URL` + publishable/anon key) |
| **Dampak Uji Konektivitas** | Tetap Demo Mode walau `/auth/v1/settings` mengembalikan HTTP 200 | Konektivitas berhasil **tidak** mengaktifkan Production Mode |
| **UI & Komponen** | Seluruh 10 halaman & animasi berjalan identik dengan baseline | Belum di-mount ke `src/App.tsx` hingga Tahap D/E disetujui |
| **Upload Lampiran** | Metadata lokal simulasi | **Diblokir** sampai RPC registrasi terverifikasi |

---

## 2. Guardrails Produksi Sebelum Aktivasi
Production Mode **tidak boleh** diaktifkan (`PRODUCTION_AUTH_IMPLEMENTED = true`) sampai:
1. `<AuthProvider>`, halaman `/login`, dan route guard terpasang.
2. Seluruh halaman utama membaca/menulis lewat `src/services/*` tanpa `seedData` atau `localStorage`.
3. Role Switcher Demo Mode nonaktif mutlak di Production Mode.
4. Kebijakan resmi (`units`, `profiles`, `role_assignments`, `approval_rules` dengan `is_demo_assumption = false`) tersedia di database.
5. Seluruh pengujian keamanan multi-user (`SEC-01` s.d. `SEC-15` di [AUTH_AND_RLS_TEST_MATRIX.md](./AUTH_AND_RLS_TEST_MATRIX.md)) lulus di lingkungan uji dengan JWT asli.
6. Reproducibility 15 migration & gap trigger/RPC (`register_attachment`) terselesaikan atau memiliki keputusan mitigasi tertulis.
