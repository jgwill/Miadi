# Media Generation — Relational Position

> Kin file for the media-generation specifications. Status: scaffold; package
> names, provider evidence, and data-model links are still open.

## Anchor

The factory should name the act of generating media before it names the
provider. The first provider can be replaced without changing what an episode
calls its job or take.

## Relations

| Relation | Artifact | What it contributes |
|---|---|---|
| Comes from | jgwill/Miadi#1036 | The provider-neutral capability, job lifecycle, take, and host callback intention |
| First provider | jgwill/Miadi#1034 | ElevenLabs avatar-video use case; API and webhook claims remain unverified |
| First clips proposed through it | `03-mietta-miaco-pragmatics-sequences.spec.md`, Episode 044 (miadi-chronicle://44), `foundations/miaco-teaching-pragmatics-and-implicature/` | Seven clips written as a production workspace. Each claim keeps the mark the packet gives it, and a clip the packet does not ground is held |
| Workspace | jgwill/Miadi#1033 | Episode-held script segments and prompts; owns workspace state |
| Walks beside | jgwill/Miadi#1035 | Musical desire and composition workflow; related production work, separate capability |
| Precedent | `packages/tracing/`, `packages/tracing-langfuse/` | Service contract and selected provider remain separate |
| Existing record | `packages/episodic-memory-schema/src/episode-media.ts` | Generic asset provenance exists; job and segment relations do not |
| Adjacent vocabulary | `foundations/tracing-provider-vocabulary/` | Model for the proposed media-generation provider vocabulary packet |
| Future data-model relation | Episode 120 film-production model cited by jgwill/Miadi#1033 and jgwill/Miadi#1034 | Candidate home for Take and segment relations; kept in the Miadi Chronicle at `2026-07-10-episode-120-relational-film-production-media-editor/rispecs/film-toolchain/film-production.erdf.json`, so no schema change is assumed here |

## Propagation Needs

| If this changes… | These must respond… |
|---|---|
| Provider-neutral job or result contract | Every provider adapter and the host integration |
| Provider-free job/take reference | Episode workspace, durable take record, and any reader or shooting surface |
| Take provenance | Episode media/take schema and any serialization or validation consumers |
| Callback semantics | Host ingress, provider adapter, and duplicate/replay handling |

## Boundary Statement

This domain owns the provider-neutral act and its adapters. It does not own the
episode workspace, editorial selection, music composition, or a specific
provider's unverified API claims.
