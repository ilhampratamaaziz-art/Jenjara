# JENJARA — Production Mode Guide (Tahap D)

**Status:** **Explicit Opt-In Only (`VITE_AUTH_MODE=production`)**  
**Flag Keamanan:** `PRODUCTION_AUTH_IMPLEMENTED = false` (`src/core/authConfig.ts`) — belum diaktifkan untuk pengguna umum.

---

## 1. Variabel Environment

Gunakan `.env.local` (jangan di-commit ke Git; lihat `.env.example`):

```env
# Default aman: demo
VITE_AUTH_MODE=demo

# Aktifkan secara eksplisit untuk pengujian integrasi:
# VITE_AUTH_MODE=production
VITE_SUPABASE_URL=https://zndjbimzymrmxgcfaebk.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<publishable-or-anon-key>
```

> **Peringatan:** Jangan pernah memasukkan `service_role` key, secret key, database password, atau access token ke `VITE_*`.

---

## 2. Perilaku Mode Aplikasi (`src/core/appMode.ts`)

| `VITE_AUTH_MODE` | Konfigurasi Supabase | Mode Terpilih | Perilaku |
|---|---|---|---|
| Tidak diatur / `demo` | Tidak dibutuhkan | `demo` | Aplikasi Demo Mode utuh (`LocalStorage` + seed data + Role Switcher) |
| `production` | Tidak lengkap / tidak valid | `production_misconfigured` | Menampilkan layar error konfigurasi eksplisit (**tidak** diam-diam fallback ke Demo Mode) |
| `production` | Lengkap & valid | `production` | Memasang `<AuthProvider>`, `<ProductionGuard>`, `<ProductionShell>`, dan rute Supabase |

---

## 3. Prasyarat Sebelum Menguji Production Mode Secara Live
1. Akun pengguna sudah dibuat di Supabase Auth (`auth.users`).
2. Baris `public.units` resmi sudah tersedia.
3. Baris `public.profiles` (`is_active = true`, `unit_id` terisi) sudah tersedia.
4. Baris `public.role_assignments` (`is_active = true`) sudah ditetapkan.
5. Minimal satu `public.approval_rules` resmi (`is_active = true`, `is_demo_assumption = false`) sudah dipublikasikan melalui Maker-Checker agar pengajuan dapat dikirim.
