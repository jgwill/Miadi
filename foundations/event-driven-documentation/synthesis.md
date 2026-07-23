# Synthesis — Event-Driven Documentation

The workflow composes five fields. Two are grounded here; three are reused. The
synthesis is how they compose — not a concatenation of field summaries.

## The composition

**Events are the authorship signal (EDA).** Event-Driven Architecture treats a
significant change of state — a merge, a release — as an event that other
components react to, decoupling the producer from the consumers. Applied to
documentation, the platform's existing event stream becomes the authorship
signal: the documentation reacts to events instead of being scheduled or
hand-edited. The decoupling matters — the workflow is a *subscriber*, so it adds
no coupling to the systems that emit the events.

**The loop shape is autonomic (MAPE-K).** Autonomic computing frames a
self-managing system as a loop — Monitor, Analyze, Plan, Execute — over a shared
Knowledge model. The event-driven documentation workflow is that loop applied to
a docs layer: monitor the event stream, analyze events into becoming-model
changes, plan the affected surfaces, execute a deterministic re-render, all
against the knowledge model. Naming the loop MAPE-K aligns the workflow with the
same tradition `jgwill/Miadi#402` brings into the runtime specs, so the docs loop
and the runtime loop share vocabulary.

**The model is a provenance chain (reused).** The becoming-model and the
open-gate ledger are provenance artifacts — every rendered fact traces to the
event or file that grounds it, and what cannot be traced is named, not invented.
This is exactly what `foundations/knowledge-organization-archives-and-provenance/`
grounds; the workflow inherits that footing rather than re-deriving it.

**The surfaces are an exposure layer (reused).** The rendered output — the Atlas
map, the surface pages — is an information-visualization and exposure problem:
progressive disclosure, visual hierarchy, audience-aware presentation. That field
is already grounded in `foundations/content-visualization-and-exposure/`; the
workflow's render contract consumes it.

**The subscriber sits beside the herd (reused).** The workflow runs as a
read-only agent alongside the MightyEagle herd — autonomous and reactive, but
never dispatching. Why a subscriber and not a participant is a multi-agent
orchestration question, grounded in
`foundations/multi-agent-systems-and-software-orchestration/`.

## Why this composition advances rather than oscillates

Each field resolves one contract of the workflow, and the contracts build on each
other: EDA gives the input, MAPE-K gives the loop, provenance gives the model,
visualization gives the output, orchestration gives the placement. There is no
field that requires another to be re-opened — the composition advances toward a
workflow that is current by construction. Re-researching the three reused fields
would be the oscillating move; crosswalking them is the advancing one.

## Boundaries

- This synthesis grounds *why the workflow is shaped this way*. It does not
  specify the fold/render data structures — that is the RISE spec's job.
- The `training-knowledge` verification status means the EDA/MAPE-K sources are
  named from established literature and should be live-verified before this packet
  is transmitted outside the repo.
