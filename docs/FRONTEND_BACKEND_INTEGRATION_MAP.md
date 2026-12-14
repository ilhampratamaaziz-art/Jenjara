# JENJARA — Frontend ↔ Backend Integration Map (Tahap A)

**Tanggal Audit:** 14 Desember 2026  
**Status Aplikasi Saat Ini:** **100% Demo Mode (`PRODUCTION_AUTH_IMPLEMENTED = false`)**  
**Catatan Kepatuhan:** Dokumen ini hanya memetakan state saat ini ke kontrak backend target berdasarkan kode aktual (`src/`) dan spesifikasi arsitektur (`docs/`). Nama RPC/parameter final **wajib diverifikasi ulang** terhadap schema dump live project `zndjbimzymrmxgcfaebk` sebelum implementasi Tahap C–D.

---

## 1. Ringkasan Audit State Lokal & Demo Mode (`src/core`, `src/store`)

| Mekanisme Lokal | Lokasi File | Peran Saat Ini (Demo Mode) | Status untuk Production Mode |
|---|---|---|---|
| `localStoragePersistence` (`jenjara_workspace_state_v3`, v3) | `src/core/persistence.ts` | Menyimpan `submissions`, `auditLogs`, `notifications`, `activePersonaId` | **Dilarang sebagai sumber kebenaran produksi**; pertahankan hanya untuk Demo Mode |
| `SIDEBAR_COLLAPSED_KEY` (`jenjara_sidebar_collapsed_v1`) | `src/store/useWorkspaceStore.ts` | Preferensi UI collapse sidebar | **Aman dipertahankan** (murni preferensi UI non-keamanan) |
| `DEMO_PERSONAS`, `UNITS`, `SUBMISSION_TYPES`, `ROLE_DEFINITIONS` | `src/core/seedData.ts` | Seed data 5 persona (termasuk `jury`), 6 unit, 12 pengajuan | **Dilarang di produksi**; `jury` dilarang di produksi |
| `DEFAULT_APPROVAL_RULES` (`<1jt`, `1–<5jt`, `≥5jt`, maks `1M`) | `src/core/routingEngine.ts` | Routing engine client-side (`isDemoAssumption: true`) | **Asumsi demo**; server wajib memakai `approval_rules` resmi (`is_demo_assumption = false`) |
| `PRODUCTION_AUTH_IMPLEMENTED` | `src/core/authConfig.ts` | Bernilai `false` (memaksa `isDemoMode() === true` & `canUseDemoRoleSwitcher() === true`) | Tetap `false` sampai seluruh checklist produksi lulus & E2E multi-user terverifikasi |
| `supabaseClient` / `getSupabaseClient` | `src/core/supabase.ts` | Singleton client & connectivity check HTTP `/auth/v1/settings` | **Siap dipakai**; belum dipakai untuk auth session atau query tabel/RPC |
| `createSupabaseAuthPlaceholder` | `src/core/accessControl.ts` | Placeholder `AuthAdapter` yang menolak login | Diganti adapter auth nyata di `src/core/auth/` pada Tahap C |
| `useWorkspaceStore` | `src/store/useWorkspaceStore.ts` | Store Zustand sinkron yang mutasi langsung state & `LocalStorage` | Perlu dipisahkan antara demo adapter vs async service/store hooks produksi |

---

## 2. Inventarisasi Konsumsi Store & Core per Komponen/Halaman

