# Media Generation — Factory Capability

> RISE specification for jgwill/Miadi#1036. Status: intention draft, not an
> implementation contract. Provider API behavior and the package name remain
> unverified or undecided.

## Intent

Give the factory a name for the act of generating media from a prompt, above
any vendor. A workspace can ask for a clip, follow the generation, and keep the
result as a take without learning which provider made it.

## Desired State

The factory owns a provider-neutral capability and selects a configured
provider at its boundary. A generation has a stable job identity, its prompt
and source segment, an observable state, and a result that can be retained as
a take. Completion reaches the factory through a verified callback when the
provider supports one, or through polling otherwise.

Episode and take references describe the work, never the vendor. A host keeps
provider credentials outside repositories. The first application is a clip
generated from a script segment in Episode 44's workspace (jgwill/Miadi#1033); the first
provider candidate is ElevenLabs (jgwill/Miadi#1034). Music composition (jgwill/Miadi#1035) remains a
neighboring capability, not a media-generation provider.

## Current Reality

- `packages/tracing` is the local precedent for a service contract whose
  `packages/tracing-langfuse` provider is selected at startup; its references
  omit Langfuse.
- `packages/episodic-memory-schema` records generic media provenance, including
  a generated asset's tool and prompt, but does not model an asynchronous job
  or its relation to a workspace segment.
- `packages/voice` produces Edge-TTS speech. It is not the video-generation
  abstraction described here.
- The parent issue reports that the ElevenLabs API and webhook behavior for
  avatar video are unverified. The package name and episode reference syntax
  are also open.

## Structural Tension

Episode 44's prompts can be used to make clips, but the factory has no
provider-neutral act to hold the job or return its take. Naming ElevenLabs as
that act would bind the episode and future workspace to one vendor.

## Proposed Shape

Keep the factory-owned capability and provider adapter separate:

| Concern | Proposed home | Boundary |
|---|---|---|
| Provider-neutral submit, status, completion, result, and job reference | `packages/media-generation` (name proposed) | Capability contract; no vendor SDK or credentials |
| Vendor API invocation and capability declaration | `packages/media-generation-elevenlabs` (name proposed) | First provider adapter; depends on the contract |
| Callback ingress, signature verification, workspace/take binding | `lib/media-generation.ts` behind `POST /api/media-generation/jobs`, `GET /api/media-generation/jobs/<id>` and `POST /api/media-generation/elevenlabs/webhook` | Host owns routing and episode persistence: the job at `media-generation/jobs/<job_id>.json` in the vessel, the take at `captures/<tlid>/capture.json` with its media beside it and out of git |
| Segment prompts, workspace state, and musical desires | Episode workspace specification from jgwill/Miadi#1033 | This capability consumes a segment prompt; it does not own the workspace |

These are proposed package boundaries, not instructions to create packages in
this issue. A RISE vocabulary packet should sit beside
`foundations/tracing-provider-vocabulary/` at
`foundations/media-generation-provider-vocabulary/`; its durable research and
terms remain to be established.

## Path

1. Settle the package and provider package names with the package owner.
2. Verify ElevenLabs avatar-video API support, job lifecycle, webhook behavior,
   authentication/signature scheme, and cost before specifying its adapter.
3. Define a provider-neutral job/result contract and stable, provider-free
   references.
4. Bind completion to the originating workspace segment and record the result
   as a take; keep media bytes outside git and the auditable take record in the
   episode.
5. Add the shooting surface only after the workspace and provider contracts
   agree.

## Open Decisions

- Whether an existing package should own the capability or a new package should
  be created.
- The permanent package names and reference syntax.
- Which completion mechanisms each provider supports and how callback
  authenticity is checked.
- The take record's required fields and its exact relation to Episode 120's
  film-production model, which is cited by jgwill/Miadi#1033 and jgwill/Miadi#1034 and lives in the Miadi Chronicle, not in
  this repository: `miadi-chronicle/2026-07-10-episode-120-relational-film-production-media-editor/rispecs/film-toolchain/film-production.erdf.json`
  (Episode 120, miadi-chronicle://120). Its Take has kind, sha256, start timecode and device,
  and no generator, model or prompt version.

## Boundaries

This draft does not claim that ElevenLabs exposes the required API or webhook,
choose a provider, define an authenticated callback implementation, or settle
the episode workspace schema. It does not subsume speech generation, music
composition, or the episode's editorial choice among takes.
