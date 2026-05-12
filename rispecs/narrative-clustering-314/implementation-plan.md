# Implementation Plan — issue #314 narrative clustering

Traceability: jgwill/Miadi#314

## Ranking principle

1. Preserve traceability to raw events first.
2. Improve deterministic triage before semantic/embedding dependence.
3. Keep Python/TypeScript parity explicit for narrative routes.
4. Keep NCP changes upstream and contract-driven.

## Python / TypeScript parity rule (applied)

Every Python narrative-route recommendation below explicitly declares one parity decision:
- **Python first -> reverse parity required in TypeScript**
- **Shared contract first**
- **Python parity only (intentional TS retirement)**

## 1) Immediate docs/spec changes (do now)

1. Complete issue workpack docs (this pass):
   - `/home/runner/work/Miadi/Miadi/rispecs/narrative-clustering-314/inventory.md`
   - `/home/runner/work/Miadi/Miadi/rispecs/narrative-clustering-314/triage-model.md`
   - `/home/runner/work/Miadi/Miadi/rispecs/narrative-clustering-314/ncp-decolonized-upgrade.md`
   - `/home/runner/work/Miadi/Miadi/rispecs/narrative-clustering-314/implementation-plan.md`
   - `/home/runner/work/Miadi/Miadi/rispecs/narrative-clustering-314/followup-report.md`
2. Add/refresh docs for clustering contract references:
   - `/home/runner/work/Miadi/Miadi/app/docs/narrative-beats.md` (bucket linkage section)
   - `/home/runner/work/Miadi/Miadi/app/docs/NARRATIVE_INTELLIGENCE.md` (normalized event + review states)

Risk: low (docs-only).

## 2) Low-risk runtime changes (next execution wave)

### 2.1 Shared contract first (highest priority)

**Goal:** stop schema drift between TS and Python narrative surfaces.

Files:
- `/home/runner/work/Miadi/Miadi/mcp_server/src/types.ts`
- `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/analyze/route.ts`
- `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/create-beat/route.ts`
- `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_bridge_create_beat.py`
- `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_bridge_beats.py`

Action:
- Introduce shared normalized event + bucket interfaces (local contract file or generated schema artifact).
- Add `bucket_id`/`bucket_refs` compatibility fields on beat metadata.

Parity decision:
- **Shared contract first** for both TS and Python.

### 2.2 Add deterministic bucket persistence layer

Files:
- TS first:
  - `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/analyze/route.ts`
  - `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/create-beat/route.ts`
  - `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/beats/route.ts`
- then parity:
  - `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_bridge_create_beat.py`
  - `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_bridge_beats.py`

Action:
- Persist `ncp:bucket:*` and review queue keys.
- Keep existing beat keys unchanged.

Parity decision:
- **TypeScript first, then Python parity required**.

### 2.3 Route-level review state support

Files:
- `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/beats/route.ts`
- `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_bridge_beats.py`
- `/home/runner/work/Miadi/Miadi/mcp_server/src/tools/narrative-bridge-tools.ts`

Action:
- Support filtering by `review_state` (`raw|suggested|review-needed|accepted|superseded|archived`).

Parity decision:
- **TypeScript first, then Python parity required**.

### 2.4 GitHub narrative integration alignment

Files:
- `/home/runner/work/Miadi/Miadi/miadi_py/routes/github_narrative_integration.py`
- TypeScript equivalent candidate(s) for parity:
  - `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/analyze/route.ts`
  - `/home/runner/work/Miadi/Miadi/app/api/narrative-performance/route.ts`

Action:
- Align template-generated narrative summaries with normalized bucket schema references.

Parity decision:
- **Python first -> reverse parity required in TypeScript** (or explicitly retire python-only template surface if TS is canonical; decision must be recorded before implementation).

### 2.5 Narrative performance key consistency

Files:
- `/home/runner/work/Miadi/Miadi/app/api/narrative-performance/route.ts`
- `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_performance.py`
- `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_performance_initialize.py`
- `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_performance_transition.py`
- `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_performance_settings.py`
- `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_performance_status.py`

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
   - `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/cross-attention/route.ts`
   - `/home/runner/work/Miadi/Miadi/lib/cross-attention-memory.ts`
2. Add semantic cluster suggestions only after deterministic buckets are stable.
3. Maintain human/agent review gates for low-confidence or sensitive narratives.

Parity decision:
- **TypeScript first, then Python parity only if the capability is promoted to parity scope** (otherwise document intentional divergence).

## Per-route parity declarations (Python narrative routes)

| Python route | Recommendation | Parity decision |
|---|---|---|
| `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_bridge.py` | Keep endpoint contract in sync with TS root route metadata | Python first -> reverse parity required in TS (or shared contract extraction) |
| `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_bridge_create_beat.py` | Add bucket references + review state support | Shared contract first |
| `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_bridge_beats.py` | Add filter/query support for review state + bucket links | TypeScript first, then Python parity required |
| `/home/runner/work/Miadi/Miadi/miadi_py/routes/github_narrative_integration.py` | Align template outputs to normalized bucket/event shape | Python first -> reverse parity required in TS |
| `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_performance.py` | Normalize session key strategy and carry bucket/beat refs | Shared contract first |
| `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_performance_initialize.py` | Keep as Python auxiliary unless TS adds equivalent init route | Python parity only unless TS surface is introduced |
| `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_performance_transition.py` | Keep as Python auxiliary unless TS adds equivalent transition route | Python parity only unless TS surface is introduced |
| `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_performance_settings.py` | Keep as Python auxiliary unless TS adds equivalent settings route | Python parity only unless TS surface is introduced |
| `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_performance_status.py` | Keep as Python auxiliary unless TS adds equivalent status route | Python parity only unless TS surface is introduced |

## Verification path

1. Contract tests for normalized event and bucket objects in TS + Python.
2. End-to-end webhook -> analyze -> bucket -> beat flow using sample payload fixtures.
3. Review-state transitions tested via API + MCP tool wrappers.
4. Manual check that raw payload references remain resolvable from bucket records.
