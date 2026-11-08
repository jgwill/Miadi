# Claude Code reverse-engineering — kin

> Speaks for [SPEC.md](./SPEC.md) and [02-honcho-integration.spec.md](./02-honcho-integration.spec.md). Parent relationships: [memory-system.kin.md](../memory-system.kin.md).

## Who I am, where I come from

This packet came from the human's request to preserve Claude Code memory and then learn how shared Honcho memory can continue independently of it. The preserved evidence is miadisabelle/home#47, commit `7efa556859b8953b3eaca07327d38dbc100f042a`. The specification is tracked in jgwill/Miadi#844. The source corpus is private and is not reproduced here.

The first prompt and its follow-up remain in the home repository's parent PDE `79ecf11e-1a57-4ce8-9772-c6ab013e0a1f` and child PDE `a6066c8b-fa09-4cc0-926c-6c3eba492d33`. They document how the request was read, not additional authority to change infrastructure.

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| Preserved notes and manifest | came from | miadisabelle/home, `memory/`, `.claude/projects/*/memory/`, miadisabelle/home#47 | Cite pinned revisions. Do not rewrite sources to make them fit the design. Keep the home guide and this packet linked both ways. |
| People whose words and preferences appear in notes | holds a decision | Project/source access policy and the original sources | Distinguish their direct words from an agent's account. Establish audience, retention, and promotion consent before broader use. |
| Provider-neutral wheel memory | we rely on | jgwill/medicine-wheel, `src/memory/`, jgwill/medicine-wheel#149 | Begin proposed project/external-evidence contract changes upstream, publish, then consume in Miadi. The wheel remains canonical for wheel records. |
| Honcho projection and confinement | we rely on | jgwill/medicine-wheel, `src/honcho/` | Preserve authorized source reach. Prove retry idempotency and current-source reasoning before claiming them. |
| Honcho workspaces and derivation | we rely on | miadisabelle/mia-honcho, branch `deploy/eury-8133` | Reuse existing workspace/scopes capability where adequate. Verify deployment, credential boundaries, and asynchronous retraction. File narrowly scoped upstream work only when a needed change is established. |
| Existing circle UI and access rules | walks beside | jgwill/Miadi `app/api/ceremony/[id]/memory/route.ts`, jgwill/Miadi#690, jgwill/Miadi#698 | Retain current circle authorization and provider-neutral calls. Do not make project scoping widen a circle's reach. |
| Runtime capture/delivery adapters | walks beside | jgwill/Miadi `runtime/`, jgwill/miadi-orchestration-kit, the selected runtime repository | Capture lifecycle events and deliver memory at the runtime boundary. Reusable adapter recipes belong in the kit. No implicit product-route runtime. |
| Older narrative memory specifications | walks beside | jgwill/Miadi `rispecs/memories/`, `rispecs/memory-spiral/`, `rispecs/cross-attention-narrative-memory/` | Treat as distinct narrative/retrieval proposals, not proof this system exists. Reconcile only when an implementation actually depends on them. |

## What others hold

Q codes identify open decisions. Recommendations can be reviewed without silently settling these.

| Code | Held | By |
|---|---|---|
| Q1 | First pilot project, exact admitted legacy subset, and which personal/team material may cross project boundaries | Guillaume and the participants represented by those sources |
| Q2 | Canonical evidence-registry implementation and the provider-neutral external-source/project contract | Wheel and Miadi maintainers, after checking existing event/artifact facilities |
| Q3 | First two runtime adapters, capture instrumentation ownership, permitted event classes, and retention/review policy | Runtime maintainers with the affected participants |
| Q4 | Deployed isolation/authentication proof, any workspace migration or representation rebuild, rollout and rollback plan | Honcho/wheel service maintainers with the affected projects |

Q1–Q4 are future implementation decisions. They do not block publishing this requested specification, and this packet does not ask them again as permission to finish the documentation.

## Harmony

- 2026-10-21 · S1–S8 checked. Home baseline, Miadi route, wheel contracts, fork workspace/scopes source, vendor memory documentation, and read-only live workspace inventory inform this packet. Source pins and limits are in `01-reverse-engineer.md`.
- 2026-10-21 · Both issues identify the relationship between the baseline and this packet. No upstream package change or live migration is claimed. Reciprocal upstream implementation tracking is deferred until specific contract changes are selected, rather than opening speculative issues in each repository.
