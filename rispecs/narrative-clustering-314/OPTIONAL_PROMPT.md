# Optional Prompt — upgraded for issue #314

You are running on a consolidated Miadi branch for `jgwill/Miadi#314` (`narrative clustering`). Your task is to review Miadi's current narrative-related mechanisms and produce an issue-grounded recommendation set that Iris can follow up on tonight.

Work in `/usr/local/src/miadi-integrated-nexus` unless your cloud environment maps the repo elsewhere. Keep your issue #314 artifacts under:

`rispecs/narrative-clustering-314/`

## Mission

Review how Miadi currently creates, stores, routes, displays, and reasons about narrative from webhook events, GitHub issues/pushes, STC/COAIA materials, MCP tools, narrative bridge routes, performance routes, Miadi Chronicle-style artifacts, and the Narrative Context Protocol submodule. Then propose a more evolved mechanism for narrative clustering as a form of triage and story enrichment: one that can turn fragments into meaningful narrative buckets, Story Forms, and Story Beats while still preserving traceability to raw events and human intent.

## Required outputs

Create or update these files:

1. `rispecs/narrative-clustering-314/inventory.md`
   - Map all relevant narrative files, routes, tools, docs, specs, sample payloads, and storage conventions.
   - Distinguish live runtime code, specs, historical attempts, samples, and upstream/submodule references.

2. `rispecs/narrative-clustering-314/triage-model.md`
   - Propose the narrative clustering / triage model.
   - Include inputs, normalized event shape, semantic features, bucket fields, confidence/noise handling, manual review states, GitHub label/milestone routing, and how this relates to Miadi issue/PDE orchestration.
   - Prefer an incremental design that can work before embeddings are perfect: deterministic metadata first, semantic grouping second, human/agent review third.

3. `rispecs/narrative-clustering-314/ncp-decolonized-upgrade.md`
   - Recommend an upstream-ready evolution for `avadisabelle/holisticagnostic-narrative-context-protocol` as vendored in `lib/ncp`.
   - Focus on a decolonized version that makes the schema more Miadi-capable: plural epistemologies, provenance/consent, relational accountability, situated voice, community/review authority, translation between story systems, and refusal/uncertainty fields.
   - Be concrete: proposed fields, migration notes, compatibility risks, validation ideas, and what should remain outside runtime imports.

4. `rispecs/narrative-clustering-314/implementation-plan.md`
   - Ranked recommendations with exact files to change next.
   - Split into: immediate docs/spec changes, low-risk runtime changes, upstream NCP changes, and later ML/embedding experiments.

5. `rispecs/narrative-clustering-314/followup-report.md`
   - Short final handoff: what you inspected, what you changed, what remains uncertain, and what Iris should verify tonight.

## Initial anchors

Start with:

- `rispecs/narrative-clustering-314/story-forms-and-beats-rise.md`
- `skills/creative/miadi-narrative-clustering-314/SKILL.md`
- `skills/software-development/miadi-python-typescript-parity-rise/SKILL.md`
- `narrative-map.md`
- `rispecs/narrative-clustering-314/README.md`
- `lib/ncp/docs/narrative-context-protocol-schema.md`
- `lib/ncp/docs/terminology/02.appreciations-of-narrative.md`
- `lib/ncp/docs/terminology/03.narrative-functions.md`
- `lib/ncp/__llms/llms-narrative-remixing.txt`
- `rispecs/coaia-narrative-integration/coaia-narrative-integration.spec.md`
- `rispecs/coaia-narrative-integration/coaia-narrative-integration.kin.md`
- `rispecs/cross-attention-narrative-memory/00-cross-attention-narrative-memory.spec.md`
- `rispecs/skills/mcp/03-narrative-creation.spec.md`
- `rispecs/skills/mcp/05-github-narrative-bridge.spec.md`
- `miadi_py/routes/github_narrative_integration.py`
- `miadi_py/routes/narrative_bridge.py`
- `miadi_py/routes/narrative_bridge_beats.py`
- `miadi_py/routes/narrative_bridge_create_beat.py`
- `miadi_py/routes/narrative_performance.py`
- `mcp_server/src/tools/narrative-bridge-tools.ts`
- `mcp_server/src/tools/narrative-performance-tools.ts`
- `app/docs/narrative-beats.md`
- `components/live-story-monitor/narrative-mirror.tsx`
- `samples/issues/`
- `samples/push/`

## Guardrails

- Reference `jgwill/Miadi#314` in any commit subject or body.
- Treat `miadi_py/routes/*narrative*` as Python parity surfaces for TypeScript behavior. Upgrades can start in Python, but every recommendation must state whether reverse parity is needed in TypeScript, a shared schema/contract should be extracted, or one side should be retired intentionally.
- Do not hide runtime behavior in submodules. Miadi runtime code should import stable local/runtime surfaces; `lib/ncp` should remain upstream schema authority unless you explicitly justify a boundary change.
- Do not just say "use embeddings". Define what is clustered, why, how buckets are named, how raw evidence is retained, and where humans/agents can correct the story.
- Treat decolonization as schema/accountability work, not aesthetic vocabulary. Show how the schema supports consent, provenance, situated voice, plural knowledge systems, and accountable review.
- Keep changes scoped. If you cannot safely implement something, leave an exact recommendation and verification path.

## Desired outcome

By the end, Miadi should have a clearer path from webhook fragments and issue events to narrative buckets that support triage, PDE routing, agent follow-up, and upstream NCP evolution.
