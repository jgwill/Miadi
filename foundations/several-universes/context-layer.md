# Context: words, fields, sources and neighbours

## The words

They are settled in [`../universe-and-perspective-vocabulary/universe-series-season-episode.md`](../universe-and-perspective-vocabulary/universe-series-season-episode.md): universe, series, season, episode, chapter, canon. This packet uses them and does not define them again.

## The fields

The question was cut into five fields that do not overlap. One research agent took each.

| field | the question it answers | prefix | page |
|---|---|---|---|
| serial form and cataloguing | what the levels are, and how each is numbered | SF | [`serial-form-and-cataloguing.md`](./serial-form-and-cataloguing.md) |
| shared worlds and who decides | what belongs to a world, and what each maker keeps | SW | [`shared-worlds-and-who-decides.md`](./shared-worlds-and-who-decides.md) |
| separation, identity and moving | how spaces are kept apart, named and moved | SI | [`separation-identity-and-moving.md`](./separation-identity-and-moving.md) |
| places, readers and refusal | how a place is given, and what the others are told | PR | [`places-readers-and-refusal.md`](./places-readers-and-refusal.md) |
| knowing which one you are in | how a person or an agent knows its space, and what errors happen | KW | [`knowing-which-one-you-are-in.md`](./knowing-which-one-you-are-in.md) |

A sixth page, [`reading-across-universes.md`](./reading-across-universes.md) (RA), follows up a risk that two fields raised and could not test. A seventh, [`relations-between-universes.md`](./relations-between-universes.md) (RU), answers a question Guillaume asked after the synthesis was written.

Each finding keeps its prefix everywhere: in these pages, in [`synthesis.md`](./synthesis.md) and in the specifications.

## The sources

- Each field has its own `<field>.sources.yaml`. [`source-ledger.yaml`](./source-ledger.yaml) joins them all.
- `verified: true` means the agent opened the source and found the claim in it. A snippet, an abstract or a memory is `false`, and `via` says which.
- Quotations were checked a second time by a script, against the page at its address. The result is in `synthesis.md`.

## How it was made

1. What the coordinating agent expected was committed first: [`PREDICTIONS.md`](./PREDICTIONS.md).
2. Five agents (Claude Opus 5.6) searched in parallel. None was given the expectations. Each read the draft specifications only after writing its findings, then said where it disagrees.
3. The synthesis compares the fields, the expectations and the drafts.

## Neighbours in this folder

| packet | what it already holds, not repeated here |
|---|---|
| `universe-and-perspective-vocabulary/` | the word "universe", storyworlds, and the three perspectives |
| `resource-addressing-and-terminal-hypermedia/` | persistent identifiers and local-first software |
| `reciprocal-session-sharing-and-steering/` | delegated rights, the identity of agents, consent to third-party material |
| `wampum-narrative-engine/` | Indigenous data sovereignty |
| `bounded-contexts-and-integration-contracts/` | contracts between two systems |

## Who uses it

- `rise://jgwill/Miadi/rispecs/several-universes/SPEC.md` (jgwill/Miadi#1416)
- `rise://jgwill/miadi-orchestration-kit/rispecs/several-universes/SPEC.md` (jgwill/miadi-orchestration-kit#313)
- Issue jgwill/Miadi#1264
