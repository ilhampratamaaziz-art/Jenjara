# PROMPT ANTIGRAVITY — JENJARA PRODUCTION INTEGRATION

Anda bertindak sebagai senior full-stack engineer dan application security engineer. Kerjakan langsung pada repository JENJARA yang sedang terbuka. Tujuan: mengintegrasikan frontend React/Vite yang sudah ada dengan Supabase secara bertahap, aman, dapat diuji, dan tanpa merusak desain.

## 0. Aturan kerja yang tidak boleh dilanggar

1. Baca seluruh `README.md`, seluruh file `docs/*.md`, `TESTING_REPORT.md`, lalu audit semua `src/core`, `src/store`, halaman, komponen shell, dan test sebelum mengubah kode.
2. Pertahankan UI yang sudah ada. Jangan redesign, jangan mengganti palet, typography, layout, sidebar/topbar, responsive behavior, atau motion system.
3. File yang menjadi area sensitif visual/regresi: `src/App.tsx`, `src/index.css`, `src/components/shell/**`, `src/motion/**`, serta seluruh halaman. Ubah hanya jika integrasi memang memerlukan perubahan minimal. Jangan refactor kosmetik.
4. Jangan menganggap Demo Mode sebagai keamanan produksi. Role switcher, Zustand, LocalStorage, seed data, dan routing engine client-side hanya boleh dipakai untuk demo.
5. Jangan pernah memasukkan `service_role`, secret key, database password, access token, atau kredensial server ke source, browser bundle, `VITE_*`, dokumentasi, log, atau Git.
6. Jangan mengarang nama tabel/kolom/RPC/parameter. Verifikasi kontrak dari Supabase aktual menggunakan schema dump/TypeScript types/SQL introspection.
7. Jangan menjalankan `supabase db push`, `db reset`, `migration repair`, destructive DDL, atau mengubah production schema tanpa rencana tertulis, backup, dan persetujuan eksplisit.
8. Jangan membuat 15 file migration palsu berdasarkan nama migration. Lihat `docs/SUPABASE_MIGRATION_SYNC_STATUS.md`.
9. Jangan menghapus atau mengubah data remote. Database saat ini masih kosong; jangan seed data demo ke database production.
10. Setiap tahap harus berakhir dengan ringkasan file berubah, alasan, test yang dijalankan, hasil aktual, dan risiko yang belum terselesaikan.

## 1. Konteks proyek dan status awal

- Produk: JENJARA — Intelligent Approval Workspace, aplikasi pengajuan dan persetujuan dokumen berjenjang.
- Stack frontend: React 19, TypeScript, Vite, React Router, Zustand, Framer Motion, Supabase JS.
- Desain: Bright Premium Glassmorphism, powder blue/lavender, layout cerah, sidebar/topbar persisten, global motion system.
- Saat ZIP dibuat, `src/core/authConfig.ts` menyatakan `PRODUCTION_AUTH_IMPLEMENTED = false`. Ini harus tetap false sampai semua alur auth dan otorisasi selesai dan diuji.
- Supabase client terpusat ada di `src/core/supabase.ts`.
- Environment yang didukung source: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` atau `VITE_SUPABASE_ANON_KEY`, dan `VITE_AUTH_MODE`.
- File `.env.local` tidak disertakan. Gunakan `.env.example` sebagai template; jangan menebak nilainya.
- Database Supabase yang dituju memiliki project ref `zndjbimzymrmxgcfaebk` dan URL `https://zndjbimzymrmxgcfaebk.supabase.co`. Pastikan project ref sebelum menjalankan perintah CLI.
- Remote mencatat 15 migration dan 16 tabel publik. Semua 16 tabel memiliki RLS enabled dan FORCE RLS menurut audit terakhir.
- Tabel inti mencakup `units`, `profiles`, `role_assignments`, `authority_delegations`, `rule_change_requests`, `approval_rules`, `approval_rule_steps`, `submissions`, `submission_approvals`, `administrative_escalations`, `submission_attachments`, `submission_timeline_events`, `audit_logs`, `audit_export_batches`, `notifications`, `break_glass_sessions`.
- Database masih kosong: belum ada auth users, profiles, units, role assignments, atau approval rules resmi.
- Ada 14 public `jenjara_%` RPC SECURITY DEFINER, fixed `search_path`, `anon` tidak memiliki EXECUTE, `authenticated` memiliki EXECUTE. Supabase Advisor sebelumnya memberi 14 warning karena fungsi SECURITY DEFINER dapat dieksekusi role authenticated. Warning ini harus ditinjau satu per satu; jangan menonaktifkan atau mengklaim bersih tanpa bukti.
- RPC workflow yang tercatat dalam desain/riwayat termasuk create draft, submit, decide, cancel, delegation create/revoke, break-glass request/decision/end/review/lifecycle, escalation resolution, dan maker-checker rule-change create/decision. Nama/parameter final wajib diverifikasi di schema aktual.

