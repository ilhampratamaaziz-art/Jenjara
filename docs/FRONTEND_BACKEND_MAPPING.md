# JENJARA — Frontend ↔ Backend Mapping (Tahap D — Actual Implementation)

| Route | Komponen Demo Mode *(Unchanged)* | Komponen Production Mode | Service / RPC Digunakan | Akses / Scope | Status |
|---|---|---|---|---|---|
| *(Auth Gate)* | *(tidak ada)* | `src/pages/LoginPage.tsx` + `ProductionGuard.tsx` | `auth.service.ts` (`signInWithPassword`, `signOut`, `getSession`, `loadAuthenticatedContext`) | Semua user aktif; blokir missing profile/unit/role | **Terhubung** |
| `/` | `DashboardPage.tsx` | `ProductionDashboardPage.tsx` | `submissions.service.ts` (`listSubmissions`) | RLS (`submissions`) | **Terhubung** |
| `/pengajuan-saya` | `MySubmissionsPage.tsx` | `ProductionMySubmissionsPage.tsx` | `submissions.service.ts` (`listSubmissions` + paginasi) | RLS (`submissions`) | **Terhubung** |
| `/pengajuan-saya/baru` | `CreateSubmissionPage.tsx` | `ProductionCreateSubmissionPage.tsx` | `jenjara_create_draft` (tanpa `p_unit_id`), `jenjara_submit_submission` | Semua user aktif; unit dari server; **tanpa upload file** | **Terhubung** |
| `/pengajuan/:id` | `SubmissionDetailPage.tsx` | `ProductionSubmissionDetailPage.tsx` | `getSubmissionById`, `listApprovalsForSubmission`, `getSubmissionTimeline`, `jenjara_submit_submission`, `jenjara_cancel_draft` | RLS (`can_view_submission`) | **Terhubung** |
| `/approval-inbox` | `ApprovalInboxPage.tsx` | `ProductionApprovalInboxPage.tsx` | `listCurrentApprovalInbox` (`submission_approvals` `status='Current'`) | RLS (`submission_approvals`) | **Terhubung** |
| `/approval-inbox/:id` | `ApprovalDetailPage.tsx` | `ProductionApprovalDetailPage.tsx` | `jenjara_decide_submission` (`APPROVED`/`REJECTED`, reject ≥ 5 char) | Server RPC (`FOR UPDATE` + anti-self-approval) | **Terhubung** |
| `/riwayat-persetujuan` | `ApprovalHistoryPage.tsx` | `ProductionApprovalHistoryPage.tsx` | `listSubmissions` (status selesai: `Approved`/`Rejected`/`Cancelled`) | RLS (`submissions`) | **Terhubung** |
| `/simulator-jalur` | `RouteSimulatorPage.tsx` | `RouteSimulatorPage.tsx` *(shared simulation)* | Simulasi lokal terisolasi (bukan keputusan resmi) | Semua user | **Simulasi saja** |
| `/bantuan`, `/dokumentasi` | `HelpPage.tsx`, `DocumentationPage.tsx` | Sama *(shared)* | Statis | Semua user | **Unchanged** |
| *(Tata Kelola)* | *(tidak ada)* | *(belum dibangun UI)* | `delegations.service.ts`, `escalations.service.ts`, `rule-governance.service.ts`, `break-glass.service.ts` | Role tata kelola sah | **Service siap, UI Tahap E** |
