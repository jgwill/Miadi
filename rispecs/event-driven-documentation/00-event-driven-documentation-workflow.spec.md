# Event-Driven Documentation Workflow

A RISE specification for the workflow that lets platform events author
documentation. It enables a team to create a documentation layer that stays
true to reality on its own — where every merged PR, born episode, and published
package advances the map the reader walks into, without a human transcribing the
change by hand.

- **Framework:** RISE (creative-oriented reverse-engineering → intent →
  specification → export)
- **Date:** 2026-07-23
- **Realized first by:** Atlas, the documentation entity
  (`rispecs/atlas/00-atlas-documentation-entity.spec.md`, `jgwill/Miadi#529`)
- **Grounded by:** `foundations/event-driven-documentation/`
- **Cycle:** next-cycle optimal goal, target ~2026-09-23 (`jgwill/Miadi#530`)

## Core Creative Intent

What this enables people to create: **a living record that renders itself.** The
workflow turns the platform's own event stream into the authorship signal for its
documentation. Contributors keep working as they already do — opening PRs,
merging, publishing packages, birthing episodes — and the documentation advances
as a natural consequence of that work, not as a second job.

## Desired Outcome

- Platform events (a PR merged, an issue moved, a push landed, a release cut, an
  episode born) fold into a single model of what the platform is becoming.
- That model renders — deterministically — into the documentation surfaces: the
  Atlas map, the surface pages, the chronicle web.
- When the reader arrives, the map already matches reality.
- What the workflow cannot verify appears as a **visible open gate**, never as an
  invented fact.

You know the outcome is reached when a contributor merges a change and, without
anyone editing a docs file, the surface that describes that change is already
current — and anything the workflow could not ground is standing in the open as a
named gate.

## Current Reality

- The documentation layer is authored by hand. The MightyEagle surface
  (`jgwill/Miadi#493`) set the doctrine — pages are **transcribed, not composed**,
  and every block names its source so drift is legible — but the transcription
  cadence is human.
- The platform already emits a rich event stream. The MightyEagle ingress carries
  every GitHub event through a signed, deduplicated path
  (`GitHub → ngrok → app :3335 app/api/workflow/webhook → .github-hooks/<event>
  ETL → mightyeagle_dispatch.sh → HMAC-V2 → daemon :14141`), transcribed in
  `app/docs/mighty-eagle/_diagrams.ts` and specified in
  `rispecs/miadi-code/miadi-agent/herd-runtime/02-gateway-webhook-ingress.spec.md`.
- The reader-facing model already exists in part: the surface registry
  (`app/docs/_data/surfaces.ts`) and the chronicle manifest (`app/chronicle/lib/`)
  are read-models the documentation is drawn from.
- Between human edits, the documentation trails the platform it describes.

## Structural Tension

- **Current reality:** documentation authored at human cadence over an event
  stream that moves at machine cadence.
- **Desired outcome:** documentation authored *by* that event stream, rendered
  deterministically, current by construction.

The tension resolves as the event stream is given two contracts — a **fold
contract** (how an event updates the model of what is true) and a **render
contract** (how the model becomes the surfaces) — joined by a loop that keeps the
two in step. Each contract added advances the workflow toward the desired
outcome; none of them requires a human to hold the cadence by willpower.

## The Workflow (behavior)

The workflow is an autonomic loop over documentation — monitor the event stream,
analyze it into model changes, plan the affected surfaces, execute a
re-render, all against a shared knowledge model. It is **read-only over the
platform**: it observes and renders; it never dispatches an agent and never
mutates runtime state.

### 1 · Monitor — subscription to the event stream

- **Behavior:** The workflow subscribes to the already-deployed event stream at
  the `.github-hooks/<event>` seam. It reads events; it does not create a new
  ingress. Events fold idempotently on their delivery identity so a re-delivery
  changes nothing.
- **Data:** an inbound `PlatformEvent` — `{ kind, source, id, payload,
  receivedAt }` where `kind ∈ {pull_request, issue, push, release, episode}`.

### 2 · Analyze — the becoming-model fold

