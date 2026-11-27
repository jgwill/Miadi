# Screenwalk registry

The registry of screenwalk records after the refactoring: a home of its own, a record that names no keeper, relations to episodes by reference, pages that read the registry, and Episode 257's (miadi-chronicle://257) gathering as a view of relations.

## Desired outcome

Carried from `02-intent.md`: the five properties P1 to P5 hold for every record, and the two acts (register, then associate) are what the door, the pages and the migration do.

## How its parts compose

- `03-record-and-home.spec.md`: where the home is (recommended form O2, `miadi-screenwalks/` beside `miadi-chronicle/` and `miadi-studio/` in the episodes repository) and schema `miadi.screenwalk-registration/3`, which drops `episode` and replaces it with nothing: the record's identity is its reference, and its episodes are its relations.
- `04-relations-and-gathering.spec.md`: the relations, what a mention is, and the gathering that reads every record in the registry at read time.
- `05-pages-and-doors.spec.md`: the pages and doors read and write the home only. The entry door registers without an episode. The amend route changes relations and never a path.
- `06-medicine-wheel.spec.md`: the wheel holds an index entry per walk and the relations as edges, as projections of the record. The record's authority stays in the factory's registry.
- `07-migration.md`: the 29 records move once, in one commit, with their history.
- `08-model.md`: the model those parts follow, drawn in `diagrams/screenwalk-registry.erdf.json`.

## Surface after the refactoring

| Where | What it reads or writes |
|---|---|
| `$MIADI_SCREENWALKS_DIR/<id>/registration.json` | The record. One folder per walk, keyed by its id. No episode in the path. |
| `$MIADI_SCREENWALKS_DIR/<id>/screenwalk.json` | The walk's public media record (video, approved safe title and title), written by `syncScreenwalkRecord` beside the registration, never into an episode |
| `$MIADI_SCREENWALKS_DIR/<id>/testimony/` | Recordings a person makes about a round |
| `/screenwalks` | Every record in the home. Filter "related to an episode" reads relations. |
| `/screenwalks/<id>` | The record, with "Related episodes" from its relations. Same URL as today. |
| `/screenwalks/new`, `POST /api/screenwalks/registrations` | Register with no episode. Relations are optional parts of the entry. Amend by entry as built in jgwill/Miadi#1102. |
| `PATCH /api/screenwalks/registrations/<id>` | Amend by parts. `relations` is a part. No part moves the record. |
| `/chronicle/<episode>` | "Screenwalks" lists the registered walks whose relations name the episode, and the episode's unregistered `screenwalk.json` files. "Related here by its walks" lists the relations themselves. Both are read at request time. |
| `GET /api/chronicle/episodes/<ref>/relations` | The gathering, from every record in the registry |
| `GET /api/chronicle/episodes/<ref>/screenwalks` | The public list, from the registry's `screenwalk.json` files of walks related to the episode, and the episode's own unregistered ones |
| The wheel (ilex 8040) | One `CaptureRecord` per walk (`capture:miadi-screenwalk:<id>`, kind video, origin captured, no episode) and relation edges, projected after each write, fail-open |

## Quality criteria

- **P1:** no file under `miadi-chronicle/*/captures/screenwalk-*/registration.json` exists after the migration, and no code path writes one.
- **P2:** a registration entry with no `episode` and no relation is accepted. An entry with `episode` is refused with the relation to write instead.
- **P3:** adding, changing or removing any relation leaves the record's path unchanged (tested).
- **P4:** the registry module reads `MIADI_SCREENWALKS_DIR` and nothing under `MIADI_CHRONICLE_ROOT` for records.
- **P5:** on a copy of the chronicle, renaming Episode 257's folder leaves every record readable and every `/screenwalks/<id>` page whole. Only the episode page's address changes.
- Episode 257's card reads the same 15 relations from 8 walks, the 10 SharedSpark possibilities first, before and after the migration.
