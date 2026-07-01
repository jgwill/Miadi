# Runtime Responsibility Gateway Safeguard

> Package: `@miadi/hooks-core`
> Status: contract safeguard, not a completed gateway implementation

This note preserves why `packages/hooks-core` belongs in the runtime responsibility / Hermes gateway endeavor without pretending that the package is complete.

## Desired State

`@miadi/hooks-core` is the reusable local-first contract layer for agent hooks, terminal observations, chronicle waits, and future gateway delivery. It should let Hermes, Miadi, and worker agents speak one event language before any queue, gateway, or package publisher becomes authoritative.

## What This Package Owns Now

- canonical event names across Claude, Codex, Gemini, Hermes, Copilot, and terminal observers
- `HookEventEnvelope` with deterministic idempotency keys
- provider adapters and local sessiondata/file sinks
- routing metadata (`platform`, `source`, `model`) for Hermes-style mobile/Telegram/CLI sources
- git safety validator reused by hook runtimes
- dependency-wait payload contract for chronicle/package/session handoffs

## What This Package Must Not Pretend To Own Yet

- durable queue or broker operation
- tmux capture and approval UX
- public webhook delivery UI
- hosted Hookdeck/Outpost operation
- chronicle editorial decisions
- product persistence routes in Miadi app

Those belong above or below the contract layer:

| Layer | Owns |
|---|---|
| `tide-runtime` | terminal capture, risk scoring, approval, isolated exec, recapture |
| `@miadi/hooks-core` | event names, envelopes, adapters, local sinks, reusable payload contracts |
| `@miadi/hooks-gateway` | HTTP ingress/egress, ledger, queues, retries, replay, worker boundaries |
| chronicle/interpreter packages | RISE/Medicine-Wheel interpretation and human-facing summaries |

## Dependency Wait Contract

The event `episode.dependency.awaiting` records an intentional wait rather than losing the state in chat context. Use it when a chronicle episode, package release, or implementation bundle should pause until another endeavor produces a result.

```ts
import {
  EPISODE_DEPENDENCY_AWAITING_EVENT,
  buildEpisodeDependencyAwaitingPayload
} from "@miadi/hooks-core";

const payload = buildEpisodeDependencyAwaitingPayload({
  from_episode: "episode-092-relational-accountability-in-practice",
  waiting_on: [
    {
      episode: "episode-068b-medicine-wheel-film-production",
      result: "published Medicine Wheel package/application capability",
      evidence: ["/srv/miadi/episodes/.../FINAL-VOICE-NOTE.md"],
      resume_paths: ["/srv/miadi/episodes/.../RESUME.md"]
    }
  ],
  bundle: {
    kind: "chronicle",
    path: "/srv/miadi/episodes/miadi-chronicle/...",
    title: "Episode 092 suspended pending Episode 068B"
  },
  desired_outcome: "Resume only after the dependent episode result is present.",
  next_resume_action: "Inspect the dependency result, then decide whether to draft or wait."
});
```

A gateway or interpreter can wrap that payload in `HookEventEnvelope` using the same idempotency and routing semantics as hook events.

## Reuse Rule For Future Agents

Before adding another package or gateway-specific schema, check whether the payload can be represented as:

1. a canonical event in `src/events.ts`
2. a small typed payload builder in `src/`
3. an envelope emitted through the existing sink contract
4. a doc entry under `docs/`
5. a focused test under `test/`

Only create a new package after the event contract proves too large for `hooks-core`.

## Publish Gate

A version bump is allowed only after these pass locally:

```bash
npm test
npm run build
npm pack --dry-run
npm publish --dry-run --access public
```

Actual publish should happen only when registry auth and package scope are confirmed, and when the release content is useful as a reusable contract even if the full gateway is not finished.
