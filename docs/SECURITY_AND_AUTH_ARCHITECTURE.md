# JENJARA — Enterprise Authentication, RBAC & Database Security Architecture

> **STATUS DOKUMEN: `SUPERSEDED` (TIDAK BERLAKU SEBAGAI SUMBER KEBENARAN IMPLEMENTASI DATABASE/RLS)**  
> Dokumen rancangan awal ini disusun sebelum Tahap 2B–2D (Final Architecture Freeze) dan Tahap 3.1C–3.1D. Bagian skema database (9 tabel), aturan `policy_dependent`, dan rancangan RLS lama di bawah **telah digantikan seluruhnya** oleh empat dokumen arsitektur utama berikut:
> 1. [DATABASE_ARCHITECTURE.md](./DATABASE_ARCHITECTURE.md) (16 tabel, constraint, Break-Glass 4 jam + 24 jam overdue, `audit_export_batches`, `is_demo_assumption`)
> 2. [ENTITY_RELATIONSHIP.md](./ENTITY_RELATIONSHIP.md) (ERD 16 tabel, state machine pengajuan & Break-Glass, kamus `ON DELETE` lengkap)
> 3. [RLS_POLICY_MATRIX.md](./RLS_POLICY_MATRIX.md) (predikat SQL RLS konkret 16 tabel, `storage.objects` bucket privat, dan kontrak privilege helper schema `private`)
> 4. [DATA_MIGRATION_PLAN.md](./DATA_MIGRATION_PLAN.md) (urutan DDL topologis, strategi rollback, dan Open Decisions pre-migration vs pre-go-live)
>
> **Jangan** menggunakan isi dokumen lama ini untuk membuat migration SQL, policy RLS, ataupun konfigurasi RBAC produksi.

**Status Dokumen Lama:** Arsip Rancangan Awal (Superseded)  
**Audit Repository Saat Ini:** Tidak ditemukan `@supabase/supabase-js`, kredensial `.env`, maupun folder migrasi `supabase/` di repository. Aplikasi berjalan dalam **Demo Mode** (`LocalStorage`), terpisah secara tegas dari kontrak **Production Mode**.

---

## 1. Pemisahan Demo Mode vs Production Mode

Implementasi persiapan berada di [`src/core/authConfig.ts`](../src/core/authConfig.ts) dan [`src/core/accessControl.ts`](../src/core/accessControl.ts):

- **Demo Mode (`mode: 'demo'`)**:
  - Aktif hanya ketika `VITE_AUTH_MODE !== 'production'` atau kredensial `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` belum dikonfigurasi.
  - Mengizinkan Demo Role Switcher (`Pemohon`, `Kepala Unit`, `Manajer`, `Direktur`, dan `Juri / Pengunjung`) untuk simulasi demonstrasi lokal di `LocalStorage`.
- **Production Mode (`mode: 'production'`)**:
  - Aktif hanya melalui environment build/runtime (`VITE_AUTH_MODE=production` + `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`).
  - **Tidak pernah membaca** `localStorage` atau query parameter URL (`?demo=...`) untuk menentukan mode.
  - `canUseDemoRoleSwitcher()` otomatis bernilai `false` dan `setActivePersona()` diblokir di store.
  - Role `jury` tidak valid di Production Mode (semua permission `hasPermission` bernilai `false`).

---

## 2. Rancangan Supabase Authentication (Login Page & Session)

Sesuai kontrak [`AuthAdapter`](../src/core/accessControl.ts) dan [`validateLoginCredentials`](../src/core/accessControl.ts):

1. **Halaman Login (`/login` pada fase aktivasi Supabase)**:
   - Input email perusahaan & kata sandi (minimal 8 karakter).
   - Tombol *show/hide password* dengan `aria-pressed` dan `aria-label`.
   - Validasi klien + pesan error autentikasi generik (tanpa membocorkan apakah email terdaftar).
   - Loading state tombol masuk + pencegahan double submit.
2. **Kebijakan Pembuatan Akun**:
   - **DILARANG** membuka registrasi publik mandiri (`signUp` publik dinonaktifkan di Supabase Auth settings).
   - Akun pegawai dibuat atau diundang oleh administrator berwenang melalui Admin API / Dashboard Supabase, lalu dipetakan ke tabel `profiles` dan `role_assignments`.
