# RON-SHO System Control Center — Verification & QA Evidence (`v0.1-candidate`)

- **Artifact Role**: Candidate Verification Ledger (Frontend Redesign + Implementation)
- **Version**: `0.1-candidate`
- **Human Acceptance**: `PENDING (Ron — T4 Human Sovereign)`
- **Verification Environment**: Google AI Studio Build Sandbox (Linux x64, Node.js, Vite 8, React 19, TypeScript, Headless Chromium via `playwright-cli`)
- **Audit Reference Anchors**: `PHYSICAL_AUDIT.json`, `WORKFLOW_CONTRACTS.json`, `MASTER_CAPABILITY_FUNCTIONAL_BLUEPRINT.md` (Git HEAD `60225319440cd734d618d390b85dcdd747f61791`, Window `2026-11-28T12:31Z–12:34Z`)

---

## 1. Automated Pure-Logic Unit Tests (`node:test`)

- **Command**: `npx --yes tsx --test src/data/adapter.test.ts`
- **Result**: **PASS (7/7 tests)**
- **Covered Invariants**:
  1. `formatNullableMetric` preserves `null` / `undefined` / `""` as `"UNKNOWN"` (never silently coerces to `0`).
  2. `computeWorkStateMatrix` maintains canonical sum `170` (`93 ACCEPTED + 54 DONE + 2 VERIFIED + 21 HOLD/PENDING`), keeps `50` Verifier Queue strictly separated, and never conflates `DONE`, `VERIFIED`, and `ACCEPTED`.
  3. Core Block facade integrity distinguishes `MATCH_PREFIX` (4), `DRIFT` (4: `B03/B04/B07/B08`), and `NO_EXPLICIT_PREFIX_FOUND` (2: `B09/B10` — never labeled mismatch).
  4. `normalizeExternalSnapshot` safely ingests partial external JSON snapshots without fabricating missing counters or overwriting provenance.
  5. `searchSnapshot` resolves cross-domain queries across Works, Decisions, Blocks, Gaps, AI Sessions, Assets, and 24 Operational Workflows.
  6. `resolveInspectorDetail` constructs `Expected vs Actual`, `Owner`, `Authority`, `Blocker`, `Evidence`, and cross-module navigation links.
  7. `buildReportCsv`, `buildReportJson`, and `buildReportHtml` generate valid downloadable exports carrying provenance and candidate disclaimers.

---

## 2. Static Type Check, Lint & Production Build

- **TypeScript / ESLint (`lint_applet`)**: Executed after final code edits — **PASS (0 errors)**.
- **Production Bundle (`compile_applet` / `vite build`)**: Executed after final code edits — **PASS (0 errors)**.

---

## 3. Real Browser QA (Headless Chromium via `playwright-cli`)

### Round 1 — Initial Layout & Interactive Audit (`1440x900`)
- Verified initial render of `M01 Executive Command Overview` in Dark Mode (Obsidian `#080A09`) with zero console errors and zero horizontal overflow (`scrollWidth: 1440, innerWidth: 1440`).
- **Defects Identified & Fixed in Round 1**:
  1. **Duplicate Inspector DOM Mount**: `InspectorPanel.tsx` rendered both docked (`2xl:block`) and overlay (`2xl:hidden`) containers simultaneously, causing duplicate accessible nodes. Fixed via `window.matchMedia('(min-width: 1536px)')` so strictly one container renders per viewport class.
  2. **Mother Flow Ribbon Clipping**: Stage `07 Execution` clipped on the right edge of the hero panel at `1440x900`. Fixed by switching the 12-stage ribbon to clean `flex-wrap` rows in `M01ExecutiveOverview.tsx`.
  3. **Sidebar Vertical Density**: Modules `10` & `11` sat slightly below the `900px` viewport fold. Fixed by converting pinned favorites into a compact horizontal `GHIM NHANH` strip and tightening nav item padding in `SidebarNav.tsx`.
  4. **One Next Action CTA Balance**: Aligned primary and secondary action buttons cleanly in `M01ExecutiveOverview.tsx`.