- **Behavior:** Each event folds into the **becoming-model**, the source-of-truth
  read-model of what the platform is now. The fold is deterministic and
  order-independent under delivery identity.
- **Data:** the becoming-model composes four axes — the surface registry, the
  chronicle manifest, folded PR/feature signals, and the package substrate
  (`jgwill/Miadi#499`). Content is *derived*; curated overlays (a surface's map
  coordinates, its accent) are *preserved*, never overwritten by a fold.

### 3 · Plan — surface resolution

- **Behavior:** The workflow resolves which surfaces a model change touches. When
  the mapping from an event to a surface is confident, the surface is marked
  changed. When confidence is low, the change is rendered as an **open gate**
  rather than a silent status flip.

### 4 · Execute — deterministic transcription

- **Behavior:** The model renders into the surfaces through deterministic
  transcription — the same model always produces the same surfaces. Generated
  content and curated overlay stay separated so a re-render never erases a human's
  aesthetic choice. This extends the MightyEagle doctrine (`jgwill/Miadi#493`)
  from human cadence to machine cadence.
- **Data:** the render preserves existing consumer contracts (e.g. the `SURFACES`
  shape in `app/docs/_data/surfaces.ts`) so downstream views need no change.

### 5 · Knowledge — the open-gate ledger

- **Behavior:** Anything the workflow cannot verify from a file or an event is
  named as an open gate and rendered visibly. The workflow never invents a
  version, SHA, port, route, or flag.

## Creative Advancement Scenario: a merge that documents itself

**User Intent:** a contributor wants the documentation of a capability to reflect
their merged change without editing a docs file.

**Current Reality:** the capability's surface page was last transcribed by hand
and now trails the merged code.

**Natural Progression:**
1. The contributor merges the PR; the platform emits the merge event through the
   existing ingress.
2. The workflow folds the event into the becoming-model (Analyze), which now
   reflects the merged capability.
3. It resolves the affected surface (Plan) and re-renders it deterministically
   (Execute), preserving the surface's curated map placement.
4. Anything it could not ground — a version it could not read, a route not yet
   present — renders as an open gate (Knowledge).

**Achieved Outcome:** the reader arrives to a surface already current with the
merge, and every unresolved fact is standing in the open, not silently guessed.

**Supporting Structures:** the MightyEagle ingress (Monitor), the becoming-model
(Analyze), surface resolution (Plan), deterministic transcription (Export), and
the open-gate ledger (Knowledge).

## Export — where this workflow is realized

- **First realization:** Atlas
  (`rispecs/atlas/00-atlas-documentation-entity.spec.md`) is the entity that runs
  this workflow for the docs layer. This spec is the workflow; Atlas is its first
  keeper.
- **Reused grounding:** `foundations/event-driven-documentation/` names the
  academic fields this workflow stands on and crosswalks the existing packets it
  reuses.

## Open Gates

- **Event coverage:** `.github-hooks/pull_request` and `.github-hooks/release`
  do not yet exist in the worktree; PR-merged and release triggers depend on
  opening them (`jgwill/Miadi#529` G1).
- **Subscription mechanism:** that a read-only handler can run alongside the
  dispatcher at the `.github-hooks/<event>` seam is a design assumption to
  validate against the ingress spec.
- **Model persistence:** rebuilt-per-render vs. persisted-between-events is
  undecided; the fold semantics are written to allow either.

## Related

- `jgwill/Miadi#530` — event-driven documentation workflow (this spec's tracking issue, next-cycle goal)
- `jgwill/Miadi#529` — Atlas, the documentation entity (first realization)
- `jgwill/Miadi#493` — MightyEagle docs surface (transcription doctrine)
- `jgwill/Miadi#402` — MAPE-K autonomic architecture in runtime specs
- `jgwill/Miadi#135` — Adequate EDA (event-driven architecture) research
- `jgwill/Miadi#456` — Episode 099 webhook review-loop pack
- `jgwill/Miadi#499` — package substrate map (a fold source)
- `jgwill/Miadi#503` — consolidate the MightyEagle phase into main (docs surface)
- Foundation: `foundations/event-driven-documentation/`
