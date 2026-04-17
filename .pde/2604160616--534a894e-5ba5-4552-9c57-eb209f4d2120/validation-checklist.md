# WEST Validation Checklist

> **Phase:** 4 — WEST Validation
> **Date:** 2026-04-16
> **Status:** ✅ Validated with revisions

---

## Rubber-Duck Critique Integration

### Adopted (4 blocking, 2 non-blocking)

| # | Finding | Resolution |
|---|---------|------------|
| 1 | N1/N4 misaligned — miadi-code parity vs miaco for roots | **Defer N1**. Phase 1 uses `miaco decompose run` for milestone roots. miadi-code parity is a separate milestone. |
| 2 | Redis model missing idempotency/concurrency | Add `SETNX` guard per `{repo}:{milestone}`. Get-or-create pattern for root PDEs. Idempotent chart init. |
| 3 | Lifecycle state machine too linear | Split: chain status (`initialized → ready → active → closed`) + counters (`child_count`, `last_child_attached_at`). `child-attached` is an event, not a state. |
| 4 | Event coverage incomplete | Define behavior for: `milestoned`, `opened` (with milestone), `demilestoned`, `edited` (milestone changed). |
| 5 | No title in chart name | Confirmed: `milestone-{number}-{owner}-{repo}`. Stable, collision-safe. |
| 6 | Recursion guard needs event-scoped keys | Guard key: `{event_type}:{repo}:{issue_number}:{milestone_number}`. Don't let shared guard suppress legit work. |

### Rejected or Deferred

| Finding | Reason |
|---------|--------|
| Full milestone_issue_handler absorption into stc | Critique confirms keeping them separate — stc owns chart routing, handler owns PDE priming. Correct as revised. |

---

## Event Matrix

| Webhook Event | Action | Chart Routing | PDE Priming |
|---|---|---|---|
| `issues.opened` with milestone | Route to milestone subchart | ✅ stc handler | ✅ milestone_issue_handler (create child PDE) |
| `issues.milestoned` | Route to milestone subchart | ✅ stc handler | ✅ milestone_issue_handler (create child PDE) |
| `issues.demilestoned` | Route back to repo-wide chart | ✅ stc handler (no milestone → default chart) | ⚠️ Mark child PDE as detached (don't delete) |
| `issues.edited` (milestone changed) | Re-route to new milestone subchart | ✅ stc handler (new milestone → new chart name) | ⚠️ Move child PDE to new parent (or create new, detach old) |
| `issues.opened` without milestone | Use default repo chart | ✅ stc handler (existing behavior) | ❌ No PDE work |
| `milestones.created` | Initialize milestone root PDE | ❌ No chart yet (no issues) | ✅ milestone_issue_handler (create root PDE, init subchart) |
| `milestones.closed` | Update chain status to closed | ❌ Don't remove chart | ✅ milestone_issue_handler (close chain) |

---

## Readiness Checklist

### Terminology
- [x] RISE used correctly (Reverse-engineer → Intent-extract → Specify → Export)
- [x] "Structural tension" not "bridging gaps"
- [x] PDE Four Directions ≠ Medicine Wheel directions
- [x] No improvised acronyms

### File Paths
- [x] Hook changes in `/src/Miadi/.github-hooks/`
- [x] Type changes in `/src/Miadi/lib/pde-types.ts`
- [x] Redis changes in `/src/Miadi/lib/pde-redis.ts`
- [x] Chart manager unchanged (already supports `chartName`)
- [x] `miadi-code/` deferred to later milestone

### Seed vs Descendant
- [x] Seed PDE (`96e06066`) holds coordination only
- [x] Descendant PDE (`534a894e`) holds implementation research
- [x] No implementation design duplicated in seed

### Scope Guard
- [x] Langfuse deferred
- [x] Postgres deferred
- [x] miadi-code tree parity deferred (N1)
- [x] Session reuse sophistication deferred
- [x] Core scope: N2 (Redis) + N3 (chart routing) + N4 (root PDE) + N5 (child attach) + N6 (rispec/issue)

---

## Revised NORTH Execution Order

```
Step 0: Define event matrix + idempotency rules ← THIS DOCUMENT

Step 1: N2 — Redis Milestone Layer
  ├── Extend PdeStoredEvent type
  ├── Add milestone Redis key helpers
  ├── Add SETNX-based get-or-create
  └── Files: lib/pde-types.ts, lib/pde-redis.ts

Step 2: N3 — Chart Routing in stc Handler
  ├── Extract milestone from webhook payload
  ├── Compute chartName
  ├── Pass to chart API calls
  └── Files: .github-hooks/stc

Step 3: N4 — Milestone Root PDE Creation
  ├── Rewrite milestone_issue_handler
  ├── Use workspace-resolver
  ├── Call miaco for root PDE decomposition
  ├── Store root in Redis via pde-redis.ts
  ├── Init milestone subchart
  └── Files: .github-hooks/milestone_issue_handler

Step 4: N5 — Child PDE Attachment
  ├── On issues.milestoned, look up milestone root
  ├── Create child PDE linked to root
  ├── Update chain counters
  └── Files: .github-hooks/milestone_issue_handler (child path)

Step 5: N6 — Rispec + Issue
  ├── Write milestone-routing.rispec.md
  ├── Create jgwill/Miadi issue
  └── Files: rispecs/, GitHub API
```

**Critical path:** Step 1 → Step 3 → Step 4 → Step 5 (Steps 1+2 can parallel)

---

*🧠 WEST validation complete — ready for NORTH*
