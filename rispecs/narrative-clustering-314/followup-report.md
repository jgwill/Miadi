# Follow-up Report — issue #314

Traceability: jgwill/Miadi#314

## Summary

- Branch / commit inspected: current cloud-agent checkout (`copilot/refactor-narrative-clustering`), scaffold baseline from `56090de` noted.
- Timebox / agent: Copilot cloud agent session (2026-05-12).
- Primary conclusion: Miadi already has a strong webhook->analysis->beat spine; this pass repairs contract contradictions so runtime work can proceed with a clear namespace, parity vocabulary, shared contract artifact, and first-touch accountability fields.

## Files inspected

### Runtime/API
- `app/api/narrative-bridge/route.ts`
- `app/api/narrative-bridge/analyze/route.ts`
- `app/api/narrative-bridge/create-beat/route.ts`
- `app/api/narrative-bridge/beats/route.ts`
- `app/api/narrative-bridge/get-position/route.ts`
- `app/api/narrative-bridge/reindex/route.ts`
- `app/api/narrative-bridge/cross-attention/route.ts`
- `app/api/narrative-performance/route.ts`
- `miadi_py/main.py`
- `miadi_py/routes/github_narrative_integration.py`
- `miadi_py/routes/narrative_bridge.py`
- `miadi_py/routes/narrative_bridge_beats.py`
- `miadi_py/routes/narrative_bridge_create_beat.py`
- `miadi_py/routes/narrative_performance.py`

### MCP/tools
- `mcp_server/src/tools/narrative-bridge-tools.ts`
- `mcp_server/src/tools/narrative-performance-tools.ts`
- `mcp_server/src/index.ts`
- `mcp_server/src/types.ts`

### Specs/docs
- `narrative-map.md`
- `rispecs/coaia-narrative-integration.spec.md`
- `rispecs/coaia-narrative-integration.kin.md`
- `rispecs/cross-attention-narrative-memory/00-cross-attention-narrative-memory.spec.md`
- `rispecs/skills/mcp/03-narrative-creation.spec.md`
- `rispecs/skills/mcp/05-github-narrative-bridge.spec.md`
- `app/docs/narrative-beats.md`

### Samples/webhooks
- `samples/issues/github:webhook:250702104207.json`
- `samples/push/github:webhook:250630200043.json`
- `samples/issues/` (full listing)
- `samples/push/` (full listing)

### Submodules/upstream
- `.gitmodules`
- `lib/ncp` (path present, no initialized content in this clone)
- `lib/coaia-narrative`

## Changes made

- File: `rispecs/narrative-clustering-314/inventory.md`
  - Why: Converted scaffold to concrete runtime/spec/sample/submodule inventory with storage conventions and boundary notes.
  - Relation to #314: Required output #1.

- File: `rispecs/narrative-clustering-314/triage-model.md`
  - Why: Defined incremental clustering model with normalized event shape, bucket schema, confidence/noise handling, review states, and GitHub/PDE routing.
  - Relation to #314: Required output #2.

- File: `rispecs/narrative-clustering-314/ncp-decolonized-upgrade.md`
  - Why: Added draft decolonized schema proposal with explicit fields, migration strategy, compatibility risks, and validation rules pending `lib/ncp` inspection.
  - Relation to #314: Required output #3.

- File: `rispecs/narrative-clustering-314/implementation-plan.md`
  - Why: Added ranked execution plan with exact target files and explicit Python/TypeScript parity decisions per narrative route.
  - Relation to #314: Required output #4.

- File: `rispecs/narrative-clustering-314/followup-report.md`
  - Why: Completed handoff summary/checklist for Iris.
  - Relation to #314: Required output #5.

- File: `rispecs/narrative-clustering-314/contracts/narrative-bucket.contract.schema.json`
  - Why: Selected concrete shared contract artifact (JSON Schema) to remove implementation-plan ambiguity.
  - Relation to #314: Contract seam repair before runtime implementation.

