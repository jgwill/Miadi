# 03 — The record and its home

## The ask

Where, concretely, in the factory's structure should the root live? Four forms were weighed against the five properties (`02-intent.md`).

## The forms weighed

| | Form | P1 path | P2 no keeper | P3 relations | P4 pages | P5 episode changes | Beyond the properties |
|---|---|---|---|---|---|---|---|
| **O1** | A folder at the chronicle's root, beside the episode folders (`miadi-chronicle/_screenwalks/<id>/`, after `_staging_for_new_episodes/`) | holds | holds | holds | holds | holds | Every tool that reads the chronicle root as a list of episodes must learn to skip it, and the room's file door (`rise://jgwill/episodes/miadi-chronicle/<folder>/…`) would treat it as an episode. It keeps the registry inside the namespace where "a folder here is an episode", the reading habit that produced the error. |
| **O2** | A registry home of its own outside the episode tree: `/srv/miadi/episodes/miadi-screenwalks/<id>/`, beside `miadi-chronicle/` and `miadi-studio/` in the same git repository | holds | holds | holds | holds | holds | Same repository, same landing (`landPaths` on `/srv/miadi/episodes`), same daily and weekly backups. The studio is the precedent: compositions live in `miadi-studio/<agent>/<slug>`, are addressed by ref, and link to episodes both ways (jgwill/Miadi#622). |
| **O3** | A new episode created as the registry's home (Guillaume's suggestion, 2026-11-27) | **fails**: every path is `<new episode folder>/captures/screenwalk-<id>/` | **fails** in substance: the keeper field stays and is always that episode | holds | holds | **fails**: renaming or renumbering that episode moves every record, removing it deletes them | It moves the container from 257 to another episode. The episode would also show every walk as held in its room. An episode as the home still makes an episode the container. |
| **O4** | The Medicine Wheel's store: a screenwalk-registration family in `@medicine-wheel/storage-provider` (jsonl and Neon), served by the wheel, read through `@medicine-wheel/client` | holds by construction | holds | holds only if relations are a list on the record. The wheel's existing single fields (`CaptureRecord.episode_path`, the diary's `chronicle`) repeat the keeper's shape | holds once the client has the methods | the record holds. Projections keyed `chronicle:<folder>` break on a rename | A major refactoring now: `06-medicine-wheel.spec.md`. |

## Recommendation: O2

The record's home is `/srv/miadi/episodes/miadi-screenwalks/` (proposed variable `MIADI_SCREENWALKS_DIR`, proposed name `miadi-screenwalks`, Q4), one folder per walk: `<id>/registration.json`, `<id>/screenwalk.json`, `<id>/testimony/`.

Reasons, by property:

- P1 and P5 hold structurally: the home is not inside `miadi-chronicle/` at all, so nothing that lists, renames, renumbers or removes an episode folder reaches it.
- P2 and P3 hold by schema `/3` (below). The home adds nothing that could act as a keeper.
- P4 holds: the registry module reads one directory.
- Of the four forms it changes the least beyond the properties: the git landing, the revision guard, the backups and the `:3335` server's local reads stay as they work today, and only the path the registry module builds changes.
- It leaves O4 open: the wheel holds the index entry and the relation edges now (`06`). If authority later moves to the wheel, the home is one folder with one record per id, the simplest thing to load.

O1 is the next-best: it holds the five properties and fails only on the reading habit. O3 fails P1, P2 and P5. O4 is a direction for the wheel, not the home for this refactoring.

The choice is Guillaume's (Q2). The issue records it as open.

## Schema `miadi.screenwalk-registration/3`

What changes from `/2` (`@miadi/episodic-memory-schema`, `screenwalk-registration.ts`):

| Field | `/2` | `/3` |
|---|---|---|
| `episode` | required, "the episode folder that holds it" | **removed**. Nothing replaces it as a keeper. The record's identity is `reference` (`miadi-screenwalk:<id>`) and its place is `<home>/<id>/`, derived from the id. |
| `relations` | typed links. `subject` is "apart from the episode that keeps it" | unchanged in shape. `subject` reads "an episode, issue or work the walk is about". Every episode a record reaches is here. |
| `testimonies[].file` | relative to the episode vessel (`captures/screenwalk-<id>/testimony/…`) | relative to the registration's folder (`testimony/…`) |
| `schema_history` | exists | the migration adds `{ from: "/2", to: "/3", at, by, note, moved_from }`. `moved_from` is the former storage path, kept as provenance. It is not a relation and no reader treats it as one. |
| `timeline.episode` | optional, unused in the 29 | unchanged: it describes the video's timeline, not a keeper |

Reading: `toScreenwalkRegistration` reads `/2` (and ignores `episode`) and `/3`, so the migration can run in steps. Writing: `/3` only.

Entry: `episode` leaves the required parts. An entry that gives `episode` is refused, with the fix in words: "a registration has no keeper episode. Relate it instead: relations: [{ kind: "subject" or "correlates", target: "miadi-chronicle://<n>" }]". The kind matters, so the door does not convert it silently.

## Scenario: a walk registered without an episode

- Given a new upload `screenwalk-2611280900` with its video URL and who registers it, and no episode,
- when the entry is checked, the door answers *new registration* at `miadi-screenwalks/2611280900/registration.json`, writing nothing,
- and when it is written, the record exists at revision 1 and appears on `/screenwalks`. No episode page shows it.
- When the registrant later adds `{ kind: "correlates", target: "miadi-chronicle://257", label: "SharedSpark possibility: …" }` through the amend route, revision 2 is written at the same path, and Episode 257's card shows the relation at the next read.