- **Shell Components (`src/components/shell/`)**:
  - `Topbar.tsx`: Membaca `getActiveUser`, `notifications`; memanggil `setActivePersona` (Demo Role Switcher), `markAllNotificationsRead`, `markNotificationRead`, `setMobileMenuOpen`, `setSearchModalOpen`, `setSettingsModalOpen`. Mengimpor `DEMO_PERSONAS`.
  - `Sidebar.tsx`: Membaca `submissions`, `getActiveUser`, `sidebarCollapsed`, `mobileMenuOpen`; memanggil `canApproverActOnSubmission` (menghitung badge Inbox), `toggleSidebarCollapsed`, `setMobileMenuOpen`.
  - `GlobalSearchModal.tsx`: Membaca `submissions`, `searchModalOpen`; melakukan filter lokal berdasarkan nomor, judul, pemohon, unit, jenis, status.
  - `SettingsModal.tsx`: Membaca `submissions.length`, `auditLogs.length`, `STORAGE_KEY`, `SCHEMA_VERSION`; memanggil `resetDemoData`, `toggleSidebarCollapsed`.
- **Pages (`src/pages/`)**:
  - `DashboardPage.tsx`: Membaca `submissions`, `auditLogs`, `rules`, `getActiveUser`; memanggil `computeDashboardStats`, `generateApprovalRoute`, `getCurrentApproverStep`.
  - `MySubmissionsPage.tsx`: Membaca `submissions`, `getActiveUser`; mengimpor `SUBMISSION_TYPES`; filter/sort/scope (`mine` / `all`) di client.
  - `CreateSubmissionPage.tsx`: Membaca `rules`, `getActiveUser`; memanggil `createSubmission`, `setActivePersona` (demo shortcut), `validateSubmissionInput`, `generateApprovalRoute`; mengimpor `UNITS`, `SUBMISSION_TYPES`; menyimpan metadata lampiran lokal (maks 5 file di UI demo vs 10 file/10 MB/50 MB di spec DB).
  - `SubmissionDetailPage.tsx`: Membaca `submissions`, `auditLogs`, `getActiveUser`; memanggil `submitDraft`, `cancelSubmission`, `setActivePersona` (demo shortcut), `canCancelSubmissionByUser`, `canApproverActOnSubmission`; mengimpor `DEMO_PERSONAS`.
  - `ApprovalInboxPage.tsx`: Membaca `submissions`, `getActiveUser`; memanggil `approveSubmission`, `rejectSubmission`, `setActivePersona` (demo switcher); mengimpor `DEMO_PERSONAS`, `SUBMISSION_TYPES`.
  - `ApprovalDetailPage.tsx`: Membaca `submissions`, `auditLogs`, `getActiveUser`; memanggil `approveSubmission`, `rejectSubmission`, `setActivePersona` (demo switcher); mengimpor `DEMO_PERSONAS`.
  - `ApprovalHistoryPage.tsx`: Membaca `auditLogs`; filter/sort lokal berdasarkan status, aksi, aktor, query.
  - `RouteSimulatorPage.tsx`: Membaca `rules`; memanggil `generateApprovalRoute` (simulasi terisolasi tanpa mutasi data).
  - `DocumentationPage.tsx`: Membaca `rules`, `resolveAuthRuntimeConfig`, `isDemoMode`, `canUseDemoRoleSwitcher`; mengimpor `ROLE_DEFINITIONS`, `ROLE_PERMISSION_SPECS`.
  - `HelpPage.tsx`: Statis (panduan & legenda 6 status demo; belum mencakup status `On Hold`).

---

## 3. Peta Halaman / Fitur → Service → Tabel / RPC → Role & Scope → UX States

> **Catatan Kontrak:** Nama `public.rpc_*` merujuk pada dokumen spesifikasi `docs/RLS_POLICY_MATRIX.md`. Prompt menyebut 14 fungsi `public.jenjara_%` ada di remote — **exact signature dan nama aktual WAJIB diverifikasi di Tahap B** setelah akses live database tersedia.

