# JENJARA — V6.0 Product Audit

- **Repository**: `ilhampratamaaziz-art/Jenjara`
- **Branch**: `design/glassmorphism-day-night`
- **Baseline commit**: `09cf6fd`
- **Audit Date**: `2026-12-16`
- **Scope**: Architecture, routing, mode separation, auth/RBAC, approval workflow, validation, persistence, timeline/history, dashboard stats, search/filter/pagination, responsiveness, accessibility, performance, console errors, and deployment compatibility (Vercel Preview + Cloudflare Pages).

---

## Summary of Findings

| Severity | Count | Status |
|---|---:|---|
| Critical | 0 | — |
| High | 0 | — |
| Medium | 2 | 1 fixed (`public/_redirects`), 1 documented (deployment env) |
| Low | 4 | Documented (non-blocking) |

No Critical or High-severity defects were found in the current `09cf6fd` codebase.

---

## Detailed Findings

### [MEDIUM-1] Missing Cloudflare Pages SPA fallback (`public/_redirects`)
- **Area**: Deployment Configuration (Cloudflare Pages)
- **File Reference**: `public/_redirects` (missing); `vercel.json` only configures Vercel rewrites.
- **Reproduction**: Deploy `dist/` to Cloudflare Pages and refresh directly on `/pengajuan-saya`, `/approval-inbox`, or `/riwayat-persetujuan`.
- **Impact**: Cloudflare Pages returns HTTP 404 on deep links without `_redirects`.
- **Recommended Fix**: Add `public/_redirects` containing `/* /index.html 200`. Does not affect Vercel.
- **V6.0 Status**: **Fixed** (created `public/_redirects` and verified copied into `dist/_redirects` on build).

### [MEDIUM-2] `.env.demo` is git-ignored; deployment env must be set explicitly
- **Area**: Demo / Production Mode Separation & CI/CD
- **File Reference**: `.gitignore` (`.env.*`), `src/core/appMode.ts`, `package.json` (`build:demo`).
- **Reproduction**: Build on a clean CI environment (Vercel Preview or Cloudflare Pages) where `.env.demo` is absent.
- **Impact**: `resolveAppMode()` safely defaults to `'demo'` if `VITE_AUTH_MODE` is unset, so Demo builds still work. However, if a preview platform sets `VITE_AUTH_MODE=production` without valid Supabase keys, it will fail closed to `production_misconfigured` instead of opening Demo.
- **Recommended Fix**: Explicitly set `VITE_AUTH_MODE=demo` in Cloudflare Pages / Vercel Demo Preview environment settings. Keep `VITE_AUTH_MODE=production` strictly for Production environments with valid Supabase URL + publishable/anon key.
- **V6.0 Status**: **Documented** (no `.env.local` or `.env.demo` modified per strict rules).

### [LOW-1] Unused original JPEG backgrounds remain untracked in `public/bg/`
- **Area**: Asset Bundle Size / Deployment
- **File Reference**: `public/bg/jenjara-office-day.jpg` (`756 KB`), `public/bg/jenjara-office-night.jpg` (`708 KB`).
- **Reproduction**: Run `npm run build:demo` and inspect `dist/bg/`.
- **Impact**: Vite copies `1.46 MB` of unused `.jpg` originals into `dist/bg/`, even though `index.html` and `backdropAssets.ts` exclusively reference `.webp` and `-mobile.webp`. Does not affect runtime load (never requested by browser), only deploy upload size.
- **Recommended Fix**: Archive or move the untracked `.jpg` source files out of `public/bg/` in a future cleanup commit.
- **V6.0 Status**: **Open (non-blocking, untouched per strict git rule)**.

### [LOW-2] Real `backdrop-filter` blur incurs software rasterization cost on headless Mobile Lighthouse
- **Area**: Performance (Headless/Low-End Devices)
- **File Reference**: `src/index.css` (`.glass-sidebar`, `.glass-topbar`, `.glass-card`, `.glass-card-elevated`, `.glass-floating`).
- **Reproduction**: Run Lighthouse Mobile (`4×` CPU throttling, headless SwiftShader) against the production build.
- **Impact**: Real frosted-glass blur adds `~200 ms` on Desktop and `~1,800–2,200 ms` software rasterization inside `GPU Process` (`CrGpuMain`/`VizCompositorThread`) on headless Mobile, causing variable TBT scores (`20 ms` to `3,210 ms` depending on host CPU). `CrRendererMain` JS/React work itself is only `~262 ms` total, and FCP/LCP/CLS remain optimal on hardware GPUs.
- **Recommended Fix**: Keep the selective V5.2 blur hierarchy (`6–14px`) and zero-nested-blur rule. Do not disable `backdrop-filter`.
- **V6.0 Status**: **Accepted trade-off (visual identity preserved)**.

### [LOW-3] Trailing arrow wrap on Tablet (`768px`) in `ApprovalFlowStepper`
- **Area**: Responsive Polish
- **File Reference**: `src/components/ui/ApprovalFlowStepper.tsx`.
- **Reproduction**: View Dashboard simulator preview at `768×1024` with expanded sidebar.
- **Impact**: Step 4 (`Direktur`) wraps cleanly to row 2 with no clipping, leaving a minor trailing `→` arrow beside step 3 (`Manajer`).
- **Recommended Fix**: Hide the connector arrow at the wrap boundary if desired in a future UI polish pass.
- **V6.0 Status**: **Open (cosmetic, non-blocking)**.

### [LOW-4] Search & auth-route bundle metadata (SEO `91`)
- **Area**: SEO / Metadata
- **File Reference**: `index.html`.
- **Reproduction**: Run Lighthouse SEO audit.
- **Impact**: Score is `91` (already strong for a SPA demo app; missing optional `robots.txt` / social OpenGraph meta tags).
- **Recommended Fix**: Optionally add `public/robots.txt` and `og:*` tags before public competition launch.
- **V6.0 Status**: **Open (non-blocking)**.

---

## Verified Passing Areas
- **Architecture & Routing**: Clean separation between `App.tsx`, lazy `DemoWorkspace.tsx`, lazy `ProductionApp.tsx`, and 12 lazy secondary Demo pages.
- **Mode Separation & Security**: `resolveAppMode()` fails closed on invalid Production config (`production_misconfigured`); zero `service_role`, `sb_secret_`, or `VERCEL_*` runtime dependencies in `src/`.
- **Approval Workflow & Double-Approval Prevention**: `processStepApproval` / `processStepRejection` call `assertCanProcessDecision`; `ApprovalDetailPage` enforces `decisionLockRef` + `isProcessing` + `disabled`.
- **Persistence & Consistency**: `localStoragePersistence` (`jenjara_workspace_state_v3`, schema v3) validates schema, deduplicates IDs, and sanitizes state gracefully on quota/parse errors.
- **Dashboard & Animated Counters**: `AnimatedCounter` uses `useLayoutEffect` + `rAF` + cubic ease-out, `tabular-nums`, `aria-hidden` + `sr-only`, `prefers-reduced-motion`, zero parent re-renders.
- **History Pagination**: `ApprovalHistoryPage` paginates `10` items/page (`DOM` reduced `-50.8%` from `1,035` to `509`), resets to page 1 on filter change, clamps `safePage`, and preserves all 32 demo records.
- **Accessibility & Keyboard Focus**: `:focus-visible` ring, skip link (`Lewati ke konten utama`), ARIA labels/roles (`switch`, `dialog`, `list`, `aria-current="page"`), Escape/outside-click modal dismissal, `prefers-reduced-motion`.
