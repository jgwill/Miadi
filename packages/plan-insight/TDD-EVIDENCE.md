# Plan Insight 0.1.0 — Vertical TDD Evidence

Each behavior below is introduced by a focused test that first fails for the expected missing capability, followed by the smallest production implementation and a green rerun.

## Slice 1 — deterministic request preparation

- **Red:** `npm test` failed at TypeScript compile because `preparePlanInsight`, `PlanInsightInput`, and `PlanInsightError` did not exist (`src/index.ts is not a module`).
- **Green:** 2 tests pass after adding request validation and path-independent deterministic run/artifact IDs through `@miadi/hooks-core`'s `deriveIdempotencyKey`.
- **Invariant:** input remains immutable and caller provenance is preserved.

## Slice 2 — capability preflight

- **Red:** TypeScript failed because `runPlanInsight` did not exist.
- **Green:** 3 total tests pass after adding a preflight that reports every missing perspective/chart/trace/memory capability before invoking any capability.
- **Invariant:** absent infrastructure is an explicit typed failure, never a skipped or fabricated success.

## Slice 3 — injected orchestration and hooks-core ready event

- **Red:** the focused orchestration test reached `PlanInsightError: Plan Insight execution path is not implemented`.
- **Green:** 4 total tests pass after implementing ordered perspective → chart → trace → memory execution, deterministic artifact wrapping, and hooks-core-owned perspective-ready building, validation, and idempotency.
- **Invariant:** package code emits no generated narrative, chart, trace, or memory substitute; all values come from injected capabilities.

## Slice 4 — capability registry security

- **Red:** accessor registry test executed the perspective getter and returned the wrong `capability.missing` error; null registry escaped as raw `TypeError`.
- **Green:** 6 total tests pass after descriptor-based validation rejects accessors without invoking getters and reports null/non-object registries as typed missing-capability failures.
- **Invariant:** required capabilities are captured only from own data-property descriptors before orchestration begins.

## Slice 5 — truthful provider and output failures

- **Red:** chart provider exceptions escaped as raw errors, and a `null` chart output escaped as a raw property-access `TypeError`.
- **Green:** 8 total tests pass after stage-aware execution wraps provider errors as `capability.failed`, validates capability output contracts without invoking accessors, and stops all later stages.
- **Invariant:** a failed or malformed capability can never be reported as completed or silently skipped.

## Slice 6 — hooks-core perspective discovery

- **Red:** TypeScript failed because `discoverPlanInsightPerspectives` did not exist.
- **Green:** 10 total tests pass after delegating filesystem discovery to hooks-core and lifting records through hooks-core's ready-event builder, validator, and idempotency contract with deterministic event IDs.
- **Invariant:** Plan Insight does not duplicate sessiondata traversal or plan-review event rules.

## Slice 7 — canonical provenance isolation

- **Red:** a perspective capability mutated its context copy of the source session, plan path, source system, and prepared chart ID; the shared context made the package validate against forged provenance and fail inconsistently.
- **Green:** 11 total tests pass after giving every capability an isolated request/preparation snapshot while retaining canonical internal state for validation, deterministic artifact IDs, events, and results.
- **Invariant:** injected providers cannot rewrite the package's authoritative caller provenance or prepared IDs by mutating their context.

## Candidate release gates

- `npm test`: 11 passed, 0 failed.
- `npm run type-check`: passed.
- `npm run build`: passed.
- `npm pack --dry-run --json`: 15 files; README, LICENSE, package metadata, JavaScript, and declarations present; integrity `sha512-QBcrrDJLG2a3UxiyLd+OXNkNuazWgN3FI2bjLKWdDlzcueK/aAVV7ZKrJ2mmMjpRvSGpZzEheDDRa1BgQG0wsg==`.
- Clean temporary tarball install, without `NODE_PATH`: imported Plan Insight and registry dependencies, ran all four injected capabilities, and validated the hooks-core ready event (`PASS`).