| Entry Point UI / Fitur | Rencana Service Domain | Tabel / View / RPC Target | Role & Scope | Loading / Error / Empty State Saat Ini | Status Backend / Gap |
|---|---|---|---|---|---|
| **Sign In / Sign Out / Session** | `src/core/auth/` | Supabase Auth (`signInWithPassword`, `signOut`, `getSession`, `onAuthStateChange`) | Semua user aktif (`anon` ditolak) | **Belum ada halaman `/login`**, belum ada session guard | **BELUM DIDUKUNG UI** |
| **Profil, Unit, Role Aktif** | `src/services/profileService.ts` | `public.profiles` (self/admin/auditor), `public.directory_profiles` (tanpa email), `public.units`, `public.role_assignments` | `auth.uid()` server-side; **dilarang** pilih role dari client | Tidak ada loading/error state; saat ini dari `DEMO_PERSONAS` | **BELUM TERINTEGRASI** |
| **Dashboard KPI & Terbaru** (`/`) | `src/services/submissionService.ts` | `public.submissions`, `public.submission_approvals`, `public.submission_timeline_events` (atau `audit_logs` utk role berwenang), `public.approval_rules` | Sesuai RLS (`applicant` tidak boleh baca `audit_logs`) | Tidak ada skeleton/error/empty state khusus data server | **BELUM TERINTEGRASI** |
| **Daftar Pengajuan** (`/pengajuan-saya`) | `src/services/submissionService.ts` | `public.submissions` + `submission_approvals` + `directory_profiles` (pagination/filter/sort server-side) | Pemilik (`applicant`) atau scope role RLS | Ada `EmptyState` + `Reset Filter`; belum ada loading/retry/error server | **BELUM TERINTEGRASI**; belum ada status `'On Hold'` |
| **Buat Pengajuan & Draf** (`/pengajuan-saya/baru`) | `src/services/submissionService.ts` | RPC create draft/submit (`is_demo_assumption = false`); `public.units`, `public.approval_rules`, `public.approval_rule_steps` | Semua user aktif (wajib aturan resmi non-demo) | Validasi form ada; belum ada error handling server/empty rule resmi | **BELUM TERINTEGRASI**; belum mendukung edit draft |
| **Upload Lampiran** (`/pengajuan-saya/baru`, detail) | `src/services/attachmentService.ts` | Bucket privat `jenjara-attachments` + `public.submission_attachments` + RPC register attachment | Hanya pemilik `Draft` (10 file, 10 MB/file, 50 MB total, 5 MIME) | UI demo hanya metadata lokal (maks 5 file, tanpa validasi MIME/size/upload) | **BLOCKED** sampai bucket & policies terverifikasi live |
| **Detail Pengajuan** (`/pengajuan/:id`) | `src/services/submissionService.ts` | `public.submissions`, `submission_approvals`, `submission_attachments`, `submission_timeline_events`, RPC submit draft / cancel | Pemilik atau `can_view_submission(id)` | Ada `EmptyState` not found; belum ada loading/permission denied/On Hold | **BELUM TERINTEGRASI** |
| **Approval Inbox** (`/approval-inbox`) | `src/services/approvalService.ts` | `public.submissions` + `submission_approvals` (filter `Current` + delegasi sah), RPC decide (approve/reject) | `kepala_unit`, `manajer`, `direktur`, `executive_authority` (bukan self-approval) | Ada `EmptyState` + lock double-click; belum ada loading/error server | **BELUM TERINTEGRASI**; optimistic update dilarang |
| **Detail Approval** (`/approval-inbox/:id`) | `src/services/approvalService.ts` | Sama dengan Inbox + `submission_timeline_events` + RPC decide | Penyetuju giliran aktif / delegate sah | Lock ref ada; belum ada loading/error server/permission denied | **BELUM TERINTEGRASI** |
| **Riwayat Persetujuan** (`/riwayat-persetujuan`) | `src/services/timelineService.ts` | `applicant`: `submission_timeline_events` milik sendiri; auditor/direktur/exec: `audit_logs` | Terpisah ketat antara timeline pengguna vs `audit_logs` internal | Ada `EmptyState` + `Reset Filter`; belum ada loading/error server | **BELUM TERINTEGRASI**; model `AuditLog` perlu dipisah dari timeline |
| **Simulator Jalur** (`/simulator-jalur`) | `src/services/ruleService.ts` | `public.approval_rules` + `public.approval_rule_steps` (read-only) | Semua user aktif | Tidak butuh mutasi; label asumsi demo harus dipertahankan sampai aturan resmi aktif | **BELUM TERINTEGRASI** (baca aturan resmi) |
| **Global Search (`Ctrl+K`)** | `src/services/submissionService.ts` | `public.submissions` (server-side `ilike`/filter ter-paginasi + RLS) | Sesuai RLS | Saat ini filter in-memory array | **BELUM TERINTEGRASI** |
| **Notifikasi** (Topbar popover) | `src/services/notificationService.ts` | `public.notifications` (`SELECT`, `UPDATE` hanya `is_read`, `read_at`) | `recipient_id = auth.uid()` | Saat ini in-memory/LocalStorage | **BELUM TERINTEGRASI** |
| **Delegasi Wewenang** | `src/services/delegationService.ts` | `public.authority_delegations` + RPC create/revoke | `kepala_unit`–`executive_authority` (maks 90 hr, non-transferable) | **Belum ada halaman UI** | **GAP UI & BACKEND** |
| **Eskalasi Administratif (`On Hold`)** | `src/services/escalationService.ts` | `public.administrative_escalations` + RPC resolve | `business_policy_admin`, `compliance_auditor`, `executive_authority`, `applicant` terkait | **Belum ada halaman UI & status `'On Hold'`** | **GAP UI & BACKEND** |
| **Rule Governance (Maker-Checker)** | `src/services/ruleService.ts` | `public.rule_change_requests`, `approval_rules`, `approval_rule_steps` + RPC propose/decide | `business_policy_admin` (`MAKER`/`CHECKER` berbeda orang) | **Belum ada halaman UI** | **GAP UI & BACKEND** |
| **Break-Glass Emergency Access** | `src/services/breakGlassService.ts` | `public.break_glass_sessions` + RPC request/approve/revoke/review | `tech_admin` request, otoritas independen approve, `compliance_auditor` review (maks 4j + SLA 24j) | **Belum ada halaman UI** | **GAP UI & BACKEND** |
| **Audit Export WORM** | *(Server-only worker)* | `public.audit_export_batches` (read-only UI utk auditor/eksekutif) | `compliance_auditor`, `direktur`, `executive_authority` | **Belum ada halaman UI** | **SERVER-ONLY / GAP UI** |

