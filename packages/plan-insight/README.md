# `@miadi/plan-insight`

Carry an agent's plan, and the perspective written about it, into the Miadi record.

In the Miadi stack, this package belongs to the session trace. When an agent proposes a plan,
a perspective generator writes a reading of it (`plans/miette_perspective.md`) into the
session's folder. This package lifts that perspective into a bounded `PerspectiveRecord`,
relates it to the episodes it belongs to, and registers it with a medicine-wheel store. It also
runs a plan through four capabilities you supply (perspective, chart, trace, memory) in a fixed
order and returns deterministic artifacts with a validated
`miadi.miette.perspective.ready` event. It carries prose. It never generates any.

Works with:

- `@miadi/hooks-core`: perspective discovery, ready events, plan-review contracts and
  idempotency keys come from there.
- `@miadi/episodic-memory-schema`: the memory capability returns its `EpisodicMemory` type.

## Install

```bash
npm install @miadi/plan-insight
```

## Boundary

This package owns:

- validating the minimum plan-insight request;
- deterministic run and artifact IDs;
- required-capability preflight;
- ordered perspective → chart → trace → memory orchestration;
- typed, stage-specific failures;
- hooks-core perspective discovery and ready-event composition.
- the additive `PerspectiveRecord` projection contract;
- lenient narrative parsing with a 64 KiB Markdown boundary;
- zero-to-many episode relation normalization;
- dry-run and injectable medicine-wheel registration;
- the `plan-insight-register` carriage-only CLI.

The injected capabilities own interpretation and orchestration side effects.
The perspective generator owns `miette_perspective.md`. This package does not
generate Mia/Miette prose, create structural-tension charts, contact tracing
services, write memory, call an LLM, use SSH, or load credentials.

## Perspective carriage

```bash
plan-insight-register \
  --session /a/src/_sessiondata/<session-id> \
  --episode 2026-07-15-episode-130-example \
  --dry-run
```

`--session` accepts an existing directory or a session id resolved under
`$MIADI_SESSIONDATA_ROOT` (default `/a/src/_sessiondata`). Repeat `--episode`
for every related episode; `$MIADI_EPISODE_KEY` supplies one default relation
when no flag is present.

Without `--dry-run`, the command posts to
`POST {MIADI_CHRONICLE_MW_URL}/api/plan-perspectives` — the wheel is read from
`MIADI_CHRONICLE_MW_URL` first, then the legacy `MW_API_URL_OVERRIDE` /
`MW_API_URL`, and `--mw-url` overrides all three. Re-registration uses
`plan-perspective:<session_id>` and medicine-wheel unions episode paths. A
network or upstream failure exits 1 with the session files unchanged.

Lineage carries `_claude_user_inputs.jsonl` by path, count, and available
timestamps. Prompt excerpts do not cross the network unless
`--with-excerpts` is explicit; included excerpts are bounded.

The generator-to-carrier handoff remains a host integration concern:

```bash
plan-insight-register --session "$session_folder" ||
  echo "Perspective registration failed; generated file remains authoritative."
```

That invocation belongs after the generator has verified
`$session_folder/plans/miette_perspective.md`. It is deliberately non-fatal to
successful generation.

## A plan answered by a person (0.4.0)

Three entries serve a page where a person reads a plan beside the perspective written about it, and
answers it. `@miadi/plan-ui` draws that page.

| entry | runs in | gives |
|---|---|---|
| `@miadi/plan-insight/reading` | a browser or a server, with no Node module | `readReading(markdown)`: the recommendation, the reason, the changes `V1`… and the acts `M1`… of a perspective. `parsePlanDialog(screen)`, `composeAnswer`, `carryDraft`, `readActs`, and the types of the records |
| `@miadi/plan-insight/answer` | a server | `answerDialog(input, deps)`: presses an answer in an agent's plan dialog once, after it checked that the dialog is the one the person saw. `AnswerRefused` says why nothing was sent |
| `@miadi/plan-insight/rooms` | a server | `openPlanRooms({ seatsRoot, captureRoot, live })`: `list`, `read`, `answer` and `ask` over the folders where plans and perspectives are filed |

```ts
import { openPlanRooms } from "@miadi/plan-insight/rooms"

const rooms = openPlanRooms({ live: { panes, screen } })
const room = await rooms.read(sessionId)          // the plan, its reading, the open dialog, what was answered
await rooms.answer(sessionId, request, { screen, key, type, wait })
await rooms.ask(sessionId, { act: "offered", code: "M1", reading: room.reading.file, changes: [], words: "", text, by: null })
```

