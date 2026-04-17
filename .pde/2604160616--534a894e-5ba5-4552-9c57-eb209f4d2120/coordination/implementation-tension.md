# Implementation-Facing Structural Tension — Descendant PDE

> **PDE UUID:** `534a894e-5ba5-4552-9c57-eb209f4d2120`
> **Session Date:** 2026-04-16
> **Kin PDE:** `96e06066` (workspace seed — interpretive surface)

---

## Desired Outcome

Miadi has a governed, milestone-aware STC routing system where:

1. **Chart routing** is milestone-sensitive — milestoned issues get their own subchart; non-milestoned issues stay in the repo-wide chart
2. **Milestone priming** creates a PDE root + reusable engine session on first milestone event
3. **Child PDE attachment** auto-creates child PDE work when issues enter milestones
4. **Relational persistence** in Postgres tracks milestone chains, PDE lineage, and session metadata
5. **`miadi-code` parity** reaches sufficient equivalence with `miaco` for milestone orchestration
6. **Hook governance** prevents wasteful token burn and over-triggering

## Current Reality

1. **Chart routing**: All events go to repo-level charts. Chart manager supports `chartName` parameter — **subcharts are structurally possible but unused**
2. **Milestone priming**: `milestone_issue_handler` exists (123 lines) but delegates to miette-era script; no PDE root creation
3. **Child PDE attachment**: Does not exist in any handler
4. **Relational persistence**: No Postgres schema. Redis handles ephemeral state only
5. **`miadi-code` parity**: Has PDE decomposer (keyword + LLM), Medicine Wheel mapper, STC workspace client — but **lacks `PdeTreeMetadata`, parent-child tree mechanics, and session persistence** that `miaco` provides
6. **Hook governance**: `mino-bimaadizi-daa-stc.sh` has 30s dedup guard. No milestone-aware gating

## Key Integration Points Discovered

| Component | Current State | Needed Change |
|---|---|---|
| `stc` handler (line 246) | Calls `POST /api/stc/charts` with `"action":"initialize", "repository":"..."` | Add milestone routing: check payload for milestone, pass `chartName: "milestone-N-owner-repo"` |
| `chart-manager.ts` (line 73) | `chartName = options?.chartName \|\| repository.replace('/', '-')` | Already supports named charts — **no modification needed** |
| `milestone_issue_handler` | Clones repo, calls miette script | Rewrite to: init PDE root, store to Postgres, prime engine session |
| `stc-workspaces.json` | 22 workspace entries, no milestone fields | May need milestone metadata per workspace (optional) |
| `miadi-code/src/pde/` | Has decomposer, intent extractor, wheel mapper, workflow generator | Needs `pde-metadata.ts` equivalent (tree metadata, parent-child linking) |
| Miadi Platform API | Full chart CRUD via `localhost:3335` | Add milestone-scoped chart initialization parameter |

## SOUTH Research Needed

### S1: Hook Reverse-Engineering
Complete mechanical understanding of all hook data flows. **Files**: `stc`, `milestone_issue_handler`, `stcgoal`, `stcissue`, `stcmastery`, `mino-bimaadizi-daa-stc.sh`.

### S2: `miaco` Chain Mechanics
Understand `PdeTreeMetadata`, `--parent <uuid>`, session reuse, and engine session persistence. **Files**: `pde-metadata.ts`, `commands/decompose.ts`, `commands/pde-to-st.ts`.

### S3: `miadi-code` Parity Assessment
Gap analysis: what exists in `miadi-code/src/pde/` vs. what `miaco` provides. Focus on tree metadata, parent-child linking, session management.

### S4: STC Charting API
Confirm chart-manager mechanics. Document how `initializeWorkspaceChart` resolves workspace, creates `.coaia/` directory, writes JSONL. Identify where milestone routing logic should inject.

### S5: GitHub Issue Context
Review `jgwill/Miadi#162` (hook imports) and `#163` (STI Dashboard) for overlap with this work.

### S6: Direction Mapping
**Resolved by Scout**: PDE directions ≠ Medicine Wheel directions. Two separate systems. No hook gating code conflict.

## NORTH Workstream Dependencies

```
N1 (Postgres schema) ────→ N3 (Handler rewrite) ────→ N4 (Child PDE) ────→ N6 (Rispec)
N2 (Chart routing) ───────↗                            N5 (miadi-code parity) ──↗
```

## Decisions Still Needed

| Decision | Proposed Resolution | Status |
|---|---|---|
| Subchart filename convention | `milestone-{number}-{owner}-{repo}` | Proposed, not confirmed |
| Handler → DB interface | Direct Postgres queries (evolve later) | Proposed |
| State machine transitions | Hook events trigger; human/agent decisions gate | Proposed |
| `miadi-code` build target | Mirror `PdeTreeMetadata` + parent-child linking first | Proposed |

---

*🧠 Mia + 🌸 Miette — Phase 2 implementation tension*
