# Live Movement Interpretation

**Date:** 2026-11-29 · **Method:** `deep-research-foundations` · **Status:** **stub**: intent and field
decomposition written, lanes not run yet
**Verification:** mixed. 4 sources checked live this session (`source-ledger.yaml`), the rest carried
from the sibling packet, where they were live-verified on 2026-08-16
**Grounds:** `@miadi/movement-interpretation` 0.1.0 (new, unpublished) and `interpret.ts` in
`@miadi/movement-conductor`, both on jgwill/Miadi branch `claude/orpheus-companion-specs-g7tg4b`
**Specification it supports:** jgwill/miadi-orchestration-kit
`rispecs/orpheus-episode-companion/04-live-movement-interpretation.spec.md`
**Sibling:** [`../movement-capture-and-networked-musical-expression/`](../movement-capture-and-networked-musical-expression/).
That packet grounds the wire, the sensor, the record and the mapping as Wekinator does it. This one
grounds what comes after: a model trained on a person that answers while they move, on a phone or
beside it, at three speeds, and a musical agent that acts on the answer.

## Read in this order

| file | what it holds |
|---|---|
| [`intent-understanding.md`](./intent-understanding.md) | the person's words, why this packet exists, the decisions it must support |
| [`context-layer.md`](./context-layer.md) | shared terms, the five field lanes with their briefs, what is already known |
| [`source-ledger.yaml`](./source-ledger.yaml) | the sources so far and their verification state |

`synthesis.md` is written once the lanes have run.

## Assignments

| responsibility | holder | persona type | delegator |
|---|---|---|---|
| SR1 intent | Guillaume (his words, quoted); drafted by the lead seat as proposed | the person asking | — |
| SR2 decomposition and briefing | lead seat of the session of 2026-11-29 | lead seat | Guillaume |
| SR3 field research | not yet held: one lane per field in `context-layer.md` | research lane | lead seat |
| SR4 gap finding | not yet held | a seat that did not write the lanes | lead seat |
| SR5 sources and verification | not yet held, except the 4 sources checked live this session | a reader that did not write the claim | lead seat |
| SR6 synthesis | not yet held | lead seat | — |
| SR7 placement and distribution | lead seat: this folder, `@miadi/foundations` on its next release | lead seat | — |
| SR9 decisions the packet cannot make | Guillaume and Jerry: which providers are kept, the latency each tier is held to | the people who hold them | — |

Accountable holder: the lead seat of the session that opened the packet, until a lane takes it up.
