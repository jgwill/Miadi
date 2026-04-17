# 🌅 EAST Scout Report — Descendant PDE Implementation Entrypoint

> **PDE UUID:** `534a894e-5ba5-4552-9c57-eb209f4d2120`
> **Location:** `/src/Miadi/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/`
> **Engine:** codex (gpt-5.4) · Session: `019d95c9-f85f-7742-b85f-00d1be6a2adb`
> **Kinship Role:** Upstream design kin — implementation-facing rispec/database/hook specification surface
> **Kin PDE:** `96e06066-e3b9-4c3b-8fa6-7734a8c77bf6` at `/home/mia/.openclaw/workspace/.pde/2604160559--96e06066-e3b9-4c3b-8fa6-7734a8c77bf6/`
> **Scout Date:** 2026-04-16

---

## 1. What This PDE Holds

The descendant PDE frames **Miadi STC Governance for Session-Primed Work Orchestration**. It is the **implementation-facing design surface** — it owns specification detail. Its declared deliverables:

1. **Relational persistence direction** — Postgres as authoritative layer with 6 entity types: `milestones`, `milestone_chains`, `milestone_chain_steps`, `milestone_issue_links`, `pde_nodes`, `engine_sessions`.
2. **`miadi-code` parity direction** — analysis of what to mirror from `miaco`, what to call directly, and what to build fresh.
3. **Early milestone priming** — handler initializes PDE root + engine session on first milestone event; later issues attach as child PDEs.
4. **State-machine governance** — repo vs. milestone routing behavior, hook guardrails.
5. **Export targets** — workspace-openclaw issue, discussion #63 note, rispec directions.

### Design Surfaces: Clarified vs. Underspecified

| Surface | Clarified | Underspecified |
|---|---|---|
| **Database entities** | 6 types named, responsibilities listed, RISE-aligned spec intent declared | Column-level schema, indexes, migrations, API integration points |
| **Milestone priming** | Pattern described (first event → root PDE + session; later → child PDE) | Exact handler code path, where UUID/session are stored (DB vs. file), error handling |
| **`miadi-code` parity** | Scope of analysis defined (6 capabilities), lineage stance declared | Actual parity assessment not yet performed, no diff against `miaco` source |
| **Chart routing** | Repo-level vs. milestone-level distinction stated | Routing decision code, API changes to `http://localhost:3335/api/stc/charts`, fallback behavior |
| **Hook guardrails** | Token-burn concern named, Medicine Wheel gating proposed | Direction contradiction unresolved, no concrete guard implementation |
| **State machine** | States listed in `milestone_chain_steps` (initialized → decomposed → enriched → child-attached → ready → started) | Transitions, triggers, who/what advances state |

---

## 2. Clarified vs. Unresolved Design Tensions

### ✅ Clarified

**C1: Persistence layer choice**
- Redis remains for cache/event/ephemeral coordination. Postgres becomes authoritative for workflow structure.
- The PDE explicitly says: "ceremony memory for workflow structure, not just generic storage."

**C2: Kinship lineage direction**
- Miadi PDE creates implementation specs. Workspace PDE receives implications.
- Changes to persistence, routing, or rispec direction are authored here first.

**C3: `miaco` as interim dependency**
- Near-term: hooks call `miaco decompose run --parent <uuid>` directly.
- Follow-on: `miadi-code` grows its own first-class implementation.

**C4: Milestone handler timing**
- Runs early for session priming, not only during implementation.
- First milestone event initializes; it does not wait for issues to exist.

### ❌ Unresolved

**U1: WEST vs. NORTH direction mapping for implementation gating**
- The seed PDE's original prompt says gate on "WEST (Implementation)."
- The PDE Four Directions map WEST=Validation, NORTH=Action.
- `mino-bimaadizi-daa-stc.sh` uses yet another mapping: stcgoal→EAST, stcissue→SOUTH, stcmastery→NORTH.
- **Impact:** Cannot specify hook gating logic until this is resolved.

