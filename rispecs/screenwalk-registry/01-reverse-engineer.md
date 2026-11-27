# 01 — The registry as found, 2026-11-27

Read at the source: the chronicle at `/srv/miadi/episodes/miadi-chronicle` (repository `/srv/miadi/episodes`, commit ac981c6e), jgwill/Miadi at origin/main 51030511, jgwill/medicine-wheel at a6caae8.

## Where the records are

- 29 registrations, all at `miadi-chronicle/2026-11-14-episode-257-shared-spark-the-album-of-two-creators-who-share-sparks/captures/screenwalk-<id>/registration.json`, each with a `screenwalk.json` beside it. No other episode holds a registration. All 29 are `miadi.screenwalk-registration/2`, none is a test record, none has a `testimony/` folder, and none stores a transcript path.
- The brief's path, `/miadi-chronicle/257/notes/screenwalks/<id>.md`, does not exist. There is no `notes/` folder in Episode 257.
- Their 52 relations: `correlates` 35, `reviews` 8, `continues` 5, `subject` 4. Targets: miadi-chronicle://257 15 times, then miadi-chronicle://44, miadi-chronicle://564 and miadi-chronicle://120 4 times each, miadi-chronicle://570 and miadi-chronicle://576 3 times, miadi-chronicle://580 twice, miadi-chronicle://550, miadi-chronicle://575, miadi-chronicle://250, miadi-chronicle://255 and miadi-chronicle://577 once, 6 other walks, 3 issues, 3 handles. The walks are about many episodes. One episode stores them all.
- 16 older screenwalk records (`screenwalk.json`, jgwill/Miadi#707, no registration) sit in 9 other episodes: 120 (5), 550 (4), 044, 057, 250, 564, 567, 568, 572 (1 each). They are not in the registry.

## What the episode folder decides today

The folder is more than storage. Each line below is code on main:

| What | Where | What the folder does |
|---|---|---|
| Where a record is read | `lib/screenwalk-registry.ts` `listRegistrations` | scans every episode folder's `captures/screenwalk-*/` |
| Where a record is written | `saveRegistration(episodeDir, …)`, `app/api/screenwalks/registrations/route.ts`:134 | the new record's path is built from the entry's episode |
| What a record must have | `toScreenwalkRegistration` (schema, line 1103) | returns null with no `episode`: a record without a keeper cannot be read |
| What an entry must say | entry spec, line 2157 | `episode` is required: "the episode that keeps it" |
| What an amendment may not change | `AMEND_ENTRY_CONTROL` (line 2700), route.ts:184 | `episode` is a control field, never a part. "the walk is kept by …; an amendment does not move it" |
| What a relation means | `subject` kind (line 453) | "an episode, issue or work the walk is about, apart from the episode that keeps it" |
| Who reviews | `rightsFor(global, episodeFolder)` | a facilitator of a circle of the keeper episode reviews its records |
| What the episode gathers | `relationsTowardEpisode`, line 438 | skips every record the episode does not keep: a walk kept elsewhere that relates to 257 would not be gathered |
| Where approved names go | `syncScreenwalkRecord` | writes `screenwalk.json` into the keeper episode, so its room's Screenwalks card shows the video |
| Where recordings are served from | testimony route, line 25 | resolves inside the keeper episode's `captures/` |
| What the record page says | schema line 2022 | "Kept by episode folder: …" |

Readers of `captures/screenwalk-*/screenwalk.json` in an episode, which a move touches: `GET /api/chronicle/episodes/<ref>/screenwalks` (public), `app/chronicle/components/EpisodeScreenwalks.tsx`, `lib/chronicle-room.ts`, `@miadi/inquiry-weave` `captures.ts` and `mint.ts`, `@medicine-wheel/episode-vessel` `room.ts` (the room shows `captures/screenwalk-*/screenwalk.json`). Ten chronicle files outside `captures/` cite `captures/screenwalk-2611…` paths.

## The audit chain, checked where the code can check it

Iggy's chain (from the brief) and what the source shows:

1. The founding brief deferred storage ("episode-attached where the factory's pattern calls for it"). Iggy-side text, not re-read here. The code's header confirms the outcome: the registry reads and writes each record "where each one lives, `captures/screenwalk-<id>/registration.json` in its episode".
2. The example's container became the class's container. Confirmed by the store: 29 of 29 in 257.
3. The diagnosis of 2026-11-21 was filed as a missing field, and the remedy added a relation. Confirmed: the `subject` kind exists and is defined against the keeper. `rispecs/screenwalk-entry-door/05-episode-gathering.spec.md` (2026-11-26) still reads "the registrations of the walks the episode keeps".
4. Schema /2 requires `episode` and the amend parts omit it. Confirmed (table above).
5. The entry-door spec v2 canonized "the act that places a walk in Episode 257". Iggy-side text, not re-read here.
6. The founding design never prescribed storage inside an episode. The chronicle shows the earlier sign of the same model in Episode 550's drawing (`08-model.md`).

## Where the cycle meets its limit

Every view of a walk and every right over it passes through one folder. A walk about Episode 564 is reviewed by Episode 257's facilitators, gathered only if 257 keeps it, and its approved names land in 257's room. Moving one record means rewriting its path, its rights and its gathering at once.
