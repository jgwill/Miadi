# Synthesis — HAWK as the Foundation of Miadi A2A v2

**Date:** 2026-08-20

## What HAWK contributes

HAWK gives Miadi A2A v2 a coherent responsibility map: User intake, Workflow
control, Operator execution, Agent lifecycle, and Resource access. Its sixteen
interfaces name where those responsibilities meet. CreAgentive then shows why
the separation matters for narrative work: persistent state, layered goals,
candidate selection, specialized writing, and explicit termination can evolve
without collapsing into one agent prompt.

## What Miadi contributes

Miadi makes those ideas concrete through typed payloads, traceable envelopes,
runtime adapters, authenticated routes, and an episodic-memory schema. These are
not implementation details hidden beneath HAWK; they are Miadi's actual contract
work and should retain their own provenance, tests, and authority rules.

## Load-bearing adoption rules

1. **Preserve layer ownership.** Routes must not become a hidden runtime;
   workflow policy must not leak into transport; provider behavior must remain
   behind resource or runtime adapters.
2. **Treat I1–I16 as architectural names.** Exact payloads, versions, failures,
   and delivery behavior remain independently designed contracts.
3. **Keep narrative specialization above generic coordination.** The rubric,
   story state, Writer, Decision, and Ending roles belong to a narrative
   workflow using A2A—not to the generic envelope itself.
4. **Version state and decisions.** Environment, character memory, evaluations,
   model choice, prompts, and authority decisions need traceable lineage.
5. **Measure before routing.** HAWK's three-model observations are a prototype
   result, not a permanent provider table.
6. **Make termination accountable.** LLM ending checks require deterministic
   bounds and visible human authority where consequences extend beyond drafting.

## Current gap map

| Surface | Grounded today | Still required |
|---|---|---|
| `@miadi/a2a-contracts` | I1–I16 TypeScript vocabulary | runtime validation and compatibility/version policy |
| `lib/a2a-v2` | typed envelopes over the v1 broker | explicit delivery, retry, ordering, and replay contract |
| `app/api/a2a/v2` | authenticated send/inbox/health boundary | authenticated sender identity and stronger conformance evidence |
| episodic memory | rubric and versioned chapter-state interpretation | evaluator provenance and local validation of scoring practice |
| HAWK foundation | primary source, crosswalk, cautions, package distribution | future revision tracking and reproduced measurements |

## Result

HAWK is now legible as a genuine foundation rather than a citation floating
behind the code. It provides the architecture and narrative proving ground;
Miadi provides the enforceable contracts. Holding both truths keeps A2A v2
grounded without overstating what the paper proved.