**U2: Canonical milestone subchart filename**
- `.coaia/milestone-<milestoneID>-<owner>-<repo>.jsonl` is proposed but not confirmed.
- **Impact:** Cannot implement routing decision code without a settled convention.

**U3: Handler → Database interface**
- How does `milestone_issue_handler` resolve Milestone → PDE root UUID and engine session?
- Does it query Postgres directly, call an API, or read a file?
- **Impact:** Blocks the integration between hook logic and relational persistence layer.

**U4: `miadi-code` actual parity state**
- The PDE names 6 parity analysis dimensions but has not performed the analysis.
- The strongest PDE/session mechanics live in `/src/mia-code/miaco/src` (specifically `commands/decompose.ts`, `commands/pde-to-st.ts`, `pde-metadata.ts`).
- **Impact:** Cannot specify what to build in `miadi-code` without knowing what already exists vs. what's missing.

**U5: Routing API changes**
- Current `stc` handler routes all events to `http://localhost:3335/api/stc/charts` with `"repository": "$REPO_FULL_NAME"`. No milestone parameter.
- The API itself may need a new endpoint or parameter for milestone-scoped charting.
- **Impact:** Cannot implement routing without knowing whether the API supports it or needs extension.

**U6: State machine transition triggers**
- `milestone_chain_steps` lists state names but not what triggers transitions.
- Is it hook events? Human action? Agent decision? A combination?
- **Impact:** Cannot implement governance without transition rules.

---

## 3. Required SOUTH Lanes (Deep-Search Before Execution)

### S1: Hook Precedent Reverse-Engineering
**Target files:**
- `/src/Miadi/.github-hooks/stc` (466 lines — the central handler)
- `/src/Miadi/.github-hooks/milestone_issue_handler` (full file)
- `/src/Miadi/.github-hooks/stcgoal`, `stcissue`, `stcmastery`
- `/src/Miadi/scripts/mino-bimaadizi-daa-stc.sh`

**Questions to answer:**
- What does the `stc` handler actually do with charting today? (Lines 236–288: repo-level chart via API, no milestone awareness)
- What does `milestone_issue_handler` try to do? (Clones repo, calls old miette path)
- What does `mino-bimaadizi-daa-stc.sh` accomplish? (Recursion guard, direction classification, Redis mentions, delegates to `stc`)
- Where are the real integration points for milestone-aware routing?

### S2: `miaco` Chain Mechanics Study
**Target files:**
- `/src/mia-code/miaco/src/commands/decompose.ts`
- `/src/mia-code/miaco/src/commands/pde-to-st.ts`
- `/src/mia-code/miaco/src/pde-metadata.ts`

**Questions to answer:**
- How does `--parent <uuid>` create child PDE work?
- How does `--session-id <id>` persist and reuse engine sessions?
- How does `pde-to-st` chain session reuse across picture → draft → review → revise?
- What metadata structures would a milestone handler need to populate?

### S3: `miadi-code` Parity Assessment
**Target files:**
- `/src/Miadi/miadi-code/src/` — full source tree
- `/src/Miadi/miadi-code/rispecs/` — existing specs
- `/src/Miadi/miadi-code/schema/` — existing schema
- `/src/Miadi/miadi-code/tests/` — existing tests

**Questions to answer:**
- What PDE/session capabilities already exist in `miadi-code`?
- What is the gap vs. `miaco`'s decompose, pde-to-st, and pde-metadata?
- Which capabilities should be called from `miaco` and which should be mirrored?

### S4: STC Charting API Investigation
**Target:**
- `http://localhost:3335/api/stc/charts` — endpoint behavior
- `/src/Miadi/config/stc-workspaces.json` — 22 workspace mappings, no milestone fields
- Possible API source code in `/src/Miadi/` (likely the Express/Node server)

**Questions to answer:**
- Does the charting API support milestone-scoped charts or only repo-scoped?
- What changes would be needed for milestone routing?
- Where does the API write `.coaia/*.jsonl` files?