### Round 2 — Cross-Module, Theme, Responsive & Defect Verification
- **Viewports Verified**:
  - Desktop `1440x900`: `scrollWidth === 1440` across all 11 modules (`M01`–`M11`).
  - Wide Desktop `1920x1080`: `scrollWidth === 1920`; docked Inspector renders strictly `1` `CONTEXTUAL INSPECTOR` node.
  - Mobile `390x844`: `scrollWidth === 390` (zero horizontal overflow).
- **Functional Journeys Verified**:
  - **Sovereign Thread (`M01` → `M02` → Inspector → Cross-link → History Back)**: Opening `DEC-001` rendered strictly `1` `CONTEXTUAL INSPECTOR` overlay drawer with `EXPECTED VS ACTUAL`, `AUTHORITY`, and evidence paths; clicking Inspector cross-link jumped modules while preserving history Back navigation.
  - **Keyboard & Command Palette**: `Ctrl+K` opened global search modal; searching `B03` jumped cleanly to the matching entity; `Escape` closed Command Palette and overlay Inspector Drawer (defect found and fixed during Round 2: added `inspectorOpen` dismissal to global `Escape` listener in `ControlCenterContext.tsx`).
  - **Theme Fidelity**: Toggled Dark Mode (Obsidian `#080A09`) ↔ Light Mode (Ivory Paper `#F3EEDF`) and verified contrast, typography, and zero `dark` class leakage.
  - **All 11 Modules Sweep**: Mounted `M01` through `M11` sequentially; verified `M03` view switching (`Register` → `Kanban` → `Dependency`) and verified `M11 Reports Studio` honestly labels unimplemented binary/voice exports as `NOT_IMPLEMENTED`.
  - **Mobile Header Polish**: Detected slight right-edge crowding of the theme icon on `390x844` in `r2-mobile.png`; fixed by hiding the redundant subtitle in `BrandLogo.tsx` and moving the Refresh button to `sm:`+ in `CommandBar.tsx`.
- **Browser Console Errors**: `0` errors, `0` warnings.

---

## 4. Explicit Limitations & Non-Verified Boundaries (Fail-Closed Honesty)

The following items were **NOT** executed or verified inside the Google AI Studio sandbox and MUST NOT be claimed as verified:

1. **Localhost Runtime Connectivity**: `http://127.0.0.1:8001` (Work Command Center), `5174` (Master Artifact Hub), `8814` (Control Center Sandbox), `8798` (Visual Lego Studio), and `8788` (Skill Gateway) are unreachable from the cloud sandbox. `CONNECTED` mode (`GET /report.json` + `STALE` fallback) is implemented in `src/data/adapter.ts` & `src/state/ControlCenterContext.tsx`, and must be tested locally by Ron against a running `:8814` service.
2. **Frozen Design Baseline Drive Access**: Private Google Drive folders (`RS-DESIGN-0.4.1`, Design Office) could not be read from this environment. Visual design follows the prompt specification verbatim and is flagged `Baseline: RS-DESIGN-0.4.1 (Unverified in Sandbox)`.
3. **Zero Backend Mutation / Zero Authority Bypass**: No `POST`/`PUT`/`DELETE` requests are issued anywhere in the UI. All governance actions (`ACCEPT`, `KILL_SWITCH`, `LOCK_RELEASE`, `Q0_UNLOCK`) remain read-only with explicit fail-closed authority gates.
4. **No Live E2E Coverage Score**: `Global E2E Coverage` remains `NOT_SCORABLE` until Q0 is closed and isolated OW slices execute with real Work IDs and Actor Receipts.
5. **Human Acceptance**: This build is strictly `v0.1-candidate`. It does **not** overwrite `RS-DESIGN-0.4.1` and awaits formal review and acceptance by Ron (`T4 Human Sovereign`).
