# Several universes: kin

> Speaks for `./SPEC.md`. What it came from, what it relies on, what relies on it, what walks beside it, and who holds the decisions it touches.

## Came from

| relative | where it lives | what it gave |
|---|---|---|
| Guillaume's take of 2026-12-24 | Episode 587 (miadi-chronicle://587) | the ask: a universe of one's own, a title, an episode 1, going from one to another |
| Guillaume's take 261224215058 | Episode 587 | characters who come from another universe, and an episode shaped by one of Jerry's (V28 to V33) |
| jgwill/Miadi#1264 | the issue | Jerry's place on gaia, and its mirror on their machine |
| jgwill/Miadi#676, Episode 350 (miadi-chronicle://350) | the rulings of 2026-09-22 | "universe" is what a creator makes |
| The research | `../../foundations/several-universes/` | five fields, two follow-ups, and the sixteen changes (CH1 to CH16) that made the second version and the part on relations |
| The vocabulary foundation | `../../foundations/universe-and-perspective-vocabulary/universe-series-season-episode.md` | the word for each level, with its sources |

## We rely on

| relative | where it lives | what it asks of us |
|---|---|---|
| Episode and chapter, and their numbers | `../episode-addressing/` | Its rule is kept. Numbers begin at 1 in each series, and that is written there when A1 is built |
| The address grammar | `../miadi-chronicle-dsl/SPEC.md` | A new scheme gets a section there before any parser reads it |
| Trust between accounts | `../community/10-trust-between-accounts.spec.md` | Its rule that `admin` reaches nothing by itself, and its choice of a relation on the wheel, are used here as they are |
| Who sees which part of an episode | jgwill/Miadi#1367, pull request jgwill/Miadi#1369, not merged | It says what three readers see inside one episode. Here a place in the universe comes first, and its rule applies after |
| Who made an episode | `../episode-participants/` | The makers are recorded there today. Credit (V21) adds the name a maker chose, and who answers for an agent. It is written there when A5 is built |
| The wheel's store | jgwill/medicine-wheel, `src/storage-provider/` | One store is one folder today (`MW_DATA_DIR`). How one host serves several is decided there, by an issue there |
| The wheel's edges | jgwill/medicine-wheel, `app/api/edges/` | Both ends must be in one store, and an ordinary edge is one for each pair. A relation between universes is a node here for that reason (V31) |

## Relies on us

| relative | where it lives | what we owe it |
|---|---|---|
| Sessions in several universes | jgwill/miadi-orchestration-kit, `rispecs/several-universes/` | The resolver's order (V14), the address (V9, V10), the rights on the folders (V23), and what a refusal says (V3) |
| The two kinds of agents | jgwill/Miadi#1264, jgwill/Miadi#1233 | A place given to the agent itself (V2), and the person who answers for what it makes (V21) |
| The factory on several hosts | jgwill/Miadi#1098 | One home, and a move that is proven (V15, V16) |

## Walks beside

- miadisabelle/story-architect-foundational-package. A story's world lives inside one story there. If several stories come to share one, that is a universe in this sense (OQ6 of the foundation). Nothing is proposed for it here.
- `../ncp/`. "Universe" there is a class of Dramatica, an outside vocabulary, and is not this word.

## Holds a decision

| decision | who holds it |
|---|---|
| Q1 to Q4 of `SPEC.md` | Guillaume |
| the first text of the terms (V18), Q8 to Q11 | Guillaume and Jerry |
| what Jerry's universe is called, holds and opens | Jerry |
| how one host serves several wheel stores, and whether an edge may one day reach another store | jgwill/medicine-wheel |