### S5: Existing Milestone/Issue GitHub Context
**Target issues:**
- `jgwill/Miadi#162` — "github-hooks-handlers" (hook import from miette)
- `jgwill/Miadi#163` — "STI Dashboard (CLI TUI)" (STC visualization)

**Questions to answer:**
- Do these issues overlap with the milestone routing work?
- Do they share action items that should be coordinated?
- Should new issues reference or link to these?

### S6: Direction Mapping Reconciliation
**Target files:**
- Seed PDE Four Directions (EAST=Vision, SOUTH=Analysis, WEST=Validation, NORTH=Action)
- `mino-bimaadizi-daa-stc.sh` direction mapping (stcgoal→EAST, stcissue→SOUTH, stcmastery→NORTH)
- Original prompt ("WEST=Implementation")
- `llms/llms-rise-framework.txt` (RISE framework, no direct direction mapping)

**Question to answer:**
- Which mapping is canonical for hook gating? Are these different systems (PDE directions vs. Medicine Wheel directions vs. STC bot directions)?

---

## 4. Likely NORTH Workstreams (Implementation in Miadi)

### N1: Postgres Schema + Migrations
**Scope:** Create the 6-entity relational schema for milestone orchestration.
**Depends on:** S1 (to know what existing data patterns to honor), S4 (to know API integration points)
**Output:** SQL migrations, entity types, integration API draft

### N2: Milestone-Aware Chart Routing Logic
**Scope:** Modify the `stc` handler or its API to route milestoned issues to `milestone-<id>-<owner>-<repo>.jsonl`.
**Depends on:** S1 (hook reverse-engineering), S4 (API investigation), resolution of U2 (filename convention)
**Output:** Modified handler code, API endpoint changes, routing decision function

### N3: Milestone Handler Rewrite
**Scope:** Replace the broken `milestone_issue_handler` with one that initializes PDE root + engine session and stores to Postgres.
**Depends on:** N1 (schema must exist), S2 (miaco chain mechanics), resolution of U1 (direction gating)
**Output:** New handler script, integration with `miaco decompose run --engine codex --parent <uuid>`

### N4: Child PDE Attachment Logic
**Scope:** When a new issue is added to a milestone, create child PDE work under the milestone chain.
**Depends on:** N3 (handler must exist), S2 (miaco parent/child mechanics)
**Output:** Handler extension or new handler, child PDE creation via `miaco --parent <uuid>`

### N5: `miadi-code` Parity Implementation
**Scope:** Mirror selected `miaco` capabilities into `miadi-code` for first-class local ownership.
**Depends on:** S3 (parity assessment), N1-N4 (must know what patterns to mirror)
**Output:** New TypeScript modules in `/src/Miadi/miadi-code/src/`, updated rispecs

### N6: Rispec Export
**Scope:** Write formal rispecs for the new milestone orchestration system.
**Depends on:** N1-N4 (implementation must be at least drafted)
**Output:** New files in `/src/Miadi/rispecs/`, rispec directions document

---

## 5. Dependency Order

```
SOUTH lanes (research, parallel where possible):
  S1: Hook precedent RE ─────────────────┐
  S2: miaco chain study ─────────────────┤
  S3: miadi-code parity assessment ──────┤──→ feeds N5
  S4: STC charting API investigation ────┤
  S5: GitHub issue context ──────────────┤
  S6: Direction mapping reconciliation ──┘

Human decision gates (required before NORTH):
  U1: WEST vs. NORTH direction resolution
  U2: Canonical milestone subchart filename

NORTH workstreams (sequential with some parallelism):
  N1: Postgres schema + migrations ──────┐
                                         ├──→ N3: Milestone handler rewrite
  N2: Chart routing logic ───────────────┘         │
                                                   ├──→ N4: Child PDE attachment
                                                   │
                                                   └──→ N5: miadi-code parity (parallel after N3)
                                                          │
                                                          └──→ N6: Rispec export (last)
```

### Critical Path
`S1 + S2 + S4` → `U1 + U2 resolved` → `N1` → `N3` → `N4` → `N6`

