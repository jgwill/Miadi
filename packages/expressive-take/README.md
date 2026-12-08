# @miadi/expressive-take

A portable receipt for an embodied performance take. It joins existing take,
movement-score, episode, composition and timeline identities without copying
their media or replacing their formats.

The receipt carries:

- consent and custody references;
- device and clock profiles;
- requested and observed rates, clock drift and channel completeness;
- sha256 digests for referred artifacts;
- scene, cue and slate markers;
- an accepted composition reference and film timeline guides.

It does not record media, transcribe participants, revise a composition or
choose an edit.

## Lifecycle

`started` advances to `completed`, `held` or `failed`. A `completed` take can be
held, failed or `linked` to a composition and at least one timeline guide. A
held take can resume. Linked and failed receipts are terminal.

Every revision produces a deterministic event id, so an offline event can be
delivered more than once and replayed once.

## Example

```ts
import {
  completeExpressiveTake,
  createExpressiveTake,
  linkExpressiveTake,
  toExpressiveTakeEvent,
} from "@miadi/expressive-take"

const started = createExpressiveTake({
  id: "scene03-take01",
  episodeRef: { kind: "episode", ref: "miadi-chronicle://120" },
  deviceProfileRef: { kind: "device-profile", ref: "field-kit:current" },
  consentRef: { kind: "consent", ref: "consent:session-01" },
  custodyRef: { kind: "custody", ref: "custody:maker/device-local" },
  timebase: {
    kind: "hybrid",
    clockRef: { kind: "clock", ref: "clock:field-slate" },
    startedAt: "2026-11-16T20:00:00.000Z",
    requestedRateHz: 60,
  },
  channels: [{
    id: "movement",
    kind: "phone-motion",
    state: "missing",
    refs: [{ kind: "device-receipt", ref: "device-local:take01/movement" }],
  }],
  at: "2026-11-16T20:00:00.000Z",
})

const completed = completeExpressiveTake(started, {
  at: "2026-11-16T20:00:12.000Z",
  timebase: {
    ...started.timebase,
    endedAt: "2026-11-16T20:00:12.000Z",
    observedRateHz: 42.5,
    driftMs: -18,
  },
  channels: [{
    id: "movement",
    kind: "phone-motion",
    state: "partial",
    refs: [{
      kind: "movement-score",
      ref: "movement-score:take01",
      sha256: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    }],
    rate: { requestedHz: 60, observedHz: 42.5 },
  }],
})

const linked = linkExpressiveTake(completed, {
  at: "2026-11-16T21:00:00.000Z",
  compositionRef: { kind: "composition", ref: "composition:cue-01" },
  timelineGuides: [{
    id: "guide-01",
    timelineRef: { kind: "timeline", ref: "miadi-film:ep120/stringout-v1" },
    startSeconds: 73.25,
    durationSeconds: 12,
  }],
})

const event = toExpressiveTakeEvent(linked)
```