3. **Session Handling & Protected Routes**:
   - Menggunakan sesi JWT HTTP/PKCE standar `@supabase/supabase-js` (`onAuthStateChange` + `getSession`).
   - Seluruh rute aplikasi (`/`, `/pengajuan-saya`, `/approval-inbox`, dll.) dibungkus `RequireAuth` + `RequireRole` ketika `mode === 'production'`.
   - Tombol Logout memanggil `supabase.auth.signOut()` dan membersihkan state memori aplikasi.

---

## 3. Rancangan Role-Based Access Control (RBAC)

### 3.1 Role Produksi Resmi
1. `applicant` (**Pemohon**)
2. `kepala_unit` (**Kepala Unit** — Penyetuju Tingkat 1)
3. `manajer` (**Manajer** — Penyetuju Tingkat 2)
4. `direktur` (**Direktur** — Penyetuju Tingkat 3 / Akhir)

> `jury` (**Juri / Pengunjung**) **bukan role produksi** dan hanya tersedia pada Demo Mode dengan akses read-only.

### 3.2 Matriks Permission Awal (Sumber Kebenaran: `ROLE_PERMISSION_SPECS`)

| Hak Akses | Pemohon | Kepala Unit | Manajer | Direktur | Juri (Demo Only) |
|---|---|---|---|---|---|
| Buat pengajuan | Ya | Sesuai kebijakan | Sesuai kebijakan | Sesuai kebijakan | Tidak (Read-Only) |
| Lihat pengajuan sendiri | Ya | Ya | Ya | Ya | Tidak |
| Lihat pengajuan unit / lintas tahap | Tidak | Ya | Ya | Ya | Ya (Read-Only) |
| Batalkan pengajuan milik sendiri | Ya (Draft/Pending) | Sesuai kebijakan | Sesuai kebijakan | Sesuai kebijakan | Tidak |
| Approve / Reject Tahap 1 | Tidak | **Ya** | Tidak | Tidak | Tidak |
| Approve / Reject Tahap 2 | Tidak | Tidak | **Ya** | Tidak | Tidak |
| Approve / Reject Tahap 3 | Tidak | Tidak | Tidak | **Ya** | Tidak |
| Gunakan Simulator Jalur | Ya | Ya | Ya | Ya | Ya |
| Kelola akun pengguna | Tidak | Tidak | Tidak | Tidak | Tidak |

---

## 4. Rancangan Skema Database & Row Level Security (Supabase PostgreSQL)

> **Prinsip Kritis**: Jangan pernah memeriksa role dari `auth.jwt() -> 'user_metadata'` yang dapat dimodifikasi oleh pengguna melalui `supabase.auth.updateUser()`. Sumber kebenaran role wajib berada di tabel server `public.role_assignments` yang hanya dapat ditulis oleh service/administrator.

### 4.1 Tabel Inti
- `public.units (id, code, name, created_at)`
- `public.profiles (id references auth.users, full_name, email, unit_id references units, is_active, created_at)`
- `public.role_assignments (id, user_id references profiles, role text check (role in ('applicant','kepala_unit','manajer','direktur')), unit_id references units nullable, assigned_by, created_at)`
- `public.approval_rules (id, name, min_amount, max_amount, is_active, created_at)`
- `public.approval_rule_steps (id, rule_id references approval_rules, step_order, approver_role, subtitle)`
- `public.submissions (id, submission_number unique, applicant_id references profiles, unit_id references units, title, type, amount numeric check (amount >= 1000), description, status, rule_id, rule_name, current_step_order, created_at, updated_at)`
- `public.submission_approvals (id, submission_id references submissions, step_order, approver_role, assigned_approver_id references profiles, status, decided_by references profiles, decided_at, note)`
- `public.audit_logs (id, submission_id references submissions, actor_id references profiles, actor_role, action, old_status, new_status, note, created_at)` — **append-only**.
- `public.attachments (id, submission_id references submissions, storage_path, file_name, size_bytes, mime_type, uploaded_by, created_at)`

### 4.2 Contoh Kebijakan RLS (Wajib Diaktifkan pada Semua Tabel)
- Helper fungsi SQL `SECURITY DEFINER`:
  - `public.current_user_has_role(target_role text)`: mengecek `exists (select 1 from public.role_assignments where user_id = auth.uid() and role = target_role)`.
