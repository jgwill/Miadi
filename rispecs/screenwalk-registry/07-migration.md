# 07 — Migration outline: the 29 records of Episode 257

Proposal. Nothing here is executed by this session.

## Order of operations

- **M1. Schema `/3`.** `@miadi/episodic-memory-schema` reads `/2` and `/3` and writes `/3` (`03-record-and-home.spec.md`). Tests: a `/3` record without `episode` round-trips through `entryOf`. An entry naming `episode` is refused with the relation to write. Relation edits never change a path. Release the package (issue before publish).
- **M2. The registry reads the home.** `lib/screenwalk-registry.ts` reads `MIADI_SCREENWALKS_DIR` (default `/srv/miadi/episodes/miadi-screenwalks`). For the migration window only, it also reads the old episode paths. On the same id the home wins. All writes go to the home. The gathering drops the keeper filter. The rights rule follows Q3's recommendation. The room card and the public screenwalks door read relations. Built in a worktree, walked on the preview (:3363) against a copy of the chronicle, then deployed to :3335.
- **M3. Before-snapshot.** Save `GET /api/chronicle/episodes/257/relations`, `GET /api/screenwalks/registrations` and each record's JSON. Ask Iggy to hold her seven waiting corrections until M5.
- **M4. The move, one commit.** Under `withChronicleLock`, for each of the 29: `git mv` `miadi-chronicle/2026-11-14-episode-257-shared-spark-the-album-of-two-creators-who-share-sparks/captures/screenwalk-<id>/` to `miadi-screenwalks/<id>/` (registration.json and screenwalk.json). Rewrite each registration to `/3`: drop `episode`, revision N+1, `schema_history` entry with `moved_from` and a note. Land the commit through `landPaths` and push. `git mv` keeps each file's history (`git log --follow`).
- **M5. Close the window.** Remove the old-path read. Deploy.
- **M6. Project to the wheel.** Register the 29 `CaptureRecord`s and their episode edges (`06`). Fail-open: a refusal is reported and the records stand.
- **M7. The 21.** List the walks with no relation to 257 for Iggy and Guillaume. Each relates to 257 only when a registrant writes the relation through the amend route. The migration writes no relation.

## What could break

- **B1. Record URLs.** `/screenwalks/<id>` is keyed by id and does not change. Links into 257's files break: `/chronicle/<257>?file=captures/screenwalk-<id>/…` and `rise://jgwill/episodes/miadi-chronicle/<257>/captures/screenwalk-<id>/…`. Ten chronicle files outside `captures/` cite `captures/screenwalk-2611…` paths. Each is listed at M3, and each one that names a 257 walk is rewritten to `miadi-screenwalk:<id>` or left as history with a note.
- **B2. Episode 257's gathering.** Today it reads only records 257 keeps. After M2 it reads all. It must still read 15 relations from 8 walks, the 10 SharedSpark possibilities first.
- **B3. Title approval writes "to the screenwalk's record in the episode".** `syncScreenwalkRecord` writes approved names into the keeper episode's `screenwalk.json`. Retargeted to `<home>/<id>/screenwalk.json` at M2. An approval landing between M2 and M4 goes to the home and is moved over nothing.
- **B4. 257's room card.** The 21 unrelated walks leave it (by design, `04`). Said in the report to Guillaume and Iggy before M4.
- **B5. Review rights.** Facilitators of 257's circles review all 29 today. After Q3's rule they review the 8 related to 257. A reviewer of the 21 must come from the walk's own circle or a related episode's.
- **B6. Waiting payloads.** Iggy's seven corrections were read at the old revision and carry `episode`. They are answered 409, then refused for `episode`, each with words, and are re-made from the moved records.
- **B7. Readers of episode `captures/screenwalk-*`.** `@miadi/inquiry-weave` (`captures.ts`, `mint.ts`), `@medicine-wheel/episode-vessel` (room), `lib/chronicle-room.ts`, `EpisodeScreenwalks.tsx` and the public door stop seeing the 29 in 257. Each is checked at M2 to read the registry for registered walks.
- **B8. Landing.** The move is 58 renames and 29 rewrites in one commit. A rejected push is integrated and retried, never forced.

## What is verified after

- **V1.** 29 folders in the home. No `registration.json` under any `miadi-chronicle/*/captures/`. `git log --follow` shows each file's history back to its registration.
- **V2.** Each record: `/3`, no `episode`, revision N+1, one new `schema_history` entry, every other part equal to the before-snapshot (a script compares).
- **V3.** `/screenwalks` lists 29. Each `/screenwalks/<id>` answers 200 with its related episodes.
- **V4.** `GET /api/chronicle/episodes/257/relations` equals the before-snapshot, item for item.
- **V5.** A dry-run registration with no episode answers *new* at the home path. A dry-run relation amendment leaves the path unchanged.
- **V6.** On a copy of the chronicle, renaming 257's folder leaves the registry whole (P5).
- **V7.** If M6 ran: `GET /api/captures?filename=…` on ilex finds each walk's entry, with no `episode_path`.
