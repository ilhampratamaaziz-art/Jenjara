# JENJARA V6.7 — Production Hardening Report

- **Repository**: `ilhampratamaaziz-art/Jenjara`
- **Branch**: `design/glassmorphism-day-night`
- **Baseline Commit**: `81e6660`
- **Status**: **HARDENED & VERIFIED** (no commit, push, deploy, or Supabase/DB changes executed)

---

## 1. Hardening Changes Applied

### CF-01 — Node.js Version (`package.json`, `.nvmrc`)
- **Change**: Added `.nvmrc` (`22`) and `"engines": { "node": ">=22" }` in `package.json`.
- **Reason**: Pins Cloudflare Pages to Node.js 22 LTS for Vite 6 + `@tailwindcss/vite` + React 19 while remaining compatible with newer local Node runtimes (`v26.12.1` tested).

### CF-02 — Production Mode Documentation (`src/pages/DocumentationPage.tsx`)
- **Change**: Switched `DocumentationPage.tsx` from legacy `authConfig.ts` (`PRODUCTION_AUTH_IMPLEMENTED = false`) to `resolveAppMode()` from `src/core/appMode.ts`.
- **Reason**: Displays the actual runtime mode (`demo`, `production`, or `production (konfigurasi belum lengkap)`), Role Switcher state, and Supabase configuration status without altering `authConfig.ts` or any existing authentication tests/validations.

### CF-03 — Remove Demo Fallback from Production Login (`src/App.tsx`)
- **Change**:
  - Removed `onTryDemo={handleEnterDemo}` from `<LazyProductionApp />` in `src/App.tsx`.
  - Removed `demoOverride` state and `sessionStorage` (`jenjara_demo_entry_v1`) bypass when `appMode.mode !== 'demo'`.
- **Reason**: Ensures Production (`VITE_AUTH_MODE=production`) never renders a `Coba Demo` button on `LoginPage` and never falls back to `DemoWorkspace`, even if `jenjara_demo_entry_v1` is present in `sessionStorage`. Demo Mode (`appMode.mode === 'demo'`) continues direct entry `Intro -> Masuk -> Dashboard Demo` unchanged.

### CF-04 — Asset Consistency (`public/bg/`, `index.html`)
- **Audit**: Verified all background references in `index.html` point exclusively to the 4 tracked `.webp` files (`/bg/jenjara-office-day.webp`, `/bg/jenjara-office-day-mobile.webp`, `/bg/jenjara-office-night.webp`, `/bg/jenjara-office-night-mobile.webp`).
- **Result**: Untracked local `.jpg` files in `public/bg/` are unused and were NOT added to Git (nor deleted). Clean GitHub/Cloudflare clones bundle only the 4 `.webp` files.

---

## 2. Cloudflare Pages Build Architecture Analysis

A single Cloudflare Pages project **can** technically build both Production and Preview environments using a single build command (`npm run build`) with environment-scoped variables (`VITE_AUTH_MODE=production` + Supabase vars on Production; `VITE_AUTH_MODE=demo` on Preview).

**However, two separate Cloudflare Pages projects are recommended** for deterministic isolation:
1. **Risk with 1 Project**: Cloudflare Pages uses a single **Build command** across Production and Preview. If a Preview branch accidentally lacks `VITE_AUTH_MODE=demo` or inherits Production variables, or if `npm run build:demo` is set as the build command (`vite build --mode demo`), it could either fail-closed on Preview or override `VITE_AUTH_MODE` across environments.
2. **Recommended 2-Project Setup**:
   - **Project A — `jenjara-demo` (Demo Showcase / AXIS 2026)**:
     - Build command: `npm run build:demo`
     - Output directory: `dist`
     - Env: `NODE_VERSION=22`, `VITE_AUTH_MODE=demo`
   - **Project B — `jenjara-app` (Production)**:
     - Build command: `npm run build`
     - Output directory: `dist`
     - Env: `NODE_VERSION=22`, `VITE_AUTH_MODE=production`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`

---

## 3. Verification & Test Results

| Check | Command / Target | Result |
|---|---|---|
| **TypeScript** | `npm run typecheck` | **PASS** (exit 0) |
| **ESLint** | `npm run lint` | **PASS** (exit 0) |
| **Full Vitest Suite** | `npx vitest run --pool=forks --poolOptions.forks.maxForks=1` | **PASS** — **15/15** test files, **79/79** tests (`53.19s`) |
| **Demo Build** | `npm run build:demo` | **PASS** (`✓ built in 7.53s`, `index.js: 236.72 kB`) |
| **Production Build** | `npm run build` | **PASS** (`✓ built in 7.75s`, `index.js: 236.73 kB`) |
| **Bundle Secret Scan** | `Select-String` on `dist/assets/*.js` (`service_role`, `SUPABASE_SERVICE`, `eyJhbGci`) | **PASS** (0 matches in Demo & Production bundles) |
| **Browser E2E — Production (`http://localhost:4175`)** | Intro -> `Masuk` -> `LoginPage` (`NO Coba Demo`), `jenjara_demo_entry_v1=1` reload test | **PASS** (stays on `LoginPage`, 0 console errors/warnings) |
| **Browser E2E — Demo (`http://localhost:4175`)** | Intro -> `Masuk` -> Dashboard Demo -> `/dokumentasi` (`Mode aktif saat ini: DEMO`) | **PASS** (0 console errors/warnings) |
| **Git Diff Check** | `git diff --check` | **PASS** (exit 0) |

---

## 4. Remaining Risks

1. Live Production Supabase RLS policies, RPCs, Storage bucket ACLs (`jenjara-attachments`), and Auth `Site URL` / `Redirect URLs` for the final Cloudflare domain still require verification once the Cloudflare project and domain are provisioned.
2. Local `.env.local` sets `VITE_AUTH_MODE=production`; Demo local previews must continue using `npm run build:demo` or `npm run dev:demo`.