- `submissions`:
  - `SELECT`: pemohon melihat miliknya (`applicant_id = auth.uid()`), atau penyetuju yang tercantum pada `submission_approvals` / unit terkait.
  - `INSERT`: hanya pengguna terautentikasi dengan `applicant_id = auth.uid()`; kalkulasi `approval_route` dan `submission_approvals` **wajib dieksekusi oleh PostgreSQL RPC / Edge Function** berdasarkan `amount`, bukan dipercaya dari payload client!
  - `UPDATE`: **Dilarang langsung dari client** untuk mengubah `status`, `amount`, `current_step_order`, atau `rule_id`. Perubahan status hanya melalui RPC tervalidasi (`submit_draft`, `cancel_submission`, `process_approval_decision`).
- `submission_approvals`:
  - `UPDATE` langsung diblokir; keputusan hanya melalui fungsi RPC `process_approval_decision(submission_id, decision, note)` yang memverifikasi `auth.uid()`, `role_assignments`, urutan `step_order = current_step_order`, dan mengunci baris (`SELECT ... FOR UPDATE`) untuk mencegah *race condition* & double approval.
- `audit_logs`:
  - `SELECT`: sesuai hak lihat pengajuan terkait.
  - `INSERT / UPDATE / DELETE`: **Ditolak total** untuk role `authenticated`/`anon`; hanya fungsi/trigger server `SECURITY DEFINER` yang dapat menyisipkan baris audit baru (immutable audit trail).
- **Kunci Rahasia**: `SUPABASE_SERVICE_ROLE_KEY` **tidak boleh** pernah dimasukkan ke bundle Vite / `VITE_*`.

---

## 5. Audit 10 Risiko Keamanan & Status Mitigasi

| No | Risiko Keamanan | Status Saat Ini (Demo Mode) | Mitigasi Wajib di Production Mode |
|---:|---|---|---|
| 1 | Unauthorized role switching | Dikunci di `useWorkspaceStore` via `canUseDemoRoleSwitcher()`; aktif hanya di Demo Mode. | Role Switcher nonaktif total; role dibaca server dari `role_assignments`. |
| 2 | Direct URL access ke halaman terlarang | `canAccessRoute()` disiapkan di `accessControl.ts`; `ApprovalDetailPage` menolak aksi selain giliran. | Guard rute di frontend (`RequireAuth`/`RequireRole`) + penolakan API/RLS di server. |
| 3 | IDOR pada detail pengajuan | Semua data demo berada di memori/LocalStorage klien yang sama (simulasi). | RLS `SELECT` membatasi baris hanya ke pemilik atau approver terkait. |
| 4 | Unauthorized approval | `assertCanProcessDecision()` memverifikasi `approverLevel === currentStep.level`. | Verifikasi ulang `auth.uid()` & `role_assignments` di PostgreSQL RPC / Edge Function. |
| 5 | Duplicate approval | Dicegah di `routingEngine.ts` (`status !== 'Current'`, status selesai ditolak) + UI lock `decisionLockRef`. | Transaksi database dengan row-level lock (`FOR UPDATE`) pada `submissions`. |
| 6 | Unauthorized cancellation | `canCancelSubmissionByUser()` memverifikasi `submission.applicantId === activeUser.id`. | RPC `cancel_submission` memeriksa `applicant_id = auth.uid()` & status `Draft`/`Pending`. |
| 7 | Manipulasi nominal atau approval route | Client UI terpusat di `routingEngine.ts`; pengguna masih bisa mengedit `LocalStorage` di DevTools (risiko demo). | Routing & snapshot dihitung ulang di server dari `amount` yang divalidasi saat submit; `UPDATE` kolom `amount`/`approval_route` diblokir RLS. |
| 8 | Manipulasi audit log | `auditLogs` tersimpan di `LocalStorage` (dapat diubah via DevTools pada Demo Mode). | Tabel `audit_logs` bersifat *append-only* via trigger/RPC server; `UPDATE`/`DELETE` diblokir RLS. |
| 9 | Session handling tidak aman | Belum ada sesi autentikasi nyata; Role Switcher hanya state demonstrasi. | Gunakan Supabase Auth JWT + refresh token rotation + `signOut()` membersihkan memori lokal. |
| 10 | Kebocoran informasi sensitif | Tidak ada kredensial atau `service_role` key di kode; hanya dataset demo sintetis. | Pastikan hanya `VITE_SUPABASE_ANON_KEY` (public) yang berada di client; data sensitif dilindungi RLS. |

> **Pernyataan Jujur**: Selama aplikasi masih berjalan pada Demo Mode (`LocalStorage`), keamanan tingkat produksi **belum aktif** dan **tidak diklaim aman untuk produksi** sampai autentikasi Supabase, RPC server-side, dan kebijakan RLS PostgreSQL di atas diaktifkan dan diuji.