### Parallelizable
- S1, S2, S3, S4, S5 can all run in parallel
- S6 can run in parallel but its resolution blocks N3
- N2 can run in parallel with N1
- N5 can begin after S3 completes and run alongside N3/N4

---

## 6. What Must Be Strengthened Before NORTH Can Begin

### 6.1 Resolve the Direction Contradiction (U1)
The implementation gating question cannot be coded until we know whether it's WEST, NORTH, or a different system entirely. The `mino-bimaadizi-daa-stc.sh` direction classification may be a separate concern from PDE Four Directions.

**Recommendation:** Treat PDE Four Directions and Medicine Wheel directions as **two different systems** used for different purposes. PDE directions organize decomposition thinking. Medicine Wheel directions (in hooks) organize ceremony-safe execution. The gating question belongs to the Medicine Wheel system, not to PDE directions.

### 6.2 Confirm Milestone Subchart Filename (U2)
`.coaia/milestone-<milestoneID>-<owner>-<repo>.jsonl` needs to be confirmed or replaced before routing logic can be written.

### 6.3 Perform the `miaco` Chain Study (S2)
The milestone handler rewrite depends on understanding exactly how `miaco` manages parent/child PDE trees and engine sessions. This is not a speculative research question — it's a concrete code-reading task against known files.

### 6.4 Define the Handler → Database Interface (U3)
The handler must know how to read and write milestone chain state. Should it:
- Query Postgres directly (simple, coupled)?
- Call an API endpoint on `:3335` (decoupled, requires API work)?
- Use `miadi-code` as a library (requires parity work first)?

**Recommendation:** Start with direct Postgres queries in the handler. Evolve to API or library later.

### 6.5 Complete QMD Enrichment
The PDE inquiry enrichment returned almost no results (most searches yielded "No results found"). The knowledge base lacks coverage of this domain. Deep-search agents should prioritize the actual source files over QMD queries.

---

## 7. File Reference Map

| Artifact | Location |
|---|---|
| Seed PDE (full) | `/home/mia/.openclaw/workspace/.pde/2604160559--96e06066-e3b9-4c3b-8fa6-7734a8c77bf6/pde-96e06066-e3b9-4c3b-8fa6-7734a8c77bf6.md` |
| Descendant PDE (full) | `/src/Miadi/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/pde-534a894e-5ba5-4552-9c57-eb209f4d2120.md` |
| Seed Four Questions (picture) | `/home/mia/.openclaw/workspace/.pde/2604160559--96e06066-e3b9-4c3b-8fa6-7734a8c77bf6/pde-four-questions.picture.md` |
| Seed Four Questions (review) | `/home/mia/.openclaw/workspace/.pde/2604160559--96e06066-e3b9-4c3b-8fa6-7734a8c77bf6/pde-four-questions.review.md` |
| `stc` handler | `/src/Miadi/.github-hooks/stc` (466 lines) |
| `milestone_issue_handler` | `/src/Miadi/.github-hooks/milestone_issue_handler` |
| `mino-bimaadizi-daa-stc.sh` | `/src/Miadi/scripts/mino-bimaadizi-daa-stc.sh` |
| `stc-workspaces.json` | `/src/Miadi/config/stc-workspaces.json` (22 workspaces) |
| `miadi-code` root | `/src/Miadi/miadi-code/` |
| `miaco` commands | `/src/mia-code/miaco/src/commands/` |
| RISE framework | `/home/mia/.openclaw/workspace/llms/llms-rise-framework.txt` |
| Seed scout report | `/home/mia/.openclaw/workspace/.pde/2604160559--96e06066-e3b9-4c3b-8fa6-7734a8c77bf6/coordination/scout-report.md` |

---

*Scout: 🧠 Mia (structural) + 🌸 Miette (resonance)*
*RISE alignment: Reverse-engineer → Intent-extract → Specify → Export*
*This report is the EAST direction analysis for the Copilot Miadi Session orchestration.*
