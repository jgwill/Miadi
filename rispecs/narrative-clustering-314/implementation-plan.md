# Implementation Plan — issue #314 narrative clustering

Traceability: jgwill/Miadi#314

## Ranking principle

1. Preserve traceability to raw events first.
2. Improve deterministic triage before semantic/embedding dependence.
3. Keep Python/TypeScript parity explicit for narrative routes.
4. Keep NCP changes upstream and contract-driven.

## Parity debt gate (before feature expansion)

The TS runtime currently leads several narrative surfaces. For #314 execution waves, treat parity debt closure as a prerequisite gate:
- close key naming and route-shape mismatches that block reproducible triage behavior,
- then expand clustering features on both runtimes through the shared contract artifact.

## Python / TypeScript parity rule (applied)

Every Python narrative-route recommendation below explicitly declares one parity decision:
- **Python first -> reverse parity required in TypeScript**
- **TypeScript first -> reverse parity required in Python**
- **Shared contract first**
- **Python parity only (intentional TS retirement)**

## 1) Immediate docs/spec changes (do now)

1. Complete issue workpack docs (this pass):
   - `rispecs/narrative-clustering-314/inventory.md`
   - `rispecs/narrative-clustering-314/triage-model.md`
   - `rispecs/narrative-clustering-314/ncp-decolonized-upgrade.md`
    - `rispecs/narrative-clustering-314/implementation-plan.md`
    - `rispecs/narrative-clustering-314/followup-report.md`
2. Define shared contract artifact in-repo:
   - `rispecs/narrative-clustering-314/contracts/narrative-bucket.contract.schema.json` (canonical JSON Schema for normalized event + bucket objects)
3. Keep app docs updates in the next wave (not part of this repair-only pass):
   - `app/docs/narrative-beats.md`
   - `app/docs/NARRATIVE_INTELLIGENCE.md`

Risk: low (docs-only).

## 2) Low-risk runtime changes (next execution wave)

### 2.1 Shared contract first (highest priority)

**Goal:** stop schema drift between TS and Python narrative surfaces.

Files:
- `mcp_server/src/types.ts`
- `app/api/narrative-bridge/analyze/route.ts`
- `app/api/narrative-bridge/create-beat/route.ts`
- `miadi_py/routes/narrative_bridge_create_beat.py`
- `miadi_py/routes/narrative_bridge_beats.py`

Action:
- Use `rispecs/narrative-clustering-314/contracts/narrative-bucket.contract.schema.json` as canonical contract.
- Generate/maintain TS and Python types from that schema as implementation artifacts.
- Add `bucket_id`/`bucket_refs` compatibility fields on beat metadata.

Parity decision:
- **Shared contract first** for both TS and Python.

### 2.2 Add deterministic bucket persistence layer

Files:
- TS first:
  - `app/api/narrative-bridge/analyze/route.ts`
  - `app/api/narrative-bridge/create-beat/route.ts`
  - `app/api/narrative-bridge/beats/route.ts`
- then parity:
  - `miadi_py/routes/narrative_bridge_create_beat.py`
  - `miadi_py/routes/narrative_bridge_beats.py`

Action:
- Persist `ncp:bucket:*` and review queue keys.
- Keep existing beat keys unchanged.
- Namespace decision for this phase is **fixed** to `ncp:*` (not provisional in this doc set).

Parity decision:
- **TypeScript first, then Python parity required**.

### 2.3 Route-level review state support

Files:
- `app/api/narrative-bridge/beats/route.ts`
- `miadi_py/routes/narrative_bridge_beats.py`
- `mcp_server/src/tools/narrative-bridge-tools.ts`

Action:
- Support filtering by `review_state` (`raw|suggested|review_needed|accepted|superseded|archived`).

Parity decision:
- **TypeScript first, then Python parity required**.

### 2.4 GitHub narrative integration alignment

