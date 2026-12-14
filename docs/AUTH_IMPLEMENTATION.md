# JENJARA — Authentication Foundation Implementation (Tahap C)

**Status:** **Foundation Complete (Belum Diaktifkan di `App.tsx`)**  
**Production Flag:** `PRODUCTION_AUTH_IMPLEMENTED = false` (`src/core/authConfig.ts` tidak diubah)

---

## 1. Struktur Modul (`src/core/auth/`)

| File | Tanggung Jawab |
|---|---|
| `src/core/auth/auth.types.ts` | Tipe domain auth: `ServerRole`, `PolicyCapability`, `ProfileRecord` (tanpa kolom `email`), `RoleAssignmentRecord`, `UnitRecord`, `AuthenticatedContext`, `AuthError`, `AuthState`, `AuthContextValue`. |
| `src/core/auth/auth.service.ts` | Operasi Supabase Auth terpusat: `getCurrentSession`, `signInWithPassword`, `signOutSession`, `subscribeToAuthStateChange`, `loadAuthenticatedContext`, dan `mapAuthError`. |
| `src/core/auth/AuthProvider.tsx` | React context provider dengan initial session check, auth state listener (`SIGNED_OUT` dll.), request-sequence guard anti-race condition, error/loading state, dan safe unconfigured mode (`client = null`). |
| `src/core/auth/useAuth.ts` | Hook konsumsi `AuthContext` dengan error eksplisit bila dipakai di luar `<AuthProvider>`. |

---

## 2. Aturan Keamanan yang Ditegakkan

1. **Sumber Email:** Email pengguna diambil **hanya** dari Supabase Auth session (`session.user.email`). Tidak pernah memanggil `profiles.select('*')` atau meminta `profiles.email` (terverifikasi `REVOKED` pada `authenticated` di database live).
2. **Explicit Column Projection:** `PROFILE_SELF_COLUMNS`, `ROLE_ASSIGNMENT_COLUMNS`, dan `UNIT_COLUMNS` mendefinisikan daftar kolom eksplisit tanpa wildcard `*`.
3. **Zero Client-Side Role Trust:** `AuthProvider` membaca `public.role_assignments` (`is_active = true`) dari server. Tidak ada fungsi untuk memilih/mengubah role produksi dari browser, LocalStorage, atau Demo Role Switcher.
4. **Safe Error Mapping:** `mapAuthError()` menerjemahkan error Supabase ke pesan Bahasa Indonesia yang aman tanpa membocorkan stack trace, detail SQL, atau apakah email tertentu terdaftar.
5. **No `service_role` Key:** Seluruh auth foundation menggunakan singleton publishable/anon client dari `src/core/supabase.ts`.

---

## 3. Yang Belum Dilakukan (Di Luar Scope Tahap C)
- Pemasangan `<AuthProvider>` di `src/App.tsx` dan pembuatan halaman `/login`.
- Route guards UI (`RequireAuth`/`RequireRole`) untuk Production Mode.
- Aktivasi `PRODUCTION_AUTH_IMPLEMENTED = true`.
- Pengujian multi-user live dengan JWT asli (menunggu akun uji / staging).
