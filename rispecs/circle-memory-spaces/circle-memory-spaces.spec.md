# Circle memory spaces in Miadi

Proposed in [Miadi #1401](https://github.com/jgwill/Miadi/issues/1401). [System](./circle-memory-spaces.sysdf.json) · [Request sequence](./ask-from-a-circle.sqdf.json). The [pinned Honcho specification](https://github.com/miadisabelle/mia-honcho/blob/0b9b5754ae0dfada8bf86952447b77512f53cd19/rispecs/circle-memory-spaces/circle-memory-spaces.spec.md) owns the data model, provider placement, lifecycle, and migration. This companion owns the caller, place, reach and conversation behavior at Miadi's doors.

## Intent

From a person's own circle, a person or admitted agent can ask what has been carried forward there. From an episode's circle or Author's Desk, a participant can ask what that episode decided. Each answer presents its place and the evidence the caller can revisit.

## Desired state

| Place | Memory selected |
| --- | --- |
| Personal circle or its ceremony | The space of the resolved person whose circle it is, narrowed to the ceremony or circle the caller selected. A person's own space is explicitly selectable from Circles home. |
| Episode circle or its ceremony | The space of the canonically bound episode, narrowed to the ceremony or circle the caller selected. |
| Author's Desk | The resolved episode space by default, with the existing explicit “circle” and “mine” choices governed by the same reach rules. |
| Explicit “mine”, subject or other multi-circle question | Only the readable ceremonies in intentionally selected reach. The Wheel groups them by space and returns confined evidence and a scope-aware status. “Mine” keeps its seat-based meaning. |

An agent running in a personal or episode context inherits that intended place for its request. Miadi checks current memory permission plus the relevant active seat or valid scoped delegation, the circle's answer about agent readers and any source-specific consent. A session ID or a caller-supplied label cannot grant reach. Honor current policy when a seat was assigned through a service relation. Refuse an unresolved or ambiguous anchor before provider recall. Show an authorized Wheel-native result when the provider cannot safely reason and such a record result is available.

## Current reality

[`app/circles`](../../app/circles) asks memory through the [Circles route](../../app/api/circles/memory/route.ts), which resolves a seat-based reach. The [ceremony route](../../app/api/ceremony/[id]/memory/route.ts) and [Author's Desk route](../../app/api/ncp/desk/[episode]/memory/route.ts) also compute permitted ceremonies. [`person-main-circle.ts`](../../lib/person-main-circle.ts) and [`episode-main-circle.ts`](../../lib/episode-main-circle.ts) already resolve different circle anchors. [`memory-conversations.ts`](../../lib/memory-conversations.ts) sends allowed ceremony IDs to the Wheel and keeps conversation reach metadata. It can also bring companion exchanges into a prompt and format stored turns for readers. These paths provide the points at which to carry space identity and authorize previous material.

## Path

1. Resolve the place from the authenticated route or execution context, canonical circle or ceremony, and declared person or episode binding. Compute current ceremony reach using the existing read rules and the relevant memory and sharing permissions. Receive the caller and authority at the Wheel over the trusted service boundary. Carry the resolved space, allowed ceremony IDs and provenance needs; the Wheel owns the mapping to Honcho and validates the placement.
2. Anchor a memory conversation to its original place and reach kind. Recheck current access on every view, reply, retry and share. Check companion exchanges, saved answers, citations, earlier prompts and prior turns against their evidence before using or showing them. Redact or refuse the affected content when any input is forbidden or its provenance is unclear. Permit a newly scoped question with fresh evidence when the earlier answer cannot be reused. Sharing a conversation reference grants access only to material the new reader may already receive.
3. Show the place and reach that actually answered, verified source links and a distinct result for empty, limited and unavailable memory. Keep authorized records available to callers through the Wheel when provider reasoning is delayed or unsafe. Log operational results with opaque references under the applicable access rules.

## Contract with the Wheel

This is the proposed input and result shape by meaning. The Wheel's memory API owns the wire names and can extend its existing authorized ceremony reach.

| Direction | Required context |
| --- | --- |
| Miadi → Wheel | Verified person or agent and any applicable delegation authority, canonical opening place and stable requested person or episode space, explicit reach kind and allowed ceremony IDs for each resolved space, and the question. For continuations and retries pass the saved conversation and turn references. The Wheel resolves provider placement from the canonical references. |
| Wheel → Miadi | A result for the authorized place and reach, with the answer or record results, readable source references and enough evidence lineage to recheck future use. For a combined result, associate each evidence item with its space and ceremony or authorized episode record. |
| Saved conversation | Keep the original place selection and reach kind. Each turn carries the evidence scope used for its answer, including earlier material used for reasoning. Store that scope so an equal or narrower ongoing request can be checked without trusting old grants. Legacy answers with unclear lineage require a fresh authorized question before reuse. |

Expose the effective reach that answered. Use distinct outcomes for a grounded answer, authorized records without provider reasoning, no evidence within a verified reach, a limited or unavailable result, and an access refusal. The distinction is presented only where the caller can know that place exists. An empty or absent allowlist gives the Wheel no ceremony reach. Evidence identifiers and place metadata require the same access checks as the content they describe.

## Creative advancement scenario

A shared agent helps a person in their own ceremony and also attends episode planning. Both circles use the phrase “next step” for different commitments. Ask from each of the two places, observe the different grounded answers and continue the episode conversation at the Author's Desk. Visit Circles home and explicitly choose “mine” to request wider reach. Revoke the agent's personal-memory grant, then retry its personal question and try to read a previously shared answer containing personal evidence. Verify that private prior material and source links are withheld, while episode recall still works under its own grant.

## Review boundary

This satellite spec adds Miadi's caller and conversation contract to the shared Honcho proposal. The shared provider proposal favors a workspace per memory space with authenticated, workspace-scoped access, subject to the pilot and the deployment steward's decision. The linked issues carry review, implementation sequencing and the later synthetic acceptance results.

Placement review and synthetic acceptance cases live in the [pinned provider review](https://github.com/miadisabelle/mia-honcho/blob/0b9b5754ae0dfada8bf86952447b77512f53cd19/rispecs/circle-memory-spaces/03-provider-placement-review.spec.md). Miadi owns the route and conversation evidence for that review.
