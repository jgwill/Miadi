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

## Extension, 2026-11-30

### Why now

On 2026-11-30 Guillaume asked that this packet be extended with "what my  engineer insight in the dance
points points toward", and said it "will also give room to" the Story Architect, "constructing narrative
universe inside of it" (GW1 in `universes-domains-and-the-engineer.md`). The insight is in his recording of
2026-11-29: whatever universe a creator makes, an engineer is needed, and the domain of ceremonial
technology (GW4, GW5).

### Current reality

- D1 and D2 are applied in ten repositories. "universe" is free for what a creator makes.
- The factory has three domains since jgwill/Miadi#815, and the word `domain` also names the terminal
  grouping D3 ruled on. A sibling packet reads D3 as covering both (EF7).
- The insight is unfinished in the recording. The factory mail seat asked him what the engineer does, and
  no answer is recorded (EF11).
- The Story Architect holds one story per document, with its world elements inside it. Nothing holds a
  universe that several stories share (EF13, EF14).

### Desired outcome

A page exists that the next work on universes can start from: his words kept verbatim with their time,
the three words (universe, domain, perspective) set beside each other with their sources, each reading
marked as a reading, and the questions only he can answer listed once.

### Audience

- Guillaume, who answers OQ1 to OQ6.
- The sessions that will work on the Story Architect and on Episode 583, so they quote his words and
  not a reading of them.
- The stewards of `foundations/tracing-provider-vocabulary/`, for EF7.

### Decisions this extension supports

1. What the engineer is and does in a universe (OQ1, OQ4).
2. Whether `domain` keeps two senses or one of them takes a qualifier (OQ5).
3. Whether a narrative universe in the Story Architect is one story's world or a thing several stories
   share (OQ6).

## Extension, 2026-12-24

### Why now

On 2026-12-24 at 20:33 Guillaume asked for the factory to hold several universes, so that another creator, Jerry
for example, has their own, with its own title and its own episode 1. He asked for the research first, so that each
level has a name everyone uses the same way, and for specifications with diagrams that start from it.

### Current reality

- "universe" is free for what a creator makes (D1, D2). Nothing said what sits inside one.
- Every episode of the factory carries the same `series` value, and nothing holds a universe.

### Desired outcome

One page names each level with its source, says where a word changes size from one field to another, and lists
what only Guillaume can answer. Two specifications use its words and link back to it.

### Audience

Guillaume first, then Jerry and Sugi, who read the two specifications, and the sessions that will build them.