## Narrative clustering recommendation

- Proposed bucket model: deterministic-first `Narrative Bucket` layer linking raw events -> triage routing -> Story Beat/Form promotion.
- Data inputs: webhook samples, narrative bridge routes, MCP calls, issue/milestone/PDE refs, changed paths.
- Confidence/noise handling: explicit confidence formula + noise flags and reasons.
- Human/agent review loop: `raw -> suggested -> review_needed -> accepted/superseded -> archived`.
- GitHub/PDE routing implications: bucket carries label/milestone/PDE routing metadata before beat promotion.

## NCP decolonized upgrade recommendation

- Proposed upstream changes (draft): optional accountable schema blocks (`provenance`, `consent_context`, `situated_voice`, `knowledge_system_refs`, `translation`, `review_authority`, `uncertainty`, `refusal`, `accountability_links`).
- Miadi compatibility notes: keep runtime behavior local; consume NCP as schema authority via adapters/contracts.
- Migration risks: strict validators, duplicated metadata naming, over-collection of sensitive context.
- Validation ideas: schema fixtures + sensitivity/review lint rules.

## What remains uncertain

1. `lib/ncp` docs/files referenced in prompt are not present in this clone because submodule content is not initialized.
2. Final parity direction for Python-only narrative performance auxiliary routes (keep or mirror in TS) needs product decision.
3. Existing key mismatch between TS and Python narrative performance session storage needs explicit resolution plan owner.

## What Iris should verify tonight

1. Confirm whether to initialize/update `lib/ncp` in this branch before drafting upstream PR text.
2. Confirm parity decision for Python narrative-performance auxiliary routes (retain Python-only vs add TS counterparts vs retire one side).
3. Confirm preferred canonical key format for narrative performance sessions (`performance:<id>` vs `performance:session:<id>`) before runtime changes.
4. Validate implementation against the selected bucket namespace for phase 1 (`ncp:bucket:*`, `ncp:buckets:*`, `ncp:bucket:review:queue`).
5. Validate deterministic routing labels/milestone/PDE policy with current maintainer workflow, including label/state mapping (`review_needed` -> `bucket-review-needed`).

## UI/interaction survey starter (next wave)

Not part of this repair-only pass, but should be surveyed before wider rollout:
- `components/live-story-monitor/narrative-mirror.tsx` (display and interaction model for narrative artifacts)
- docs and route surfaces that present beat/bucket state to humans (`app/docs/narrative-beats.md`, narrative bridge endpoints consumed by UI)
- mismatch points where bucket review state, provenance, or consent fields are not yet visible for steward review.

## Suggested complementary issue threads for next agent wave

- Keep #314 as umbrella; add child execution issues only if splitting work helps throughput:
  1. `Define shared narrative bucket contract artifact generation and type synchronization`
  2. `Implement narrative bucket/session edge-case sequence fixtures (webhook + session lifecycle)`
  3. `Add narrative UI survey and review-state visibility requirements`

Copilot trigger note for the next wave:
- Require the implementation prompt to include all review annotations from this PR thread (contract seams, parity debt gate, accountability fields, and edge-case sequence coverage) before runtime code changes begin.
- Use this checklist seed when forming that prompt:
  - `rispecs/narrative-clustering-314/triage-model.md` (QMD ingest note, collaborator signal guidance, inquiry prompts)
  - `rispecs/narrative-clustering-314/implementation-plan.md` (parity debt gate and parity declarations)
  - `rispecs/narrative-clustering-314/contracts/narrative-bucket.contract.schema.json` (canonical contract + extension intents)
  - `tools/narrative-cluster-processing/README.md` (edge-case sequence follow-up note)

## Environment validation notes

Pre-change baseline checks were attempted but blocked by missing local dependencies in this environment:
- `npm run lint` -> `eslint: not found`
- `npm run test:quick` -> missing Python dependency `aiohttp`
- `python -m pytest tests -q` -> `pytest` not installed
