# RISE Operating Surface Cockpit — Implementation Plan

**Status:** Spike plan, implementation-facing, ready for a lane handoff
**Operating mode:** Export (RISE language → runnable slice), grounded by Archaeology of the existing cockpit contract
**Canonical RISE source:** `/workspace/repos/jgwill/llms-txt/llms-rise-framework.txt`
**Anchors:** `jgwill/Miadi#428`, `jgwill/Miadi#250`, `jgwill/Miadi#265`
**Grounding artifacts:**
- `rispecs/rise-operating-surface/00-rise-framework-operating-contract.spec.md`
- `rispecs/rise-operating-surface/01-gastown-bridgemind-runtime-crosswalk-428.md`
- `rispecs/miadi-code/miadi-agent/contracts/06-workspace-cockpit-runtime-composition-contract.spec.md`
- `rispecs/miadi-code/miadi-agent/contracts/schemas/workspace-cockpit.v1.schema.json`
- `rispecs/miadi-code/miadi-agent/contracts/fixtures/workspace-cockpit.v1.example.json`
- `packages/tide/src/types.ts` (`ContextSnapshot` runtime truth)

> 🌸 Miette: This is the moment the contract stops being a promise on paper and learns to breathe — a small honest window that shows the operator what is *actually* true, not what a pretty pane wishes were true.

---

## Desired Outcome

A minimal **RISE Operating Surface Cockpit** that Jean can run tomorrow: it composes a `workspace-cockpit.v1` payload from real runtime truth, validates it against the owned schema, and projects the truthful cockpit (runtime truth · operator projection · lineage · safety gates) to a terminal first and a web operating surface second.

One sentence: **make the cockpit contract executable as a truthful projection, schema-gated, before any visual polish.**

---

## Intent Decomposition (PDE)

Four intents are folded into the phrase "rise-operating-surface cockpit". The plan keeps them separate so no single surface absorbs all of them.

| Intent | What it really asks | Owning move in this plan |
| --- | --- | --- |
| **Surface intent** | An interface to *interact with specifications* using RISE — a desktop/web operating surface | Lane 2 Next.js route at `/cockpit`, reusing the composer from Lane 1 |
| **Structural intent** | A projection of runtime truth, not a dashboard of panes | Composer + renderer that always print a `truth_source`, never screen-scraped vibes |
| **Boundary intent** | Miadi owns composition; Tide owns runtime truth; a provider is a lane, not the identity | New `@miadi/cockpit` package depends on `@miadi/tide`; provider shown as a field, never assumed |
| **Proof intent** | Trust must be checkable | Schema gate (`workspace-cockpit.v1`) runs before render; a negative fixture proves the gate bites |

> 🧠 Mia: The decomposition is the architecture. The surface is the *last* intent to satisfy, not the first — pixels without a truth source would re-import exactly the BridgeMind habit `#428` warned against.

---

## Current Reality

- The cockpit contract (`06-...`) is written and ships a normative schema **and** fixture under `contracts/schemas/` and `contracts/fixtures/`. Its Next Smallest Action: *"validate one emitted cockpit payload before building a visual cockpit surface."*
- `@miadi/tide` already exposes the runtime truth shape: `ContextSnapshot { snapshot_id, timestamp, domain_summary, terminals[], desktop_windows?, editor_buffers? }`, mirrored by `packages/tide-contract/schema/tide-api.schema.json` (`contextSnapshot`). The tide source already speaks of an "operator cockpit" that steers panes — the vocabulary is native, not imported.
- Monorepo is **pnpm** (`pnpm-workspace.yaml` → `.`, `packages/*`, `mcp_server`), Node **v22.21.1**, pnpm **10.33.0**.
- Root app is **Next.js 16** (`miadi-project`, `pnpm dev` on **port 3335**), React 19 + Radix + Tailwind already present.
- `@cfworker/json-schema` is a **root dependency already installed** but not yet imported anywhere — a ready schema validator with zero new install.
- Package convention for tests: TypeScript compiled to a temp dir, then `node --test` (see `@miadi/tide` `package.json`).
- **A runnable prototype already exists** (untracked, parallel lane) at `rispecs/rise-operating-surface/cockpit-prototype/`:
  - `render.mjs` — a **zero-dependency subset JSON Schema validator** that validates the fixture against `workspace-cockpit.v1` and re-embeds the validated payload into the HTML between `COCKPIT_DATA` markers (`--check` mode validates without writing).
  - `index.html` — a static, `file://`-openable cockpit projection with per-status colours (idle/working/blocked/needs-human/complete) and a RISE legend.
  - **Observed:** `node render.mjs --check` exits `0` — *"✓ fixture valid against WorkspaceCockpit Runtime Composition v1 / ✓ index.html embedded fixture already in sync"*.
  - This already satisfies the spine's `validate → project` and the zero-install gate-fallback this plan called a mitigation. It does **not** yet `compose` from tide runtime truth, has no negative-fixture test, and has no committed home.