`live` is what a host knows and the folders do not: which panes run, and what each shows. Without it,
rooms are read and nothing is sent. The folders are `$MIADI_MIETTE_STATE_DIR` and
`$MIADI_SESSIONDATA_ROOT` unless they are given.

- An answer goes only as the person read it: another dialog, another reading or another text is
  refused, and nothing is typed.
- `ask` keeps a request for the agent that wrote the perspective. It refuses an act that her reading
  does not offer, and an answer to carry while the plan's dialog is open for the person.
- `plan-insight-register --json` prints `reading`, the result of `readReading` with the SHA-256 of the
  Markdown it was read from.

## Required capabilities

```ts
import { runPlanInsight } from "@miadi/plan-insight"

const result = await runPlanInsight(input, {
  perspective: perspectiveProvider,
  chart: chartProvider,
  trace: traceProvider,
  memory: memoryProvider,
})
```

All four capabilities must be own data properties. Missing capabilities fail before any capability runs. Accessor registries, malformed outputs, provider failures, and hooks-core contract failures produce `PlanInsightError` with an explicit `code` and `stage`.

Each capability receives the caller's plan/provenance context and deterministic IDs. Provider references remain available as `externalId`; provider provenance remains attached to its artifact.

## hooks-core reuse

The package consumes `@miadi/hooks-core@0.4.0` rather than redefining:

- `deriveIdempotencyKey`;
- `discoverPlanPerspectives`;
- `perspectiveReadyEventFromRecord`;
- `validatePlanReviewEvent`;
- `planReviewIdempotencyKey`;
- plan provenance, source, perspective record, and ready-event types.

Use `discoverPlanInsightPerspectives(root, options)` when a consumer needs existing session perspectives lifted into deterministic, validated ready events.

## Memory contract

The memory capability returns `EpisodicMemory` from `@miadi/episodic-memory-schema@0.2.0`. In this CommonJS release that package is consumed as a **type-only** dependency; no CommonJS runtime import of its ESM entrypoint is emitted.

Plan Insight does not consume or duplicate `EpisodeObservation`, and it does not perform Chronicle promotion.

## Provenance and determinism

The caller supplies timestamps and provenance. IDs derive from hooks-core's stable idempotency function over the plan, episode key, source, and provenance. The package does not call the clock or generate random IDs.

Capability artifacts receive deterministic package IDs while real provider/service IDs are preserved separately as `externalId`.

Each capability receives an isolated snapshot of the canonical request and prepared IDs. Provider mutation cannot rewrite the provenance or deterministic IDs used for later stages, events, or the final result.

## Non-goals for 0.2.0

- HTTP routes or job storage
- provider implementations
- fake or deterministic substitute interpretations
- generation of perspective prose
- Passages integration
- medicine-wheel storage implementation
- ForgeWright rendering implementation
- LLM, MCP server, Langfuse, or credential wiring

## Run manifests and contribution receipts (0.3.0)

`src/run.ts` types the outer lifecycle of a plan-insight run. The package validates these
records. It never writes them to disk or commits them anywhere.

- `RunManifest` (`miadi.plan-insight.run/v1`) and `validateRunManifest`: source and producer
  identity kept apart, source bytes and stored artifacts hashed separately, side effects
  declared, schema and version errors fail closed.
- Four independent state axes: `producer_phase`, `plan_permission` (the type shared with
  `@miadi/hooks-core`), `review_delivery`, `implementation_authorization`.
  `runManifestAuthorizesImplementation` is the only reading of authorization, and a run that
  is `completed` with permission `requested` authorizes nothing.
- Typed partial outcomes: a perspective can be `verified` while chart and trace stay
  `unverified`.
- `mapLegacyExitPlanRun`: the older `miette.exit-plan-run/v1` manifest fails direct validation
  and enters only through this mapper, which keeps the original manifest hash as evidence.
- `ContributionReceipt`, its validator and `mergeContributionReceipts`: a contributor's drop
  into a chronicle, typed (contributor, relationship, `draft`/`ready`/`superseded`/`witnessed`,
  artifact hash and bytes, witness commit).

The test fixtures come from a real cycle contributed by Jerry (G.Music) and Salix.
