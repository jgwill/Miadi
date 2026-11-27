# 08 — The model: Episode 550's ERD examined, and the revised model

## The address used

`rise://jgwill/episodes/miadi-chronicle/2026-10-01-episode-550-the-screenwalk-as-a-media-type/diagrams/screenwalk.erdf.json`

The factory's open door resolves it to the room of Episode 550 (miadi-chronicle://550): `/api/chronicle/open?uri=…` answered 302 to `/chronicle/2026-10-01-episode-550-the-screenwalk-as-a-media-type?file=diagrams%2Fscreenwalk.erdf.json` on 2026-11-27. The system around it is `diagrams/screenwalk.sysdf.json` in the same folder (drawn as `diagrams/screenwalk.sys.md`). Episode 550's `episode.yaml` records no `rise://` address for its diagrams. The address was composed from the door's rule for specs kept in a chronicle vessel (`riseVesselLocation`, owner `jgwill`, repository `episodes`, path `miadi-chronicle/<folder>/…`).

## What the diagram draws

History (chronicle repository): version 1 on 2026-10-01 (5758b415, "the screenwalk drawn as a system"), version 2 (41c747ee, Result, Breakdown), version 3 on 2026-11-21 (14f24de6, "the screenwalk registry drawn"), then the registration machine and the feed (ea01a815, 0568ad5e, 40c2e142).

- `Episode ||--o{ Screenwalk : "holds"`, cardinality 1:N.
- `Screenwalk.episode_dir`, a foreign key to `Episode.episode_dir` (the folder name, `YYYY-MM-DD-episode-NNN-slug`), nullable.
- `Episode`: "A Miadi Chronicle episode vessel; holds the screenwalk's review, script and diagrams."
- `Registration`: described by its path, "captures/screenwalk-<id>/registration.json", that is, inside the episode that holds the screenwalk. `Screenwalk 1:1 Registration`.
- No `Relation` entity. Schema `/2` has `relations`. The drawing has none, and `Route.ref` is its only pointer outward.

## Verdict: (b) the design was wrong from there

The diagram draws the model that was built, and draws it faithfully. A screenwalk belongs to zero or one episode, keyed by the episode's folder name, and the episode holds it. The nullable key lets a walk exist with no episode, but never with two. A walk about Episode 564 that is also a SharedSpark possibility for Episode 257 has no place in this model except as an exception. That is the keeper-episode error, visible in the first version of 2026-10-01, when Episode 550 held its own walks and "holds" described what was true of that one episode. Version 3 drew the registry inside the same containment on 2026-11-21, the same day the flaw was diagnosed as a missing field.

One defect is in the drawing itself, secondary to the verdict: it omits the relations the schema already held, so even the remedy of 2026-11-21 is not visible in it.

## The revised model

`diagrams/screenwalk-registry.erdf.json` in this folder (`rise://jgwill/Miadi/rispecs/screenwalk-registry/diagrams/screenwalk-registry.erdf.json`, pinned to its commit in jgwill/Miadi#1112 until merged). stateloom `validate_erd`: "ERD 'ScreenwalkRegistry' is valid", 22 entities, 28 relationships.

What it changes from Episode 550's version, and nothing else:

| Change | Why |
|---|---|
| Removed `Episode 1:N Screenwalk "holds"` and `Screenwalk.episode_dir` | P1, P2 |
| `Episode` keyed by `number`. `folder` is a mutable attribute no record stores. | P5 |
| Added `Relation` (`Registration 1:N Relation`, `Relation N:1 Episode` "names", `Relation N:1 Screenwalk` "names another walk") | P3: the only way a record reaches an episode |
| Added `Amendment` (`Registration 1:N Amendment`) | The amend route of jgwill/Miadi#1102, which never moves a record |
| Added `WheelCapture` (`Screenwalk 1:1 WheelCapture`, proposed) | The wheel's index entry, a projection (`06`) |
| `Registration` described by the registry home. `Testimony.file` relative to the record's folder. | P1 |

Two things the tool cannot draw yet, noted on the entities: an optional end of a relationship (most relations name no episode, a walk can exist before its wheel entry), and the episode page's gathering, which is a view and not an entity. Both limits were named for stateloom on 2026-11-21 (Episode 550, `stateloom-cross-system-recommendation-261121.md`).

Episode 550's drawing is left as it stands: it is the record of what was designed. Whether Episode 550's system should name this revised ERD as its successor is a step of the issue.
