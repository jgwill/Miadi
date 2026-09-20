# Belt MVP — what I expect the reviewer to find

Written **before** dispatching the review, and committed for the timestamp, per
`dispatch-discipline` §7. The reviewer gets the source and the question, never
this file and never my conclusions. Scored afterwards in `review-scoring.md`.

Author class: Opus 5 (1M context). Reviewer dispatched at the same class for
judgment work near the ceiling (§8).

## What is under review

- `packages/wampum-narrative-engine` @ 0.1.0 — new, zero dependencies
- `packages/ncp-wampum-bridge` @ 0.1.0 — new, both engines as peer deps
- `packages/ncp-story-studio` 0.7.6 → 0.8.0 — three additive props on `StoryGraph`
  (`layout`, `regionLabel`, `spine`)

Nothing is published yet. Nothing consumes it yet. That is deliberate: a defect
found after publish burns a version.

## Predictions

**P1 — Ring geometry drifts between the two views.** `beltLayout` builds its
nodes with `layoutNarrative(narrative, options.graph)`, so with no `graph`
option the nodes carry `nodeRadius: 26, ringGap: 9` from the module DEFAULTS,
while the studio's own card mode uses `CARD_DEFAULTS` with `ringGap: 10`. Same
beat, two different ring sizes depending on the view. Cosmetic, real, and I
expect it flagged.

**P2 — The defaulted `category` is the thing the design forbids.**
`projectNarrative` falls back to `'memory'` and emits an `authoring_required`
note. A reviewer can fairly argue that writing a plausible value into a typed
field *is* inventing, regardless of the note, and that `category` should be
required in `ProjectOptions` or the field left optional on `Belt`. I think the
note makes it defensible; I am not confident, and this is the single decision
most likely to be wrong.

**P3 — `readBelt` can fabricate a summary.** `ReadBeat.summary` is
`anchor.title`, and `projectNarrative` sets that title to `beat ${sequence}`
when a beat has no summary. Round-trip a summary-less beat and it comes back
carrying a manufactured one, with nothing in the crossing report saying so.

**P4 — `Custodianship` is typed and unenforced.** `cannot_be_extracted` exists
on the type and no code path consults it. Documented as MVP scope; a reviewer
may call it decoration, which is the specific failure the governance specs warn
about.

**P5 — Peer dependency ranges are loose.** `>=0.8.0` and `>=0.1.0` admit future
majors that will break the bridge.

## Where I think I am probably right, and want it attacked anyway

- **Two packages rather than one with a subpath.** The spec said
  `@miadi/ncp-story-studio/wampum`; I split it instead, so the belt engine can
  hold no NCP import. I believe the subpath would have made the belt a feature
  of NCP. Attack this.
- **x-sorted nodes out of `beltLayout`.** `nearestNodeIndex` binary-searches
  that array and row-major placement resets `x` per row. There is a test. I
  expect this to survive review.
- **No links in a belt layout**, and `spine={false}`, because both would draw a
  sequence the field does not assert.

## What I expect the reviewer to raise that is NOT in this list

Recorded as an empty slot on purpose. Anything the reviewer finds beyond P1-P5
is the part of the review that actually paid for itself, and it gets written
here verbatim when scoring.