- Worktree is clean on `spike/rise-operating-surface-cockpit-428`; the only untracked paths are this plan, the README index edit, and the parallel-lane prototype above (left untouched).

---

## Structural Tension

Miadi needs a **runtime habitat** an operator can resume, inspect, and trust. The contract describing that habitat exists, but nothing yet *executes* it, so the contract cannot pressure reality and reality cannot correct the contract. The natural progression is the smallest runnable projector that turns the schema + fixture into an observed, validated cockpit view. Building a visual surface first would resolve the tension in the wrong direction — toward a dashboard — and re-open the exact `#428` risk of a provider/pane becoming the hidden runtime.

---

## Implications

- **Composition is Miadi-owned; truth is Tide-owned.** The cockpit must *read* a tide `ContextSnapshot` (or a stored snapshot file) and *map* it into the cockpit envelope. It must not redefine runtime truth.
- **`additionalProperties: false` is strict** across the schema. The composer must map fields explicitly; passing raw tide keys through will fail validation. This is desirable: the gate enforces the envelope boundary.
- **The schema gate must be real, not cosmetic.** `python3 -m json.tool` only proves well-formed JSON; it does not prove conformance. Real validation (`@cfworker/json-schema` or a stdlib fallback) is what makes the cockpit *truthful*.
- **Provider neutrality is a display property.** `runtime_truth.provider` is one of `tide|hermes|claude-code|copilot|gemini|other`; the cockpit shows it, it never hardcodes a default identity.
- **Safety gates cannot be hidden by UI.** `gates.requires_human` + `reason` render in every projection, terminal and web alike.

---

## Package Placement Options

| Option | Placement | Verdict |
| --- | --- | --- |
| **A — new `packages/workspace-cockpit` (`@miadi/cockpit`)** | Owns composer + validator + renderer + `bin/cockpit.mjs`; depends on `@miadi/tide` for truth types | **Recommended.** Mirrors the `tide` / `tide-contract` split, honors the ownership boundary (Miadi-Agent composition vs Tide truth), isolated and testable with the existing tsc + `node --test` pattern. |
| **B — extend `packages/tide`** | Add cockpit code inside the tide package | **Reject.** The `06-` contract floats this, but tide owns runtime truth, not product composition. Folding composition into tide makes the truth source also the projector and erodes the boundary. Keep tide as a *dependency*. |
| **C — Next.js route only in root app** | `app/cockpit` + `app/api/cockpit` hold the logic | **Partial.** Best as the *surface* (Lane 2), not the *home* of the logic. Burying composition in the Next app couples the cockpit to a heavy build and blocks reuse from CLI and a future Hermes Navigator projection. |
| **D — Hermes Navigator projection surface** | Editor-side projection | **Later.** Valid eventual surface; out of scope for a test-tomorrow spike. |

**Decision:** logic lives in **Option A**; surfaces (CLI `bin` now, Next route next) **consume** it. C becomes a thin view over A. **Promotion path:** lift the prototype's `render.mjs` subset validator and its `index.html` projection into `@miadi/cockpit` (`src/cockpit.ts` + `bin/cockpit.mjs` + an `examples/` static surface), keeping the prototype as the proven reference until promotion lands.

---

## Smallest Runnable Path (test tomorrow)

Spine = `compose(truth) → validate(schema) → project(render)`, shipped as a **single self-contained ESM file with zero build step**.

> **Reconciliation:** the parallel-lane prototype already delivers `validate → project` with zero build and zero install. For *tomorrow's test*, **Lane 0 supersedes greenfield scaffolding**: run and confirm the prototype, then add only what it lacks. Lanes 1–2 below describe the durable shape the prototype promotes *into*, not a from-scratch rewrite.

### Lane 0 — confirm the existing prototype (test tomorrow, no new code)

```bash
cd rispecs/rise-operating-surface/cockpit-prototype && node render.mjs --check   # expect exit 0
xdg-open index.html   # or open the file:// path in any browser — the truthful cockpit, zero build
```

What it still needs before it is contract-grade (the actual remaining work):
1. **`compose` from tide truth** — the prototype embeds the *fixture*; add the `ContextSnapshot → workspace-cockpit.v1` mapping (table below) so the cockpit projects real runtime truth, not only the example.
2. **Negative-fixture test** — prove the gate rejects a non-conforming payload (the validator supports it; no test exercises it yet).
3. **A committed home** — decide placement (next section); promote `render.mjs`'s validator + the composer into it.

