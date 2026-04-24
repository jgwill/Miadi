# Wave 4 Medicine Wheel Integration Prep Plan

> **For Hermes:** Use subagent-driven-development skill to implement this plan task-by-task.

**Goal:** Turn milestone 3 / issue 248 from package-version alignment into real package-backed integration across Miadi surfaces.

**Architecture:** Keep Miadi as the app shell, but replace local fallback ontology/store/UI logic with thin adapters around published `medicine-wheel-*` packages. Wave 4 should focus on replacing shadow implementations, introducing shared visual tokens/components, and adding one end-to-end demo route plus verification gates.

**Tech Stack:** Next.js 16, React 19, TypeScript, pnpm, Upstash Redis, published `medicine-wheel-*` npm packages.

---

## Repo-grounded reading of wave 3

### What wave 3 clearly accomplished
1. **Lockstep dependency prep exists in the worktree**
   - `package.json` is already bumped from mixed `0.1.x` to a full `^0.2.0` set, including newly added packages like `community-review`, `consent-lifecycle`, `fire-keeper`, `importance-unit`, `relational-index`, and `transformation-tracker`.
   - `pnpm-lock.yaml` is already updated in the worktree.
2. **A milestone + PDE framing was drafted**
   - `.pde/2604230520--0faf...--draft/MILESTONE.md`
   - `.pde/2604230524--e2a.../pde-*.md`
   - commit `7343cb3` = `initial PDE jgwill/Miadi#248 and milestone draft`
3. **The milestone definition is stronger than the current implementation**
   - milestone asks for package-backed UI, ontology, data, graph, and ceremony flows.

### What wave 3 did **not** finish
1. **Miadi still uses local shadow implementations**
   - `lib/medicine-wheel-ontology.ts` re-declares core ontology types and colors.
   - `lib/medicine-wheel-store.ts` is a custom Redis adapter, not direct package consumption.
2. **Visual integration is still bespoke**
   - `app/ceremony/page.tsx` draws its own quadrant SVG via `quadrantPath()` and uses hard-coded local colors.
   - no `tokens.css` / `--mw-*` token usage found in repo CSS.
3. **Acceptance criteria from the milestone are not yet met**
   - direct package consumption across `app/components/lib` is far below the milestone target.
   - no `ensure-lockstep` CI check found.
   - no `ceremony-demo` route found.
4. **The new packages are mostly installed, not embodied**
   - milestone explicitly says every package must own a route, guard, endpoint, or UI surface.

---

## Proposed Wave 4 order

1. **Replace local fallback ontology and visual tokens first**
2. **Then replace local store/engine wrappers with thin adapters**
3. **Then wire one end-to-end demo route**
4. **Then add lockstep and regression verification**

Why this order:
- the current biggest architectural drift is local shadow code; removing drift first makes the rest of the milestone measurable.

---

## Task 1: Baseline audit and proof file

**Objective:** Create a single source of truth showing where milestone 3 currently fails or partially passes.

**Files:**
- Create: `.hermes/artifacts/medicine-wheel-wave4-baseline.md`
- Inspect: `package.json`
- Inspect: `pnpm-lock.yaml`
- Inspect: `app/ceremony/page.tsx`
- Inspect: `lib/medicine-wheel-ontology.ts`
- Inspect: `lib/medicine-wheel-store.ts`

**Steps:**
1. Count direct imports from published `medicine-wheel-*` packages in `app/`, `components/`, `lib/`.
2. List all local fallback files that duplicate package responsibilities.
3. Map milestone acceptance criteria to current pass/fail status.
4. Save the audit as markdown.

**Verification:**
- audit names exact blocking files
- audit includes a pass/fail table for milestone acceptance criteria

---

## Task 2: Replace ontology shadowing

**Objective:** Stop re-declaring package ontology types inside Miadi.

**Files:**
- Modify: `lib/medicine-wheel-ontology.ts`
- Modify: `app/ceremony/page.tsx`
- Modify: `app/ceremony/ceremonies/page.tsx`
- Modify: `components/ceremony/DirectionPanel.tsx`
- Modify: any other files importing `@/lib/medicine-wheel-ontology`
- Test: type-check targets touching these imports

**Steps:**
1. Turn `lib/medicine-wheel-ontology.ts` into a compatibility shim that re-exports from `medicine-wheel-ontology-core` instead of redefining types.
2. Move any Miadi-only helpers not present upstream into a separate local helper file.
3. Update imports so app code depends on package-backed types/constants.
4. Run `pnpm type-check`.

**Verification:**
- `lib/medicine-wheel-ontology.ts` no longer declares `DirectionName`, `RelationalNode`, `NarrativeBeat`, etc.
- `pnpm type-check` passes or produces a smaller, known-next list

---

## Task 3: Introduce package visual tokens

**Objective:** Put `medicine-wheel-ui-components/tokens.css` into the actual CSS graph and remove new hard-coded direction styling.

**Files:**
- Modify: root CSS entry (`app/globals.css` or equivalent)
- Inspect/modify: `app/layout.tsx`
- Modify: `app/ceremony/page.tsx`
- Modify: `app/ceremony/ceremonies/page.tsx`
- Modify: `components/ceremony/DirectionPanel.tsx`

**Steps:**
1. Find the root CSS entrypoint.
2. Import package `tokens.css` there.
3. Replace direct color literals and local color lookups on ceremony surfaces with `--mw-*` variables or package component props.
4. Keep changes limited to ceremony-facing surfaces first.