## 2. Tahap A — Audit tanpa mengubah perilaku

1. Jalankan `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
2. Catat baseline hasil aktual. Jangan menganggap laporan lama otomatis masih berlaku.
3. Petakan semua penggunaan LocalStorage, seed data, demo role switcher, Zustand actions, persistence adapter, routing engine, dan halaman yang membaca state tersebut.
4. Petakan seluruh entry point UI ke operasi backend: sign in/out, profile, dashboard, list/detail submission, create draft, submit, inbox, approve/reject, timeline, notifications, delegation, escalation, rule governance, break-glass, attachment.
5. Tulis `docs/FRONTEND_BACKEND_INTEGRATION_MAP.md` berisi peta halaman → service → RPC/table → role/scope → loading/error/empty state. Tandai yang belum didukung.
6. Jangan mengubah kode sebelum peta dan gap analysis selesai.

## 3. Tahap B — Verifikasi schema dan migration secara aman

1. Periksa `supabase --version`, status link, dan project ref yang aktif. Jangan menampilkan isi file `.temp` atau credential.
2. Gunakan `supabase db dump --linked --schema public` sebagai schema snapshot referensi, misalnya `docs/remote_public_schema_snapshot.sql`. Simpan output sebagai snapshot/audit artifact, bukan sebagai klaim bahwa itu adalah 15 migration asli.
3. Verifikasi juga fungsi/RPC, schema private, grants, RLS policies, views, triggers, storage bucket/policies, indexes, constraints, enum/type. Bila dump default tidak menyertakan objek tertentu, gunakan introspection SQL read-only yang sesuai.
4. Bandingkan hasil aktual dengan `docs/DATABASE_ARCHITECTURE.md`, `docs/ENTITY_RELATIONSHIP.md`, `docs/RLS_POLICY_MATRIX.md`, `docs/DATA_MIGRATION_PLAN.md`, dan `docs/FINAL_ARCHITECTURE_AUDIT_REPORT.md`. Buat daftar drift.
5. 15 SQL migration bodies tidak tersedia di ZIP. Jangan merekonstruksi SQL incremental dari nama. Cari sumber authoritative bila tersedia. Jika tidak tersedia, usulkan strategi baseline untuk fresh environment terpisah dari histori remote, dokumentasikan trade-off dan prosedur recovery. Jangan menjalankan `migration repair` atau `db push`.
6. Periksa Supabase Advisor warnings satu per satu dan dokumentasikan fungsi, risiko, mitigasi, dan test yang dibutuhkan. Jangan menghilangkan warning hanya dengan grant/revoke tanpa memahami workflow.
7. Generate Supabase TypeScript types dari schema aktual. Simpan ke lokasi yang konsisten, misalnya `src/types/database.types.ts`, setelah memeriksa output dan menghindari overwrite file custom.

## 4. Tahap C — Desain lapisan integrasi frontend

Implementasikan arsitektur modular dan typed, bukan query Supabase langsung tersebar di komponen UI:

- `src/core/auth/` untuk session/auth state dan guard.
- `src/services/` untuk akses data/RPC per domain.
- `src/types/database.types.ts` untuk generated database types.
- `src/hooks/` bila hook data/auth diperlukan.
- Komponen UI tetap presentational dan menggunakan service/store hooks.

Ketentuan:
1. Supabase client tetap satu instance dari `src/core/supabase.ts`.
2. Gunakan publishable/anon key di browser saja. RLS adalah batas otorisasi; jangan percaya role dari client.
3. Session berasal dari Supabase Auth, bukan LocalStorage role switcher atau query param.
4. Buat auth state yang menangani initial session, `onAuthStateChange`, loading, sign-in, sign-out, expired session, dan error.
5. Profile dan role aktif harus diambil dari data server yang diizinkan RLS. Jangan izinkan user memilih role produksi sendiri.
6. Route guards hanya untuk UX. Database RLS dan RPC wajib tetap menjadi enforcement utama.
7. Gunakan RPC untuk operasi workflow yang memang dirancang sebagai transactional SECURITY DEFINER. Jangan mengganti RPC dengan serangkaian client-side table writes.
8. Hindari optimistic update untuk keputusan approval/audit yang belum dikonfirmasi server.
9. Tangani error Postgres/Supabase secara aman; jangan menampilkan stack trace, SQL, atau detail internal kepada end user.
10. Pagination, sorting, filtering, dan dashboard aggregates harus mempertimbangkan RLS dan skala data.
11. Jangan membuat attachment upload sebelum bucket/policies/path/metadata diverifikasi. Bucket `jenjara-attachments` diketahui private; validasi policy dan batas akses aktual.
12. Jangan gunakan seed demo di production. Pisahkan demo adapter dari production adapter dengan batas yang eksplisit.

## 5. Tahap D — Kontrak domain yang harus diverifikasi

Verifikasi input/output aktual dan implementasikan adapter typed untuk domain berikut:

- Auth/profile: session, `profiles`, unit, role assignments, capabilities.
- Submission: create draft, edit draft jika didukung, submit, cancel, list/detail.
- Approval: inbox, current approval, approve/reject, sequential next step.
- Timeline/audit: read-only, jangan pernah expose mutation audit ke browser selain RPC yang disetujui.
- Notifications: list, mark read.
- Delegation: create/revoke dan tampilan status.
- Escalation: list/resolve dengan Maker-Checker authorization.
- Rule governance: create request/decision; maker tidak boleh menyetujui request sendiri.
- Break-glass: request/decision/end/review, scope READ saja dan masa aktif maksimal sesuai constraint database.

Untuk setiap RPC, catat exact signature, parameter names/types, return shape, expected errors, authorization preconditions, dan test case. Jangan menebak parameter.

## 6. Tahap E — Demo Mode dan Production Mode

1. Demo Mode harus tetap berjalan seperti baseline dan tidak membutuhkan Supabase credentials.
2. Production Mode tidak boleh menampilkan role switcher atau memakai seed/localStorage sebagai sumber data.
3. Jangan set `PRODUCTION_AUTH_IMPLEMENTED = true` sebelum checklist seluruhnya selesai:
   - auth session lifecycle selesai;
   - role/profile/unit dari server;
   - seluruh halaman utama terhubung ke backend;
   - RPC contract terverifikasi;
   - RLS negatif dan lintas-unit tests lulus;
   - no privilege escalation via client manipulation;
   - sign-out/session expiry bekerja;
   - build dan automated tests lulus;
   - manual E2E multi-user selesai.
4. Bila integrasi belum selesai, pertahankan Demo Mode dan jelaskan bagian yang belum aktif. Jangan memberi kesan Production Mode sudah aman.

## 7. Tahap F — Pengujian keamanan wajib

Buat test matrix dan jalankan minimal dengan akun terpisah:

- Applicant A tidak dapat membaca/mengubah draft Applicant B.
- User unit A tidak dapat mengakses data unit B tanpa hak yang sah.
- Applicant tidak dapat approve submission sendiri.
- Approver tidak dapat melompati urutan approval.
- Approver tidak dapat approve dua kali atau approval yang bukan assignment/delegation sah.
- Delegation kedaluwarsa/dicabut tidak memberi akses.
- Delegate tidak dapat mewarisi hak di luar role/scope yang valid.
- Maker tidak dapat menyetujui rule change sendiri; Checker harus punya capability yang sah.
- User tanpa role/capability tidak dapat resolve escalation.
- Break-glass hanya aktif setelah persetujuan independen, hanya scope READ, target tepat, dan expired/review lifecycle berlaku.
- Anonymous/anon tidak dapat memanggil RPC privat.
- Manipulasi role di browser, Zustand, LocalStorage, URL, atau request body tidak menaikkan privilege.
- Audit/timeline tidak dapat diubah atau dihapus oleh client.
- Storage private tidak bisa diakses lintas user/unit tanpa izin.

Jangan mengarang hasil test. Jika belum ada akun/seed resmi, tulis test harness dan tandai test live sebagai BLOCKED; jangan membuat akun atau data production tanpa persetujuan.

## 8. Tahap G — UX integrasi tanpa redesign

- Pertahankan semua halaman dan komponen visual.
- Tambahkan loading, skeleton, empty, retry, permission denied, session expired, dan server error states menggunakan komponen/style yang sudah ada.
- Jangan ubah wording bisnis atau asumsi routing demo menjadi kebijakan resmi.
- Aturan nominal demo `< Rp1 juta`, `Rp1–<5 juta`, `>= Rp5 juta` tetap ditandai asumsi demo sampai approval rule resmi tersedia di database.
- Pastikan motion tetap menghormati `prefers-reduced-motion`.
- Pastikan responsive desktop/tablet/mobile tidak regresi.

## 9. Tahap H — Git dan keamanan repository

1. Pastikan `.env.local`, `.env`, `.env.*`, `supabase/.temp`, `node_modules`, `dist`, `coverage`, dan log tidak terlacak Git.
2. Periksa `git status`, `git ls-files`, dan scan secret sebelum commit. Jangan pernah menampilkan nilai secret dalam output.
3. Jangan menghapus `.git` yang sudah ada secara otomatis. Periksa remote dan history dahulu. Jangan force push.
4. Jangan push ke remote sebelum user menentukan repository URL dan menyetujui push.
5. Jangan mengubah dependency version secara massal. Jika `npm audit` dijalankan, dokumentasikan advisories dan usulkan upgrade terukur; jangan melakukan breaking upgrade tanpa test.

## 10. Deliverables akhir

Buat/pertahankan dokumen berikut:
- `docs/FRONTEND_BACKEND_INTEGRATION_MAP.md`
- `docs/SUPABASE_SCHEMA_DRIFT_REPORT.md`
- `docs/SUPABASE_MIGRATION_SYNC_STATUS.md` (update status hanya berdasarkan bukti)
- `docs/AUTH_AND_RLS_TEST_MATRIX.md`
- `docs/INTEGRATION_STATUS.md`

Di akhir pekerjaan, berikan laporan:
1. Fitur yang benar-benar sudah terintegrasi.
2. Fitur yang masih Demo Mode.
3. File yang diubah.
4. Test command dan hasil aktual.
5. Temuan security/advisor yang belum selesai.
6. Status migration reproducibility.
7. Apakah Production Mode masih false atau sudah layak diaktifkan, beserta bukti.
8. Langkah manual yang masih membutuhkan pemilik proyek.

**Mulai dari Tahap A dan B. Jangan langsung mengubah seluruh aplikasi sekaligus. Jangan mengubah desain. Jangan menyatakan pekerjaan selesai jika live multi-user security test belum dilakukan.**
