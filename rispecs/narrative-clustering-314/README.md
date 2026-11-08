# Issue #314 Narrative Clustering Workpack

Traceability: jgwill/Miadi#314
Branch context: feat/miadi-unified-agent-nexus
Primary steward for follow-up: Iris, Hermes-agent

## Purpose

This folder is the landing zone for cloud-agent work on narrative clustering, narrative triage, webhook-derived narrative artifacts, and the Miadi-facing evolution of the Narrative Context Protocol submodule.

The goal is not only to summarize the current narrative mechanisms. The goal is to make Miadi's narrative architecture easier to inspect, cluster, route, refactor, and extend without collapsing runtime concerns, product concerns, and upstream schema authority into the same layer.

## Requested organization

Please keep all issue #314 artifacts under this folder unless a code/spec change clearly belongs elsewhere.

Preferred files:

- `inventory.md` — map current narrative-related code, specs, docs, webhook flows, samples, and storage conventions.
- `triage-model.md` — proposed narrative clustering / triage model: data inputs, bucket schema, routing, labels, confidence, human review points.
- `ncp-decolonized-upgrade.md` — upstream-ready recommendation for `avadisabelle/holisticagnostic-narrative-context-protocol` / `lib/ncp`, including decolonized schema changes and Miadi compatibility notes.
- `implementation-plan.md` — ranked, scoped changes for Miadi, with exact target files and issue references.
- `followup-report.md` — final handoff summary for Iris to review tonight.

Companion skills for the cloud agent:

- `skills/creative/miadi-narrative-clustering-314/SKILL.md` — issue-specific narrative/chronicle guidance.
- `skills/software-development/miadi-python-typescript-parity-rise/SKILL.md` — Python/TypeScript parity and RISE boundary guidance.

If code changes are made outside this folder, cite them from `implementation-plan.md` and `followup-report.md`.

## Initial anchors to inspect

Narrative/NCP/spec anchors:

- `narrative-map.md`
- `lib/ncp/docs/narrative-context-protocol-schema.md`
- `lib/ncp/docs/terminology/02.appreciations-of-narrative.md`
- `lib/ncp/docs/terminology/03.narrative-functions.md`
- `lib/ncp/__llms/llms-narrative-remixing.txt`
- `rispecs/coaia-narrative-integration/coaia-narrative-integration.spec.md`
- `rispecs/coaia-narrative-integration/coaia-narrative-integration.kin.md`
- `rispecs/cross-attention-narrative-memory/00-cross-attention-narrative-memory.spec.md`
- `rispecs/skills/mcp/03-narrative-creation.spec.md`
- `rispecs/skills/mcp/05-github-narrative-bridge.spec.md`

Runtime/API/UI anchors:

- `miadi_py/routes/github_narrative_integration.py`
- `miadi_py/routes/narrative_bridge.py`
- `miadi_py/routes/narrative_bridge_beats.py`
- `miadi_py/routes/narrative_bridge_create_beat.py`
- `miadi_py/routes/narrative_performance.py`
- `mcp_server/src/tools/narrative-bridge-tools.ts`
- `mcp_server/src/tools/narrative-performance-tools.ts`
- `app/docs/narrative-beats.md`
- `components/live-story-monitor/narrative-mirror.tsx`

Webhook/sample anchors:

- `samples/issues/`
- `samples/push/`
- `.github-hooks/` if present in the checkout
- `.coaia/` if present in the checkout

Submodule anchors:

- `lib/ncp` -> `git@github.com:avadisabelle/holisticagnostic-narrative-context-protocol.git`
- `lib/coaia-narrative` -> `git@github.com:avadisabelle/coaia-narrative.git`

## Guardrails

- Keep issue traceability in commits: reference `#314` in every commit subject or body.
- Do not make `lib/ncp` a hidden runtime dependency. Treat it as upstream schema authority unless the plan explicitly changes that boundary.
- Separate recommendations from implementation. If a change belongs upstream in `lib/ncp`, write the upstream-ready recommendation even if the submodule pointer is not advanced yet.
- For decolonized schema evolution, avoid decorative language only. Name concrete schema fields, migration paths, validation rules, and compatibility risks.
- Preserve Miadi's two-eyed seeing: structure + story, precision + meaning.
