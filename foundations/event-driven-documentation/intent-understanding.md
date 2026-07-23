# Intent Understanding — Event-Driven Documentation

## Why this packet exists, now

The next-cycle optimal goal (target ~2026-09-23) names an event-driven
documentation workflow — Atlas as its autonomic loop. A workflow that lets the
platform's events author its documentation is a claim on several research
traditions at once. This packet gives the RISE spec
(`rispecs/event-driven-documentation/00-event-driven-documentation-workflow.spec.md`)
academic footing so the design rests on recognized fields, not intuition alone.

## Audience

- **Engineering**: the people building Atlas's fold/render contracts, who need to
  know the loop shape (MAPE-K) and event-handling patterns (EDA) they are
  standing on.
- **Stewardship**: the people judging whether the workflow's provenance and
  exposure choices are sound (grounded via the reused packets).

## Desired outcome

A workflow whose design decisions each trace to a named field:
- events-as-authorship-signal ← EDA
- the monitor→analyze→plan→execute loop ← MAPE-K / autonomic computing
- the becoming-model as a provenance chain ← knowledge organization & provenance
- the rendered surfaces as an exposure layer ← information visualization
- the read-only subscriber beside the herd ← multi-agent orchestration

## Current reality

- The fields are partly grounded already: three of the five live in existing
  packets. The two that make this workflow *event-driven* — EDA and MAPE-K — are
  not yet grounded in this repo.
- The RISE spec exists but, until this packet, cites its loop shape and event
  model from design instinct rather than literature.

## Structural tension

- **Current reality:** a workflow design whose event-driven and autonomic claims
  are ungrounded, over fields that are otherwise already researched.
- **Desired outcome:** a design where the two new claims are named and sourced,
  and the three reused fields are crosswalked rather than re-derived.

The tension resolves by adding exactly the two missing fields and reusing the
rest — the balance the maintainer asked for. Adding more research than that would
oscillate (re-deriving grounded fields); adding less would leave the event-driven
claim unfooted.

## What success makes easier downstream

- The Atlas fold/render contracts can cite a field for each decision.
- A reviewer can check the workflow against recognized patterns instead of
  arguing from taste.
- The next packet (if any) inherits a clean reuse crosswalk instead of a
  duplicated field.
