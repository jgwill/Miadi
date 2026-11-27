# 04 — Relations, mentions and the gathering

## Relations

The kinds stay `reviews`, `continues`, `correlates`, `subject` (`RELATION_KINDS`). A relation's target is an address. An episode is addressed `miadi-chronicle://<n>` and compared as a number (0257 is 257). A folder name is never written as a target by the door, and the 29 records carry none.

- **A mention is a relation.** When a walk mentions an episode, the registrant records it as `subject` when the walk is about the episode, or `correlates` otherwise. Whether mentions deserve a kind of their own joins Q1.
- **SharedSpark association to Episode 257** is a relation of kind `correlates` to miadi-chronicle://257 with a label opening "SharedSpark possibility:". This is how a walk is associated to 257, and the only way. Q1 (Guillaume) may name a dedicated kind. The gathering then groups by kind instead of the label's heading and stays the same read.

## The gathering (Episode 257's view, and every episode's)

`relationsTowardEpisode(all, episode)` keeps the behaviour of `rispecs/screenwalk-entry-door/05-episode-gathering.spec.md` with one change: it reads **every record in the registry**. The filter that skipped records the episode does not keep (`found.episodeFolder !== episodeFolder`) goes, because no episode keeps any. A relation counts when its target names the episode by number. Test records stay out. Gates stay as built (jgwill/Miadi#1093, jgwill/Miadi#712).

### Scenario: Episode 257 after the migration

- Given the 29 records in the home, unchanged except for schema `/3`,
- when a signed-in person opens miadi-chronicle://257,
- the card "Related here by its walks" reads 15 relations held by 8 walks: "SharedSpark possibility · 10" (2611260648: three timeframes, 2611260729-002: four, 2611260827: three) and "Reviews this episode · 5", as on 2026-11-26.

## The episode room's Screenwalks card

It lists, read at request time:

1. Every registered walk with at least one relation naming the episode, with the relation's words ("is about", "correlates with"), its video and its approved title, from the registry's `screenwalk.json`.
2. The episode's own `captures/screenwalk-*/screenwalk.json` files of walks the registry does not hold (the 16 older records of jgwill/Miadi#707), as today. They join the registry only when someone registers them.

After the migration, 21 of the 29 walks have no relation to 257 and leave 257's card. This is the design: 257 holds SharedSpark possibilities, not storage. The list of the 21 goes to Iggy and Guillaume (`07-migration.md`, M7), and any of them relates to 257 only by a registrant's act.

The public door `GET /api/chronicle/episodes/<ref>/screenwalks` answers the same two lists, with today's visibility: what `screenwalk.json` shows publicly stays public, and registrations stay behind sign-in.

## In the wheel

Relations with an episode target are projected as edges after each write (`06-medicine-wheel.spec.md`). The record stays the source. An edge is recomputed from it, so renaming an episode folder re-projects and never touches the record.
