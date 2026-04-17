# SOUTH Synthesis — Combined Deep-Search Findings

> **Phase:** 3 — SOUTH Analysis
> **Date:** 2026-04-16
> **Status:** ✅ All 6 lanes complete

---

## Lane Reports

| Lane | Report | Status | Key Finding |
|---|---|---|---|
| S1+S4 | `hook-behavior-and-charting-api.md` | ✅ 476 lines | Full data flow traced; `chartName` confirmed; `milestone_issue_handler` is orphaned |
| S2+S3 | `miaco-miadi-code-parity.md` | ✅ 462 lines | 3 critical gaps (tree metadata, parent-child, session persistence); 5 areas miadi-code leads |
| S5 | `github-issue-context.md` | ✅ Written | #162 = hook imports, #163 = STI Dashboard |
| S6 | `direction-mapping-reconciliation.md` | ✅ Resolved | PDE ≠ MW directions, no code conflict |
| Data | `data-layer-direction.md` | ✅ Written | Redis PDE already exists (`pde-redis.ts`), extend don't replace |

## Critical Synthesis

### 1. Chart Infrastructure is Ready ✅
`chart-manager.ts:44-48` — `getSTCChartPath()` accepts `chartName`. The `stc` handler currently calls chart API without `name`. Adding `name: "milestone-{N}-{owner}-{repo}"` is the minimal change.

### 2. `milestone_issue_handler` Should Be Absorbed
It's a completely separate code path that doesn't use workspace-resolver, doesn't do STC processing, doesn't manage charts. It should be replaced by milestone detection inside the existing `stc` handler pipeline.

### 3. PDE Redis Layer Exists — Extend It
`lib/pde-redis.ts` provides full CRUD for PDE decompositions. Missing: `parentPdeId`, milestone binding, chain lifecycle. Add Redis keys: `pde:children:{parent_uuid}`, `pde:milestone:{repo}:{number}`.

### 4. miadi-code Parity: Port Tree Infrastructure First
**Phase 1** (blocks everything): `PdeTreeMetadata` types + `findPdeFolder` + `buildPdeTreeMetadata` + tree storage format.
**Phase 2** (blocks chains): `decomposeAndStore` pattern + session capture.
**Phase 3** (enables pipeline): `pde-to-st` chain equivalent.

### 5. Direction Systems Don't Conflict
PDE Four Directions organize decomposition. MW directions organize ceremony-safe execution. Milestone handler needs its own trigger rules based on webhook payload + chain state.

### 6. Existing rispecs inform scope
`miadi-code/rispecs/pde-inquiry-routing.spec.md` (PROPOSED) defines Three-Universe inquiry flows — relevant to how milestone PDEs generate child decompositions.

## NORTH Workstream Dependency Graph (Revised)

```
N1: PDE Tree Infrastructure (miadi-code)
    ├── Port PdeTreeMetadata types
    ├── Update mcp-pde/storage.ts for tree format
    └── Add tree query functions

N2: Milestone Redis Layer (lib/)
    ├── Extend PdeStoredEvent with parentPdeId
    ├── Add milestone binding keys
    ├── Add chain lifecycle tracking
    └── Depends on: N1

N3: Milestone Detection in stc Handler
    ├── Extract milestone from webhook payload
    ├── Route to milestone subchart name
    ├── Pass chartName to chart API calls
    └── Depends on: nothing (can run parallel with N1/N2)

N4: Milestone Handler Replacement
    ├── Absorb milestone_issue_handler into stc pipeline
    ├── Init PDE root when milestone created
    ├── Store to Redis via pde-redis.ts
    └── Depends on: N2, N3

N5: Child PDE Attachment
    ├── When issue joins milestone, create child PDE
    ├── Link child to milestone root PDE
    └── Depends on: N1, N2, N4

N6: Rispec + Issue Creation
    ├── Write milestone-routing rispec
    ├── Create jgwill/Miadi issue
    └── Depends on: N1-N5
```

**Critical path:** N1 + N3 (parallel) → N2 → N4 → N5 → N6
