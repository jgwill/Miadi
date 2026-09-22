# Intent-understanding

## Why this packet exists now

On 2026-09-22 William filed avadisabelle/coaia-narrative#56:

> I (William) dont like the use of universe in this context, with thime, it feels more that this is a
> perspective rather than a universe and the usage of the word 'universe' is more related to the creator
> itself and the universe it creates. this should be considered in revising whatever we have in the future.

The same vocabulary lives in jgwill/Miadi. He asked for an inventory, not a fix, and for an alternative
proposed in relation to the `foundations/` packets, so that a miadi-chronicle episode can later carry
the change.

## Current reality

- One word carries four senses in this repo (see `inventory.md`). The sense #56 concerns — three
  readings of one event — spans 111 files and 945 hits in code, specs and public pages.
- The code already types each "universe" as a `UniversePerspective` (`miadi-code/src/types.ts:112`,
  `mcp_server/src/types.ts:10`).
- On 2025-12-13 William wrote that the three worlds are "abstract class types", not universes, and
  held the question open on purpose (`stories/multiverse_3act_2512012121/README.md:4`, `d31024db`).
- The terminal runtime already moved its own "universe" to `domain` and reserved the word
  (`rispecs/tide-runtime/00-tide-runtime-master.spec.md:43-45`).
- `foundations/wampum-narrative-engine/perspectival-narratology-and-prompt-layering.md` already models
  several co-valid readings of one anchor as `RelationalPerspective`.

## Desired outcome

A vocabulary decision exists that the next chronicle episode can enact: one term for the three readings
of an event, grounded in named fields, with "universe" kept for the world a creator makes, and a
migration map that says which surfaces change, which keep the word, and which are records that stay.

## Audience

- William and Guillaume, who decide the word.
- Agents and contributors who read `types.ts`, the MCP schemas and the `llms-*` guidance, and who
  learn the model from its names.
- The chronicle episode that will tell how the word changed.

## Decisions this packet supports

1. Which term names the three readings (the candidates and their grounding are in `synthesis.md`).
2. Where "universe" stays: creator-made worlds (E1), Dramatica's class (E2), dated records (F).
3. The migration order for outward surfaces (HTTP, MCP, published packages, persisted keys).
