# Intent Understanding — Wampum Narrative Engine

> Why this packet exists and what structural tension it resolves. Date: 2026-06-15.

## Why now

The repo committed to a foundation it had not researched. `ncp-story-studio/AGENTS.md` declares
"Wampum Narrative Engine + Narrative Context Protocol → Holistic Narrative Context Protocol" as its
foundation, and a working artifact already exists (`pto-wampum-belt-sequencing-non-linear-storytelling2606`,
a Gemini-backed app with a complete belt data model). The discovery that the engine *is real and
already specifies a perspective system* changes what the NCP story-studio package should become. This
packet closes the gap between a named foundation and a grounded one before any derived package is built.

## Who this is for

- **Engineers** extending `ncp-story-studio` — they need the schema bridge and the perspective-layering
  contract.
- **Stewards / Kherix** — they need the academic spine (Haas, Archibald, CARE/OCAP) so the work is
  intellectually and ethically sound.
- **Narrative designers / AvaClaw** — they need the relational framing: belts are living agreements,
  not static data, and reading is performance.
- **Future agents** onboarding to this branch — they need one place that says what the Wampum Narrative
  Engine is and why it sits beside NCP.

## Desired outcome

A derived NCP story-studio capability that can hold a story as a **belt**: a non-linear, spatially
addressed, multi-perspective, living record — alongside (not replacing) the linear NCP `Storyform`.
Concretely:
- A schema that round-trips between NCP `Storyform` and the Wampum belt model.
- A prompt-layering contract that generates perspective-specific readings (ELDER/HOST/GUEST/OBSERVER)
  for any narrative anchor.
- Governance constraints that keep the work inside relational accountability.

## Current reality

- NCP work in-repo is Western/Dramatica-shaped: linear `sequence`, four throughlines (`i/you/we/they`),
  binary dynamics, subtext/storytelling split (documented in the holistic-NCP
  `decolonization-protocol-extensions` packet).
- The Wampum engine exists but is an isolated Android/Gemini prototype with no schema contract, no
  bridge to NCP, and no specs in this repo.
- `ncp-story-studio` is spec-only (`AGENTS.md` plus stubs); the Wampum foundation is named but unbuilt.

## Structural tension

| Current reality | Desired outcome |
|-----------------|-----------------|
| NCP models stories as linear, individual-protagonist, conflict-driven, with separable subtext | Stories can also be held as spatial, relational, treaty-driven belts where meaning lives in the reading |
| Wampum engine is an isolated prototype | Wampum is a first-class, schema-bridged narrative mode in the studio |
| "Perspective" = four fixed Dramatica throughlines | "Perspective" = a prompt-layering axis that *generates* relational readings (extensible roles) |
| Belt meanings risk being extracted as flat data | Belt meanings carry custodianship, consent, and living-maintenance status |

The tension is not a defect to patch. It is the generative space of **Two-Eyed Seeing**: NCP is one
eye (Western structural narratology), wampum is the other (relational, spatial, living protocol). The
desired state holds both without collapsing either.

## Decisions this packet must strengthen

1. **Derive, don't replace.** A new `ncp-story-studio` capability adds a Wampum belt mode beside the
   NCP Storyform; it does not rewrite the Storyform.
2. **Perspective as a layer, not a field.** Reading positions become a prompt-layering contract that
   any anchor/beat can be rendered through — extensible beyond the four seed roles.
3. **Living records over static rows.** Adopt `CommitmentLog` semantics (status, maintenance,
   "polishing the chain") so agreements are re-readable and renewable, not frozen.
4. **Governance is load-bearing.** CARE/OCAP constraints and custodianship are part of the schema, not
   a disclaimer.

## What success makes easier downstream

- The derived package can render the same narrative through four (or more) relational voices on demand.
- A treaty/agreement domain (consent gates, MMOT repair, relational ledgers) gets a native narrative
  surface — directly useful to the medicine-wheel / ceremony tooling already in this repo.
- The holistic-NCP vision ("stories as education") gains a concrete, non-linear, decolonial engine
  rather than a slogan.
</content>