---

## 4. Temuan Gap Utama Sebelum Implementasi Kode (Tahap C)

1. **Tipe & Status Belum Sinkron:** `src/core/types.ts` belum memiliki status `'On Hold'`, role `executive_authority`, `tech_admin`, `business_policy_admin` (`MAKER`/`CHECKER`), dan `compliance_auditor`, serta belum memisahkan `SubmissionTimelineEvent` dari `AuditLog`.
2. **Validasi Lampiran Tidak Sesuai Spec DB:** `CreateSubmissionPage.tsx` membatasi 5 file tanpa cek 10 MB/file, 50 MB total, atau 5 MIME type resmi; juga tidak mengunggah ke private storage.
3. **Asumsi Demo Tersebar di UI:** `CreateSubmissionPage.tsx`, `SubmissionDetailPage.tsx`, `ApprovalInboxPage.tsx`, `ApprovalDetailPage.tsx`, `Topbar.tsx`, dan `SettingsModal.tsx` mengimpor `DEMO_PERSONAS`, `UNITS`, atau `STORAGE_KEY` secara langsung. Di Production Mode jalur ini harus terisolasi di balik `isDemoMode()` / demo adapter.
4. **Halaman Tata Kelola Belum Ada:** Delegasi, Eskalasi `On Hold`, Rule Governance Maker-Checker, dan Break-Glass belum memiliki halaman UI di frontend.
5. **Akses Live Supabase Belum Tersedia di Sesi Ini:** Lihat `docs/SUPABASE_SCHEMA_DRIFT_REPORT.md` untuk detail blocker Tahap B.
