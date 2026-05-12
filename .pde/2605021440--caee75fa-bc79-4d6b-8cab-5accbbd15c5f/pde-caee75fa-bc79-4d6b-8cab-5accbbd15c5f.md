# Prompt Decomposition

> Engine: **claude** (sonnet)

> Parent PDE: 1d3b9dec-0c8d-43dc-b477-f0a082b51bda

## Four Directions

### 🌅 EAST — Vision

- Understand meta.json v2 schema requirements and session lineage invariants [90%]
- Envision PDE tree navigation as ceremony-aware abstraction [85%] _(implicit)_
- Clarify Engineer/Ceremony/Story perspective composition from harvested artifacts [80%]
- Understand fanout/strand-split compatibility requirements [75%] _(implicit)_

### 🔥 SOUTH — Analysis

- Audit all .pde/*/meta.json files for current field usage and drift [95%]
- Analyze MiaCO v0.8.8 contract and session lineage requirements [85%]
- Research medicine-wheel-narrative-engine API for perspective composition [80%] _(implicit)_
- Investigate existing Redis schema patterns in Miadi [85%] _(implicit)_
- Study pde-orchestration-ceremony.rispec.md for ceremony composition patterns [80%]

### 🌊 WEST — Validation

- Validate tree-reader against real PDEs from .pde/2604291809--orchestration-prep/ [90%]
- Test session lineage validation with broken lineage scenarios [85%]
- Test consume route with simple and multi-child trees [85%]
- Validate Redis persistence and retrieval of consumed-tree records [80%]
- Test backward compatibility of v1 to v2 migration [85%]
- Validate milestone closure hook triggers mino gist export [75%]

### ❄️ NORTH — Action

- Define Zod schema for meta.json v2 with all required fields [90%]
- Implement tree-reader core functions: readTree, validateSessionLineage, walkTree, harvestArtifacts [90%]
- Build consume route POST endpoint with full orchestration flow [90%]
- Implement Redis schema and persistence layer for consumed trees [85%]
- Integrate medicine-wheel-narrative-engine for ceremony composition [80%]
- Write rispecs for schema, tree-reader, and consume route [90%]
- Migrate existing v1 PDEs to v2 schema [85%]
- Implement milestone closure hook for auto-consume and gist export [80%]

## Original Prompt

> Issue jgwill/Miadi#285: Implement PDE Management Optimization (Phase 1-3)
> 
> ## Context
> 
> MiaCO v0.8.8 now delivers the foundation contract: raw inquiry artifacts + hardened meta.json session lineage (jgwill/mia-code#45). This unblocks Miadi's optimal PDE management to ship in three phases without waiting for fanout or strand-split expansions.
> 
> **Upstream Blocker**: jgwill/mia-code#45 (completed 2026-05-02)  
> **Related Specs**: 
> - `/src/mia-code/.pde/2605010927--27c5fcb3-caf0-41d8-b760-964e4b86d9fd/miaco-miadi-manifest-lineage-contract.md`
> - `rispecs/pde-orchestration-ceremony.rispec.md`
> 
> ---
> 
> ## Desired Outcome
> 
> Miadi reads and orchestrates any PDE tree launched by decomposition, validates session lineage continuity, harvests artifacts from MiaCO execution, composes ceremony perspectives (Engineer/Ceremony/Story views), and persists consumed-tree records to Redis. Milestone closure generates complete narrative artifact chain (mino gist + ceremony report). System is implementation-sufficient that future fanout/strand-split plug into same reader without refactor.
> 
> ---
> 
> ## Structural Tension
> 
> **Current Reality**: 
> - PDE artifacts scattered across \`.pde/*\` folders
> - No validation that session lineage persists across children
> - No automated tree-walking or artifact harvesting
> - Ceremony composition is manual
> - Redis schema for consumed trees undefined
> 
> **Desired State**: 
> - Tree-reader abstracts all PDE tree navigation
> - Session lineage validated at consumption time
> - Artifacts harvested automatically from all children
> - Ceremony perspectives composed via medicine-wheel integration
> - Consumed-tree records persisted with full lineage chain
> - Milestone closure triggers mino gist export
> 
> **Natural Progression**: Schema definition → tree-reader abstraction → consume route orchestration.
> 
> ---
> 
> ## Action Steps
> 
> ### Phase 1: PDE Metadata Schema & Audit
> 
> 1. **Audit Current State** — Glob \`.pde/*/meta.json\`, analyze fields, document drift. Output: \`docs/pde-current-state-audit.md\`
> 2. **Define Meta.json v2 Schema** — Zod schema with: \`pde_id\`, \`session_id\`, \`root_pde_id\`, \`parent_pde_id\`, \`children[]\`, \`status\`, \`artifact_paths\`. Enforce: session_id == root_session_id.
> 3. **Backward Compatibility** — Migrate v1 PDEs to v2. Test with real PDEs from \`.pde/2604291809--orchestration-prep/\`.
> 4. **Rispec Documentation** — \`rispecs/pde/pde-meta-schema.rispec.md\` with schema, types, examples, lineage invariant.
> 5. **Land**: \`types/pde.ts\`, \`lib/pde/audit-current-state.ts\`, \`lib/pde/migrate-schema.ts\`, audit report, rispec
> 
> ---
> 
> ### Phase 2: PDE Tree-Reader Library
> 
> 1. **Build Core** — \`lib/pde/tree-reader.ts\`: \`readTree(rootUuid)\`, \`validateSessionLineage(tree)\`, \`walkTree()\`, \`harvestArtifacts()\`. Error handling: 404, 422, 400.
> 2. **Tests & Fixtures** — Simple/nested trees, broken lineage, missing artifacts. Test against real PDEs.
> 3. **Rispec Documentation** — \`rispecs/pde/pde-tree-reader.rispec.md\` with interface, usage, fanout compatibility.
> 4. **Land**: \`lib/pde/tree-reader.ts\`, \`tests/pde-tree-reader.test.ts\`, rispec
> 
> ---
> 
> ### Phase 3: Consume Route & Ceremony Composition
> 
> 1. **Build Consume Route** — \`app/api/pde/consume/route.ts\` POST endpoint. Flow: validate tree → harvest artifacts → medicine-wheel compose → generate context JSON/MD → persist Redis → return perspectives.
> 2. **Redis Schema** — \`lib/pde/redis-schema.ts\`: key \`pde:consumed:<root_session_id>\`, value with lineage, artifacts, perspectives, gist URL.
> 3. **Medicine-Wheel Integration** — Use \`medicine-wheel-narrative-engine\` to compose Engineer/Ceremony/Story views.
> 4. **Milestone Closure Hook** — Auto-trigger consume + mino gist export on milestone close.
> 5. **Tests** — Simple/multi-child trees, errors, Redis, perspectives, milestone closure.
> 6. **Rispec Documentation** — \`rispecs/pde/pde-consume-route.rispec.md\`.
> 7. **Land**: endpoint, Redis schema, tests, rispec
> 
> ---
> 
> ## Acceptance Criteria
> 
> ✅ **Phase 1**: Schema defined, audit complete, migration tested, rispec written  
> ✅ **Phase 2**: Tree-reader reads arbitrary trees, validates lineage, harvests a…(truncated)

## Primary Intent

**Action:** implement
**Target:** PDE Management Optimization across three phased deliverables (schema, tree-reader, consume route)
**Urgency:** session
**Confidence:** 95%

## Secondary Intents

1. **audit** — current .pde/*/meta.json state and field drift _(explicit)_
2. **define** — meta.json v2 schema with session lineage invariants _(explicit)_
   - depends on: audit current .pde/*/meta.json state
3. **migrate** — v1 PDE artifacts to v2 schema with backward compatibility _(explicit)_
   - depends on: define meta.json v2 schema
4. **build** — tree-reader library for PDE navigation and artifact harvesting _(explicit)_
   - depends on: migrate v1 PDEs to v2
5. **validate** — session lineage continuity across PDE tree _(explicit)_
   - depends on: build tree-reader library
6. **implement** — consume route with medicine-wheel ceremony composition _(explicit)_
   - depends on: validate session lineage continuity
7. **persist** — consumed-tree records to Redis with full lineage chain _(explicit)_
   - depends on: implement consume route
8. **integrate** — medicine-wheel-narrative-engine for perspective composition _(implicit)_
   - depends on: implement consume route
9. **test** — tree-reader against real PDEs and broken lineage scenarios _(explicit)_
   - depends on: build tree-reader library
10. **test** — consume route with multi-child trees and Redis persistence _(explicit)_
   - depends on: implement consume route
11. **document** — rispecs for schema, tree-reader, and consume route _(explicit)_
   - depends on: implement consume route
12. **hook** — milestone closure to auto-trigger consume + mino gist export _(explicit)_
   - depends on: persist consumed-tree records to Redis

## Context Requirements

### Files Needed
- .pde/*/meta.json
- .pde/2604291809--orchestration-prep/*
- rispecs/pde-orchestration-ceremony.rispec.md
- /src/mia-code/.pde/2605010927--27c5fcb3-caf0-41d8-b760-964e4b86d9fd/miaco-miadi-manifest-lineage-contract.md
- types/pde.ts
- lib/pde/*
- app/api/pde/consume/route.ts
- lib/redis-schema.ts
- package.json

### Tools Required
- Glob
- Read
- Write
- Edit
- Bash

### Assumptions
- MiaCO v0.8.8 delivers raw inquiry artifacts + hardened meta.json session lineage
- jgwill/mia-code#45 is completed and unblocks this work
- medicine-wheel-narrative-engine package is available for integration
- Redis is configured and accessible for consumed-tree persistence
- Existing .pde/* folders contain v1 meta.json that can be migrated
- Mino gist export mechanism already exists and can be triggered
- Future fanout/strand-split will plug into same reader without refactor

## Expected Outputs

### Artifacts
- docs/pde-current-state-audit.md
- types/pde.ts
- lib/pde/audit-current-state.ts
- lib/pde/migrate-schema.ts
- lib/pde/tree-reader.ts
- lib/pde/redis-schema.ts
- app/api/pde/consume/route.ts
- tests/pde-tree-reader.test.ts
- tests/pde-consume-route.test.ts
- rispecs/pde/pde-meta-schema.rispec.md
- rispecs/pde/pde-tree-reader.rispec.md
- rispecs/pde/pde-consume-route.rispec.md

### Updates
- lib/pde/*
- .pde/*/meta.json
- rispecs/README.md

### Communications
- Phase completion status updates to milestone-6 thread
- Rispec documentation for each phase
- Test coverage report

## Action Stack

- [ ] Audit current .pde/*/meta.json state and document field drift
- [ ] Define Zod schema for meta.json v2 with session lineage fields (depends on: Audit current .pde/*/meta.json state)
- [ ] Write rispec for meta.json v2 schema with lineage invariant (depends on: Define Zod schema for meta.json v2)
- [ ] Implement v1 to v2 migration utility (depends on: Define Zod schema for meta.json v2)
- [ ] Test migration against real PDEs from orchestration-prep (depends on: Implement v1 to v2 migration utility)
- [ ] Implement tree-reader core: readTree, validateSessionLineage, walkTree, harvestArtifacts (depends on: Test migration against real PDEs)
- [ ] Write tests for tree-reader with simple/nested trees and broken lineage (depends on: Implement tree-reader core)
- [ ] Write rispec for tree-reader with interface and fanout compatibility (depends on: Implement tree-reader core)
- [ ] Define Redis schema for consumed-tree records (depends on: Write rispec for tree-reader)
- [ ] Research medicine-wheel-narrative-engine API (depends on: Define Redis schema)
- [ ] Implement consume route POST endpoint with tree validation (depends on: Research medicine-wheel-narrative-engine API)
- [ ] Integrate medicine-wheel ceremony composition into consume route (depends on: Implement consume route POST endpoint)
- [ ] Implement Redis persistence layer for consumed trees (depends on: Integrate medicine-wheel ceremony composition)
- [ ] Write tests for consume route with multi-child trees and Redis (depends on: Implement Redis persistence layer)
- [ ] Write rispec for consume route with orchestration flow (depends on: Write tests for consume route)
- [ ] Implement milestone closure hook for auto-consume and mino gist export (depends on: Write rispec for consume route)
- [ ] Validate milestone closure hook triggers correctly (depends on: Implement milestone closure hook)

## Ambiguity Flags — Resolved

- **Missing/Malformed meta.json During Migration**
  - ✅ **Decision**: Fail loudly with detailed error log. Skip only if explicitly flagged. Never silently create defaults.
  - **Why**: Session lineage validation requires complete lineage chains. Partial migrations corrupt provenance.

- **Tree-Reader Caching**
  - ✅ **Decision**: Always read fresh from disk. No caching.
  - **Why**: PDE tree state changes during execution (status updates, artifact completion). Cache staleness = validation errors. Freshness > performance for this domain.

- **Ceremony Perspectives Format**
  - ✅ **Decision**: Return as JSON object with three markdown fields:
    ```json
    {
      "perspectives": {
        "engineer": "## Engineer View\n...",
        "ceremony": "## Ceremony View\n...",
        "story": "## Story View\n..."
      }
    }
    ```
  - Each view is medicine-wheel-composed markdown. Consume route returns as JSON; caller renders/exports as needed.

- **Milestone Closure Trigger**
  - ✅ **Decision**: GitHub webhook on `issues` event with action `closed`. Filter by milestone == target milestone.
  - **Why**: No manual trigger needed; ceremony closure is automatic. Webhook is standard GitHub integration.

- **Mino Gist Export Failure Handling**
  - ✅ **Decision**: Consume succeeds (Redis persisted), gist export failure is logged but non-blocking. Return `minoGistUrl: null` if export fails.
  - **Why**: Consumed-tree record is valuable independently. Gist export is best-effort enhancement, not prerequisite. User can retry export manually via separate endpoint if needed.
