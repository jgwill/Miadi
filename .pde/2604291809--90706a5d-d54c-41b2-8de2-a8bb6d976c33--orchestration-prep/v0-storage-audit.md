# v0 Storage Audit — 2025-05-02

## Related PDEs
- Parent: `.pde/2605021130--1d3b9dec-0c8d-43dc-b477-f0a082b51bda` (Milestone-6 Optimal PDE Management)
- Prep: `.pde/2604291809--90706a5d-d54c-41b2-8de2-a8bb6d976c33--orchestration-prep`

## Action Stack Items Addressed
- [x] Audit current PDE implementation and usage patterns (partial — storage layer)
- [x] Map PDE file locations and integration points (storage: Redis, Neon)

## Scope
Review of PDE data storage layer (Redis, Neon) for alignment and obvious gaps.

## Fixes Applied

### 1. Webhook Indexing Gap (Critical for #281)
**File:** `app/api/pde/webhook/route.ts`
**Issue:** Webhook-created PDEs were stored in Redis but NOT added to `pde:index:timestamp`, making them invisible to `listPdeDecompositions`.
**Fix:** Added `redis.zadd("pde:index:timestamp", ...)` after storing the PDE.

### 2. Type Alignment
**File:** `lib/pde-types.ts`
**Issue:** Missing `DecompositionOptions` interface that exists in MCP types.
**Fix:** Added `DecompositionOptions` interface and `DEFAULT_OPTIONS` constant.

### 3. Neon Row Mapping
**File:** `lib/pde-neon.ts`
**Issue:** `MilestoneChainRow` and `rowToChain()` were missing `closed_at` and `gh_milestone_created_at` columns that Redis returns.
**Fix:** Extended the row interface and mapping function.

### 4. Neon Status Update
**File:** `lib/pde-neon.ts`
**Issue:** `updateMilestoneChainStatus` did not set `closed_at` when transitioning to "closed" or "archived", unlike Redis behavior.
**Fix:** Added conditional logic to set `closed_at = COALESCE(closed_at, NOW())` for those statuses.

## Remaining Items (Outside v0 Domain)

### UI Contract (from local model notes)
> "Normalize in a new lib/pde-view-model.ts adapter or change API responses."

Not my domain. Recommend the adapter approach — keep canonical storage stable, let UI consume a clean view model.

### Workbench Depth
> "Live list/detail first; actions can follow after the display path works."

Agreed. Storage layer now supports listing webhook PDEs. UI work is separate.

### Model Control Env Names
> "MIADI_MIACO_ROOT_*, MIADI_MIACO_CHILD_*, MIADI_MIACO_STEER_*"

Not storage-related. Deferred.

## Verification Checklist

- [ ] Deploy and confirm webhook PDEs appear in `/pde` list
- [ ] Verify Neon `closed_at` is set when chain status transitions
- [ ] Confirm Redis and Neon return identical `MilestoneChain` shapes
