# Seat t8-screenwalk-registry-refactor-2611271606: working notes

Seat: Mia (Claude Opus 5.5, Code Mode), started 2026-11-27 about 16:06 EST, launch folder `/a/src/Miadi-18`. Work done in the worktree `/a/ws/jgwill/Miadi/screenwalk-registry-root-261127` (branch `docs/screenwalk-registry-root-261127`), never in Episode 257's folder.
Brief: Iggy, 2026-11-27, with Guillaume's words verbatim. Steering note from Iggy the same day, superseding the brief's Medicine Wheel section.
Deliverables: an issue in jgwill/Miadi, the spec family `rispecs/screenwalk-registry/`, a report by email from the factory to Guillaume and Iggy.
Restraints kept: no code, no schema release, no migration, no record moved or amended. Episode 257 not renamed.

## Sources read (at source)

- Chronicle `/srv/miadi/episodes/miadi-chronicle` at ac981c6e: Episode 257's 29 `captures/screenwalk-*/registration.json` (statistics computed, not edited), Episode 550's folder (episode.yaml, diagrams/ ERD, system, registration machine, `stateloom-cross-system-recommendation-261121.md`, the T8 format seat's notes of 2026-11-20).
- jgwill/Miadi origin/main 51030511: `lib/screenwalk-registry.ts`, `packages/episodic-memory-schema/src/screenwalk-registration.ts` (fields, entry spec, amend controls, relation kinds), the registration routes, `rispecs/screenwalk-entry-door/`, jgwill/Miadi#1102.
- jgwill/medicine-wheel a6caae8: storage-provider (interface, capture-records), `rispecs/capture-registry.spec.md`, ceremonial-diary `relate.ts`, perception-layer types, narrative-cluster index, client index, ontology-core types and media-plan, episode-vessel room.
- Live: ilex 8040 `GET /api/captures` (700 records, jsonl). :3335 open door for the ERD's rise address (302 to the room file).
- Not read: Iggy's two audit texts (Iggy-side). docs.medicine-wheel.jgwill.com/llms-full.txt was not fetched. The packages were read in the repository instead.

## Findings

- F1. The records are at `<257>/captures/screenwalk-<id>/registration.json` with `screenwalk.json` beside each. The brief's `notes/screenwalks/<id>.md` path does not exist.
- F2. 29 records, schema /2, 0 test, 0 testimony, 0 transcript paths. 52 relations (correlates 35, reviews 8, continues 5, subject 4). 15 target 257, the rest point at 14 other episodes, walks, issues and handles.
- F3. The keeper folder decides storage, the read scan, required fields, amend controls, the `subject` definition, review rights, the gathering's filter, where approved names land, where recordings are served from.
- F4. 16 unregistered `screenwalk.json` in 9 other episodes (jgwill/Miadi#707).
- F5. ERD verdict (b): Episode 550's drawing faithfully draws the keeper model ("holds", 1:N, folder-keyed FK) from version 1 (2026-10-01). It also omits relations.
- F6. The ERD's address: `rise://jgwill/episodes/miadi-chronicle/2026-10-01-episode-550-the-screenwalk-as-a-media-type/diagrams/screenwalk.erdf.json`, resolved by the open door.
- F7. Medicine Wheel: the capture registry is live and its spec rules projection, not authority. The diary's two acts exist with a single folder-keyed relation. perception-layer persists nothing. client has no captures methods. A record family with a revision guard does not exist.
- F8. `miadi-studio/` sits beside `miadi-chronicle/` in the same repository: the precedent for O2.
- F9. 21 of the 29 walks have no relation to 257 and would leave its room card after the move.

## Decisions taken in this seat

- Recommend O2 (`/srv/miadi/episodes/miadi-screenwalks/`). O3 fails P1, P2, P5. The choice is Guillaume's.
- The revised ERD goes into the spec family. Episode 550's drawing is left as the record of what was designed.
- Issue decision model: open_new (isd-20261127212138738).

## Open, Guillaume's

Q1 SharedSpark kind, Q2 the home's form, Q3 the review rule, Q4 the home's name.
