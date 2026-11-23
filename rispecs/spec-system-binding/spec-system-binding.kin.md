# Kin of `rispecs/spec-system-binding/`

Who and what this specification is in relationship with, where each relative lives, and what each relationship asks of us. Written 2026-11-23 with the folder's first spec.

| relative | relation | where it lives | what it asks of us |
|---|---|---|---|
| The RISE framework text | we rely on | jgwill/llms-txt `llms-rise-framework.txt` (2.2.0 at `d97be8f`), `llms-rispecs-layout.md`; synced to `/etc/claude-code/` | The rule is written there first (an issue in jgwill/llms-txt), pushed, and carried by its sync. Nothing here states a RISE rule the text does not hold. The host's copy is 1.3.0 and is brought up before it is read as current |
| The loom: `@miadi/stateloom*` | we rely on | jgwill/smcraft (`bridge-protocol/src/system/`, `mcp/src/system.ts`), default branch `main` | A change to the system document, the check rules or `generate_rispec` is made there (an issue in jgwill/smcraft), released, then used here. The local checkout's `master` branch is stale: read `origin/main` |
| The decision model, the loom's fourth drawing | holds a decision | jgwill/smcraft#32, pull request jgwill/smcraft#33, branch `rispec/85-dmdf-decision-model` | Whether a decision model joins a system is its Q3, Guillaume's to answer there. This spec waits for the answer and asks only that a decision member has a role |
| Scenarios backed by a sequence document | walks beside | jgwill/llms-txt#44 | The Model-driven specification section closes it: a sequence is the drawn form of a Creative Advancement Scenario |
| `rispecs/session-hooks-interpretation/` | came from | this repository, jgwill/Miadi#1085, jgwill/Miadi#1086 | The first topic folder here with a system. Its spec names its drawings and its system does not name its spec: the one-way link this spec proposes to close |
| `rispecs/pde/` (`06`, `07`) | relies on us | this repository | Two proposed drawings and one ERD wait to be members of one system with roles |
| `rispecs/media-generation/` and Episode 578's ERD of the production workspace | relies on us | this repository, miadi-chronicle://578 | The third topic to bind |
| `@miadi/rispecs-builder` | relies on us | `rispecs/miadi-rispecs-builder/` | It compiles a topic's prose. Carrying the system's render before the prose is asked of it here (§8) |
| `@miadi/reference-ui` and `@miadi/inquiry-weave/references` | holds a decision | `packages/reference-ui`, `packages/inquiry-weave` | The `#<Element>` fragment on `rise://` changes a grammar they parse (D4) |
| The stateloom stage in Miadi | walks beside | `rispecs/stateloom-stage-embed/`, jgwill/smcraft#30 | Where a person marks a drawing. A mark on an executed drawing concerns the people the drawing serves |
| Guillaume | holds a decision | D1 to D4 of the spec | Which side is trusted when prose and an executed drawing differ, flat or `drawings/`, the decision model in a system, the address fragment |
| The foundations | grounds us | `foundations/bounded-contexts-and-integration-contracts`, `foundations/knowledge-organization-archives-and-provenance`, `foundations/annotation-as-coordination`, `foundations/agent-harness-and-controlled-language` | No packet covers model-driven engineering itself (models at runtime, round-trip between prose and model). A packet for it is prepared with `deep-research-foundations` before the RISE section is written |