**Verification:**
- repo search finds `--mw-` usage on real app surfaces
- ceremony pages render without local hard-coded hex dependency for new work

---

## Task 4: Replace bespoke wheel UI with package UI/graph components

**Objective:** Remove the custom `quadrantPath()` SVG as the primary wheel rendering path.

**Files:**
- Modify: `app/ceremony/page.tsx`
- Modify/create: `components/ceremony/*`
- Package targets: `medicine-wheel-ui-components`, `medicine-wheel-graph-viz`

**Steps:**
1. Inspect exported components from `medicine-wheel-ui-components` and `medicine-wheel-graph-viz`.
2. Swap the custom wheel visualization to package-backed rendering.
3. Use package components such as `DirectionCard` / `BeatTimeline` / related primitives wherever available.
4. Keep only thin Miadi wrappers for layout and navigation.

**Verification:**
- `app/ceremony/page.tsx` no longer owns `quadrantPath()`
- four-direction rendering path is package-backed

---

## Task 5: Convert local data-store wrapper into a thin adapter

**Objective:** Make Miadi consume `medicine-wheel-data-store` semantics instead of maintaining a large shadow store.

**Files:**
- Modify: `lib/medicine-wheel-store.ts`
- Modify: `app/api/ceremony/list/route.ts`
- Inspect: `lib/ceremony-spiral-hooks.ts`
- Test: API route coverage or focused integration checks

**Steps:**
1. Inspect the published `medicine-wheel-data-store` API.
2. Shrink `lib/medicine-wheel-store.ts` into a bridge layer instead of a full local implementation.
3. Preserve Miadi-specific env/bootstrap logic only.
4. Update ceremony routes to use the thin adapter.

**Verification:**
- local store file is materially smaller
- route logic primarily delegates rather than re-implements

---

## Task 6: Give the “idle” packages one concrete home each

**Objective:** Ensure milestone-added packages are embodied, not just listed in `package.json`.

**Files:**
- Create or modify one route/view/guard per package family
- Suggested route: `app/ceremony-demo/page.tsx`

**Suggested ownership map:**
- `community-review` → review panel or moderation stub on demo page
- `consent-lifecycle` → consent gate for ceremonial actions
- `fire-keeper` → action/ritual trigger control
- `importance-unit` → scoring badge/panel
- `relational-index` → indexed relation summary
- `transformation-tracker` → change log / state progression panel

**Verification:**
- each new package is referenced by at least one real UI or endpoint surface
- milestone statement “no package sits idle” becomes demonstrably true

---

## Task 7: Build one end-to-end milestone demo

**Objective:** Create the clearest wave-4 artifact: a single route that proves the integrated stack works together.

**Files:**
- Create: `app/ceremony-demo/page.tsx`
- Modify: navigation files if needed
- Optional docs: `docs/medicine-wheel-integration-guide.md`

**Demo should show:**
1. package-backed direction rendering
2. package-backed ontology/types
3. package-backed store read/write path
4. at least one guard/accountability surface
5. one narrative/beat surface

**Verification:**
- a new contributor can hit one route and see the integration story in one hop

---

## Task 8: Add lockstep enforcement

**Objective:** Prevent version drift after wave 4.

**Files:**
- Create: `scripts/ensure-medicine-wheel-lockstep.(js|mjs|ts)`
- Modify: `package.json`
- Modify: CI workflow under `.github/workflows/`

**Steps:**
1. Parse `package.json` and gather all `medicine-wheel-*` dependency versions.
2. Fail if versions are not all on the same `0.2.x` line.
3. Add an npm script such as `check:mw-lockstep`.
4. Run it in CI.

**Verification:**
- deliberate version skew causes script failure
- CI references the new check

---

## Task 9: Close the loop on issue 248 / milestone 3

**Objective:** Make the GitHub artifact reflect the repo reality.

**Files:**
- Update: issue 248 comment or milestone notes
- Update: `.hermes/artifacts/medicine-wheel-wave4-baseline.md`

**Steps:**
1. Summarize wave 3 as “lockstep draft + milestone framing + dependency prep”.
2. Summarize wave 4 as “shadow replacement + package embodiment + demo + CI gate”.
3. Link exact files changed.

**Verification:**
- issue/milestone language matches repo evidence
- future agents can resume without re-deriving the architecture

---

## Likely files of highest leverage

- `package.json`
- `pnpm-lock.yaml`
- `lib/medicine-wheel-ontology.ts`
- `lib/medicine-wheel-store.ts`
- `app/ceremony/page.tsx`
- `app/ceremony/ceremonies/page.tsx`
- `components/ceremony/DirectionPanel.tsx`
- `app/layout.tsx`
- `app/globals.css` or equivalent root CSS file
- `.github/workflows/*`
- `scripts/ensure-medicine-wheel-lockstep.*`
- `app/ceremony-demo/page.tsx`

## Validation commands

```bash
pnpm install
pnpm type-check
pnpm build
pnpm lint
pnpm test
node scripts/ensure-medicine-wheel-lockstep.mjs
```

## Minimal definition of wave 4 success

Wave 4 succeeds if Miadi stops pretending to integrate Medicine Wheel packages and instead visibly routes ontology, styling, wheel rendering, storage, and one demo ceremony flow through the published `medicine-wheel-*` stack.