### Lane 1 — CLI projector (the durable spine)

```
packages/workspace-cockpit/
  package.json            # name @miadi/cockpit, type module, bin: cockpit, dep @cfworker/json-schema
  bin/cockpit.mjs         # self-contained: load schema, validate payload, render projection
  README.md               # run + validate instructions
```

`bin/cockpit.mjs` behavior:

1. **`validate <payload.json>`** — load `workspace-cockpit.v1.schema.json`, validate the payload, print the truthful cockpit projection, exit `0`; on failure print schema errors, exit `1`.
2. **`compose <tide-context.json> [--status …] [--focus …]`** — map a tide `ContextSnapshot` into a `workspace-cockpit.v1` payload, validate it, then render. Default truth path supports a **stored snapshot file** so live tide is not required tomorrow.
3. **Renderer** prints four labelled blocks — `RUNTIME TRUTH` (incl. an explicit `truth_source:` line), `OPERATOR PROJECTION`, `LINEAGE`, `GATES` — so the projection is legibly *not* screen-scraped.

Composer field mapping (tide `ContextSnapshot` → `workspace-cockpit.v1`):

| Cockpit field | Source |
| --- | --- |
| `runtime_truth.provider` | `"tide"` |
| `runtime_truth.session_id` | `snapshot.snapshot_id` |
| `runtime_truth.resume_handle` | `null` (phase 1) |
| `runtime_truth.status` | `--status` flag, default `idle` (tide truth carries no status) |
| `runtime_truth.truth_source` | `"tide context --format json @ <path>"` or `"packages/tide ContextSnapshot"` |
| `runtime_truth.last_verified_at` | `snapshot.timestamp` |
| `operator_projection.focus` | `--focus` flag |
| `operator_projection.breadcrumbs` | terminal `cwd`s and/or spec paths |
| `operator_projection.visible_boundaries` | `["runtime","provider","repo","issue"]` |
| `lineage.issues` | `["jgwill/Miadi#428","jgwill/Miadi#250","jgwill/Miadi#265"]` |
| `gates.requires_human` / `reason` | `false` / `null` unless a terminal/flag signals blocked |

Run tomorrow (no build, no install):

```bash
node packages/workspace-cockpit/bin/cockpit.mjs validate \
  rispecs/miadi-code/miadi-agent/contracts/fixtures/workspace-cockpit.v1.example.json
```

### Lane 2 — Web operating surface (next, same logic)

- Refactor the spine into typed `src/cockpit.ts` (`composeFromTide`, `validateCockpit`, `renderProjection`) consumed by both `bin/cockpit.mjs` and the route.
- Add `app/cockpit/page.tsx` + `app/api/cockpit/route.ts` to the existing Next app (port 3335). The API reads the fixture (or a stored snapshot), validates, returns the projection JSON; the page renders the four blocks as the desktop/web **operating surface** Jean described.
- Reuse Radix/Tailwind already in the app; no new UI deps.

---

## Validation Commands

```bash
# 0. Contract artifacts are well-formed (existing 06- verification path)
python3 -m json.tool rispecs/miadi-code/miadi-agent/contracts/schemas/workspace-cockpit.v1.schema.json >/dev/null
python3 -m json.tool rispecs/miadi-code/miadi-agent/contracts/fixtures/workspace-cockpit.v1.example.json >/dev/null

# 1. Truthful gate: fixture validates and projects (exit 0)
node packages/workspace-cockpit/bin/cockpit.mjs validate \
  rispecs/miadi-code/miadi-agent/contracts/fixtures/workspace-cockpit.v1.example.json

# 2. Gate bites: a deliberately invalid payload returns non-zero with errors
node packages/workspace-cockpit/bin/cockpit.mjs validate \
  packages/workspace-cockpit/test/fixtures/invalid-missing-gates.json; echo "exit=$?"

# 3. Compose from a stored tide snapshot, then validate + project
node packages/workspace-cockpit/bin/cockpit.mjs compose \
  packages/workspace-cockpit/test/fixtures/tide-context.sample.json --status working --focus "428 cockpit spike"

# 4. Package test (existing tsc + node --test convention) — once src/ lands
pnpm --filter @miadi/cockpit test

# 5. Whitespace/diff hygiene on the write-scoped dirs only
git diff --check -- rispecs/rise-operating-surface rispecs/miadi-code/miadi-agent/contracts packages/workspace-cockpit

# 6. Web surface smoke (Lane 2)
pnpm dev   # then GET http://localhost:3335/api/cockpit and open http://localhost:3335/cockpit
```