Files:
- `miadi_py/routes/github_narrative_integration.py`
- TypeScript equivalent candidate(s) for parity:
  - `app/api/narrative-bridge/analyze/route.ts`
  - `app/api/narrative-performance/route.ts`

Action:
- Align template-generated narrative summaries with normalized bucket schema references.

Parity decision:
- **Python first -> reverse parity required in TypeScript** (or explicitly retire python-only template surface if TS is canonical; decision must be recorded before implementation).

### 2.5 Narrative performance key consistency

Files:
- `app/api/narrative-performance/route.ts`
- `miadi_py/routes/narrative_performance.py`
- `miadi_py/routes/narrative_performance_initialize.py`
- `miadi_py/routes/narrative_performance_transition.py`
- `miadi_py/routes/narrative_performance_settings.py`
- `miadi_py/routes/narrative_performance_status.py`

Action:
- Resolve key-prefix mismatch (`performance:<id>` vs `performance:session:<id>`) to prevent split session continuity.

Parity decision:
- **Shared contract first**.

## 3) Upstream NCP changes (parallel, not runtime-coupled)

Target upstream: `avadisabelle/holisticagnostic-narrative-context-protocol`.

Proposed artifacts:
1. Schema extension PR for accountability fields:
   - `provenance`, `consent_context`, `situated_voice`, `knowledge_system_refs`, `translation`, `review_authority`, `uncertainty`, `refusal`, `accountability_links`.
2. Validation fixtures and migration notes.
3. Compatibility guidance for consumers with strict legacy schema expectations.

Miadi file impacts after upstream acceptance:
- contract mapping layer in TS/Python narrative routes (no direct runtime logic moved to `lib/ncp`).

Parity decision:
- **Shared contract first** (for both TS and Python consumers).

## 4) Later ML/embedding experiments (after deterministic rollout)

1. Use existing cross-attention surfaces as optional enrichment, not primary triage:
   - `app/api/narrative-bridge/cross-attention/route.ts`
   - `lib/cross-attention-memory.ts`
2. Add semantic cluster suggestions only after deterministic buckets are stable.
3. Maintain human/agent review gates for low-confidence or sensitive narratives.

Parity decision:
- **TypeScript first, then Python parity only if the capability is promoted to parity scope** (otherwise document intentional divergence).

## Per-route parity declarations (Python narrative routes)

| Python route | Recommendation | Parity decision |
|---|---|---|
| `miadi_py/routes/narrative_bridge.py` | Keep endpoint contract in sync with TS root route metadata | Python first -> reverse parity required in TS (or shared contract extraction) |
| `miadi_py/routes/narrative_bridge_create_beat.py` | Add bucket references + review state support | Shared contract first |
| `miadi_py/routes/narrative_bridge_beats.py` | Add filter/query support for review state + bucket links | TypeScript first, then Python parity required |
| `miadi_py/routes/github_narrative_integration.py` | Align template outputs to normalized bucket/event shape | Python first -> reverse parity required in TS |
| `miadi_py/routes/narrative_performance.py` | Normalize session key strategy and carry bucket/beat refs | Shared contract first |
| `miadi_py/routes/narrative_performance_initialize.py` | Keep as Python auxiliary unless TS adds equivalent init route | Python parity only unless TS surface is introduced |
| `miadi_py/routes/narrative_performance_transition.py` | Keep as Python auxiliary unless TS adds equivalent transition route | Python parity only unless TS surface is introduced |
| `miadi_py/routes/narrative_performance_settings.py` | Keep as Python auxiliary unless TS adds equivalent settings route | Python parity only unless TS surface is introduced |
| `miadi_py/routes/narrative_performance_status.py` | Keep as Python auxiliary unless TS adds equivalent status route | Python parity only unless TS surface is introduced |

## Verification path

1. Contract tests for normalized event and bucket objects in TS + Python.
2. End-to-end webhook -> analyze -> bucket -> beat flow using sample payload fixtures.
3. Review-state transitions tested via API + MCP tool wrappers.
4. Manual check that raw payload references remain resolvable from bucket records.
