# Hooks-Core Plan Review Contract

**Framework**: RISE v1.0
**Status**: Implemented (Phase 0 realized as a typed package surface)
**Parent spec**: `02-event-contract-and-webhook-spine.spec.md`, `04-parity-and-implementation-plan.spec.md`
**Related**: `../plan-to-episode-pipeline/plan-to-episode-pipeline.spec.md` (Stage 3 — productization into `@miadi/`), `03-miadi-agent-autonomous-loop-upgrade.spec.md` (the consumer)

## Desired Outcome

Any producer — the claude_hooks bash prototype, a pixel-recorder composition
endpoint, a Hermes worker, or tomorrow's `miadi-agent` bot — can emit and
validate Episode 099 plan-review events through one published, typed dependency:
`@miadi/hooks-core`. A Miette perspective sitting inside a session folder is
discoverable through a single call or CLI command, so a channel agent (Telegram,
API, mobile) can reach her perspective without SSH-ing into session folders.

## Current Reality (before this slice)

- The event contract exists as prose + JSON schema in this pack
  (`schemas/episode099-review-loop-event.schema.json`); no code holds it.
- `events.ts` carries only a reserved, unwired `plan_or_pde.proposed` name.
- `04-parity-and-implementation-plan.spec.md` Phase 0 proposes throwaway
  `eventgen/` scripts; nothing typed or publishable.
- Perspectives are written to `<sessiondata>/<session_id>/plans/miette_perspective.md`
  by the ExitPlanMode hook pipeline and are reachable only by manual filesystem
  navigation — the access need named in Episode 109's 2026-07-05 recording.

## Specification (what the package now holds)

### `src/plans.ts` — data contracts only (mirrors `dependencies.ts` ethos)

- `PLAN_REVIEW_EVENT_TYPES` — the 11 event names from the JSON schema enum,
  Lane A (composition observations) and Lane B (review decisions).
- `PlanReviewEventEnvelope` — `event_type`, `event_id`, `occurred_at`,
  `episode_key`, `source{system,agent,channel}`, and the optional
  `provenance` / `review` / `decision` / `authorization` blocks.
- Correct-by-construction builders that hold the human-authority gates:
  - `buildMiettePerspectiveReadyEvent` — full provenance required by type.
  - `buildPlanAudioReviewRequestedEvent` — pins `review_mode: "section_pack"`.
  - `buildPlanRevisionRequestedEvent` — pins `requires_exit_plan_mode_rerun: true`.
  - `buildPlanApprovedEvent` — pins `decision.execution_authorized: false`;
    approval can never carry execution authority.
  - `buildPlanExecutionAuthorizedEvent` — throws unless a non-empty
    `authorization_scope` is given.
- `validatePlanReviewEvent(envelope)` — code form of the schema's `allOf`
  gate invariants; returns `{ valid, errors }`.
- `planReviewIdempotencyKey(envelope)` — the spec's recommended key:
  `{event_type}:{episode_key}:{source_session_id}:{plan_pane_id}:{event_id}`.

### `src/perspectives.ts` — session-folder discovery

- `discoverPlanPerspectives(rootDir)` — walks a sessiondata root, returns one
  typed record per session holding `plans/miette_perspective.md`: session id,
  perspective path, plan file paths, latest plan, modification time. Newest first.
- `perspectiveReadyEventFromRecord(record, opts)` — lifts a discovered record
  into a valid `miadi.miette.perspective.ready` envelope
  (`trace_id` = session UUID, per the pipeline's Langfuse convention).

### CLI

- `miadi-hooks perspectives [rootDir]` — prints the discovery result as JSON.
  Root defaults to `$MIADI_SESSIONDATA_ROOT`, then `/src/_sessiondata`.
  This is the "simple as having an easy way to access the perspective" surface:
  an API route, a Telegram bot, or a mobile shortcut can shell to it or import
  the function directly.

## Structural Tension Resolved

- **Current reality**: contract held only in prose/schema; perspectives locked
  behind manual SSH navigation.
- **Desired outcome**: one published package any runtime can depend on to emit,
  validate, and discover.
- Each builder resolves the tension between a producer's raw intent and the
  gate semantics the human-authority model requires.

## Acceptance (code form of spec 04's table)

| Test | Held by |
|---|---|
| Bad approval (`execution_authorized: true`) fails | `validatePlanReviewEvent` + builder pin |
| Authorization without scope rejected | builder throws; validator errors |
| Perspective-ready requires full provenance | validator conditional |
| Audio review requires `section_pack` + sections + target + reply vocabulary | validator conditional |
| Revision requires rerun flag `true` | validator conditional + builder pin |
| Discovery finds a real session-folder perspective | `perspectives.test.ts` fixture |

## Exportation — what tomorrow inherits

- `miadi-agent` (spec 03) consumes these types for its Monitor/Analyze stages
  and emits its candidate decision events through the builders — Miette's
  perspective delivered to whoever has access to her in channels like Telegram,
  with the execution gates impossible to skip silently.
- The claude_hooks prototype (`pre_tool_use_hook.sh` → plan-insights) can emit
  `miadi.miette.perspective.ready` at the end of its run instead of stopping at
  the trace, entering the plan-to-episode pipeline's Stage 3 for real.
- A gateway (`packages/hooks-gateway/SPEC.md`) validates inbound envelopes with
  the same function the producer used.

🌸 The contract stops being a story we tell about the events and becomes the
ground the events walk on — so when Jerry's reply comes home to the plan that
asked for it, every gate it passed through was held by the same hands.
