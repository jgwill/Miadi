# Follow-up Report — issue #314

Traceability: jgwill/Miadi#314

## Summary

- Branch / commit inspected: current cloud-agent checkout (`copilot/refactor-narrative-clustering`), scaffold baseline from `56090de` noted.
- Timebox / agent: Copilot cloud agent session (2026-05-12).
- Primary conclusion: Miadi already has a strong webhook->analysis->beat spine, but needs a deterministic narrative bucket layer plus explicit review/accountability fields and clearer Python/TypeScript contract parity.

## Files inspected

### Runtime/API
- `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/route.ts`
- `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/analyze/route.ts`
- `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/create-beat/route.ts`
- `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/beats/route.ts`
- `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/get-position/route.ts`
- `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/reindex/route.ts`
- `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/cross-attention/route.ts`
- `/home/runner/work/Miadi/Miadi/app/api/narrative-performance/route.ts`
- `/home/runner/work/Miadi/Miadi/miadi_py/main.py`
- `/home/runner/work/Miadi/Miadi/miadi_py/routes/github_narrative_integration.py`
- `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_bridge.py`
- `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_bridge_beats.py`
- `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_bridge_create_beat.py`
- `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_performance.py`

### MCP/tools
- `/home/runner/work/Miadi/Miadi/mcp_server/src/tools/narrative-bridge-tools.ts`
- `/home/runner/work/Miadi/Miadi/mcp_server/src/tools/narrative-performance-tools.ts`
- `/home/runner/work/Miadi/Miadi/mcp_server/src/index.ts`
- `/home/runner/work/Miadi/Miadi/mcp_server/src/types.ts`

### Specs/docs
- `/home/runner/work/Miadi/Miadi/narrative-map.md`
- `/home/runner/work/Miadi/Miadi/rispecs/coaia-narrative-integration/coaia-narrative-integration.spec.md`
- `/home/runner/work/Miadi/Miadi/rispecs/coaia-narrative-integration/coaia-narrative-integration.kin.md`
- `/home/runner/work/Miadi/Miadi/rispecs/cross-attention-narrative-memory/00-cross-attention-narrative-memory.spec.md`
- `/home/runner/work/Miadi/Miadi/rispecs/skills/mcp/03-narrative-creation.spec.md`
- `/home/runner/work/Miadi/Miadi/rispecs/skills/mcp/05-github-narrative-bridge.spec.md`
- `/home/runner/work/Miadi/Miadi/app/docs/narrative-beats.md`

### Samples/webhooks
- `/home/runner/work/Miadi/Miadi/samples/issues/github:webhook:250702104207.json`
- `/home/runner/work/Miadi/Miadi/samples/push/github:webhook:250630200043.json`
- `/home/runner/work/Miadi/Miadi/samples/issues/` (full listing)
- `/home/runner/work/Miadi/Miadi/samples/push/` (full listing)

### Submodules/upstream
- `/home/runner/work/Miadi/Miadi/.gitmodules`
- `/home/runner/work/Miadi/Miadi/lib/ncp` (path present, no initialized content in this clone)
- `/home/runner/work/Miadi/Miadi/lib/coaia-narrative`

## Changes made

- File: `/home/runner/work/Miadi/Miadi/rispecs/narrative-clustering-314/inventory.md`
  - Why: Converted scaffold to concrete runtime/spec/sample/submodule inventory with storage conventions and boundary notes.
  - Relation to #314: Required output #1.

- File: `/home/runner/work/Miadi/Miadi/rispecs/narrative-clustering-314/triage-model.md`
  - Why: Defined incremental clustering model with normalized event shape, bucket schema, confidence/noise handling, review states, and GitHub/PDE routing.
  - Relation to #314: Required output #2.

- File: `/home/runner/work/Miadi/Miadi/rispecs/narrative-clustering-314/ncp-decolonized-upgrade.md`
  - Why: Added upstream-ready decolonized schema proposal with explicit fields, migration strategy, compatibility risks, and validation rules.
  - Relation to #314: Required output #3.

- File: `/home/runner/work/Miadi/Miadi/rispecs/narrative-clustering-314/implementation-plan.md`
  - Why: Added ranked execution plan with exact target files and explicit Python/TypeScript parity decisions per narrative route.
  - Relation to #314: Required output #4.

- File: `/home/runner/work/Miadi/Miadi/rispecs/narrative-clustering-314/followup-report.md`
  - Why: Completed handoff summary/checklist for Iris.
  - Relation to #314: Required output #5.

## Narrative clustering recommendation

- Proposed bucket model: deterministic-first `Narrative Bucket` layer linking raw events -> triage routing -> Story Beat/Form promotion.
- Data inputs: webhook samples, narrative bridge routes, MCP calls, issue/milestone/PDE refs, changed paths.
- Confidence/noise handling: explicit confidence formula + noise flags and reasons.
- Human/agent review loop: `raw -> suggested -> review-needed -> accepted/superseded -> archived`.
- GitHub/PDE routing implications: bucket carries label/milestone/PDE routing metadata before beat promotion.

## NCP decolonized upgrade recommendation

- Proposed upstream changes: optional accountable schema blocks (`provenance`, `consent_context`, `situated_voice`, `knowledge_system_refs`, `translation`, `review_authority`, `uncertainty`, `refusal`, `accountability_links`).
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
4. Confirm whether bucket keys should stay under `ncp:*` namespace or get a dedicated namespace.
5. Validate deterministic routing labels/milestone/PDE policy with current maintainer workflow.

## Environment validation notes

Pre-change baseline checks were attempted but blocked by missing local dependencies in this environment:
- `npm run lint` -> `eslint: not found`
- `npm run test:quick` -> missing Python dependency `aiohttp`
- `python -m pytest tests -q` -> `pytest` not installed