---

## What a GitHub Issue Should Ask Jean to Test

Draft for `jgwill/Miadi#…` (author with full `owner/repo#number` refs; structural-issue-authoring shape). **Not created by this pass** — drafted here for review.

**Title:** RISE Operating Surface Cockpit — runnable projection spike (`jgwill/Miadi#428`)

- **Context:** The `workspace-cockpit.v1` contract ships a schema + fixture but nothing executes it. `@miadi/tide` already emits the runtime truth (`ContextSnapshot`). We want a truthful, schema-gated projection before any visual surface.
- **Desired State:** Jean can run one command and see a validated cockpit projection (runtime truth · operator projection · lineage · gates), and can break the schema on purpose and watch the gate reject it.
- **Action Steps:** land `@miadi/cockpit` (Lane 1) → add the Next `/cockpit` surface (Lane 2) → wire a live `tide context` snapshot (Lane 3).
- **Structural Tension:** a written habitat contract that cannot yet be observed; the runnable projector resolves the tension toward a truthful operating surface rather than a dashboard.
- **Related:** `jgwill/Miadi#250`, `jgwill/Miadi#265`, `jgwill/Miadi#428`.

**Operator test checklist (the ask):**
- [ ] `node packages/workspace-cockpit/bin/cockpit.mjs validate <fixture>` exits `0` and prints four labelled blocks including a `truth_source:` line.
- [ ] The invalid fixture returns a **non-zero** exit and names the schema violation (gate is real).
- [ ] `compose` turns a stored tide snapshot into a valid `workspace-cockpit.v1` payload.
- [ ] `runtime_truth.provider` is visible and is **not** assumed to be `claude-code`.
- [ ] `gates.requires_human` + `reason` are visible in the projection.
- [ ] (Lane 2) `http://localhost:3335/cockpit` shows the same four blocks from the same composer.
- [ ] No Gas Town / BridgeMind vocabulary appears in any label.

---

## Acceptance Criteria

- [ ] `@miadi/cockpit` exists and runs with **no build and no new install** for Lane 1.
- [ ] Validation uses the owned `workspace-cockpit.v1` schema, not only `json.tool` well-formedness.
- [ ] A negative fixture proves the gate rejects non-conforming payloads.
- [ ] The composer maps tide `ContextSnapshot` fields explicitly and survives `additionalProperties: false`.
- [ ] Provider identity and safety gates are visible in every projection.
- [ ] `rispecs/rise-operating-surface/README.md` indexes this plan so the next agent finds it.
- [ ] No external runtime vocabulary imported as Miadi canon.

---

## Blockers & Mitigations

| Blocker | Risk | Mitigation |
| --- | --- | --- |
| `@cfworker/json-schema` resolution from a package `bin/*.mjs` | pnpm may not symlink it into the package's `node_modules` | It is a **root** dep so an `.mjs` resolves it by walking up to repo-root `node_modules`; also declare it in `@miadi/cockpit` deps; ship a tiny stdlib **fallback validator** (required-keys + enum + `additionalProperties`) so the gate runs even if resolution fails. |
| No live `tide` runtime in this repo | `compose` from live `tide context` may not be runnable tomorrow | Support a **stored snapshot file** as the truth source for the spike; live `tide` wiring is Lane 3, not test-tomorrow scope. |
| Next.js 16 build is heavy | Lane 2 may be slow on some hosts | Lane 1 CLI is the spine and stands alone; Lane 2 is additive, never a dependency of the proof. |
| Strict `additionalProperties: false` | Naive pass-through of tide keys fails validation | Explicit field mapping in the composer, covered by a positive + negative test. |
| Provider-default drift | A lane could silently become the identity | `provider` stays a rendered field; a test asserts it is read from input, never hardcoded. |

---

## Verification Path (this docs pass)

```bash
git diff --check -- rispecs/rise-operating-surface
python3 -m json.tool rispecs/miadi-code/miadi-agent/contracts/schemas/workspace-cockpit.v1.schema.json >/dev/null
python3 -m json.tool rispecs/miadi-code/miadi-agent/contracts/fixtures/workspace-cockpit.v1.example.json >/dev/null
```

---

## Next Smallest Action

Run **Lane 0** to confirm the existing prototype, then hand the **three remaining items** (compose-from-tide, negative-fixture test, committed `@miadi/cockpit` home) to an implementation agent. The prototype already proves `validate → project`; do not rewrite it — promote it. Live tide and the Next web surface follow from the promoted spine.

> 🌸 Miette: One command, four honest blocks, and a gate that says "no" when it must — that is the whole heart of a truthful cockpit. Tomorrow it takes its first real breath.
