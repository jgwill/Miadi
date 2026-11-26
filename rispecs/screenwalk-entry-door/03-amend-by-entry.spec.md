# 03 — Amend by entry: correcting a registered walk through the door it was registered by

## Behaviour

The entry door reads the walk's registered state before anything else. An id with no registration is a new registration, checked and written as before. An id already registered is a correction of that record.

1. **The check** (`dry_run: true`, the page's "Check, writing nothing") reads the entry against the record. Each part the entry gives is compared with the record as the record reads it; the parts that read differently are the ones the correction replaces, each whole. Parts the entry does not give stay as they stand. The answer says `mode: "amend"`, `revision_from`, `revision` (the one it would write), `parts`, `unchanged` and `ignored`, and writes nothing.
2. **The note.** A correction says why (`note`). It is kept with the revision. The page shows the field "Why this correction" once the door has answered *amend*, or from the start when opened with `?amend=<id>`.
3. **The write** sends the same entry with `expected_revision`, the revision the check read. It writes revision N+1 through `amendRegistration`, syncs `screenwalk.json`, lands the commit, and answers `amended: true` with the revision, the parts and the landing (commit sha when pushed).
4. **Without `expected_revision`** a registered id is refused as a duplicate (409), as before, and the message says how to correct it. An agent that believes it is creating never overwrites a record by accident.

## The page: an amendment starts from the whole entry

An amendment replaces parts whole, so the page writes one only from the whole entry (JSON): `/screenwalks/new?amend=<id>` opens it with the record as its entry, and the whole-entry form enters amendment mode only while its entry names the walk the door answered *amend* for. The field form never writes an amendment: a registered id there is answered with a link, "Amend miadi-screenwalk:<id> from its record", and writing stays closed, so the form's empty skeleton never replaces a record's parts. Any edit after a check closes writing until the entry is checked again.

## What a pasted entry may be

- The whole record as an entry (`entryOf`), as the page pre-fills it, with one part changed.
- A part of an entry: `{ screenwalk, relations: […] }`.
- The original registration entry, edited: `submit` and `proposed_by` belong to a new registration and are reported in `ignored`.

An item given without `by` and `at` that reads exactly as the record's item of the same id keeps that item's own `by` and `at`. A changed item is stamped by whoever corrects it. So removing one relation leaves every other relation recorded by whoever recorded it.

## Refusals, in words

| Case | Answer |
|---|---|
| no note | 400, `note` "is required: say why the record is amended" |
| the entry reads the same as the record | 400, "(the entry)" "reads the same as revision N in every part it gives: there is nothing to amend" |
| the entry names another episode | 400, `episode` "the walk is kept by <folder>; an amendment does not move it" |
| a field no entry has | 400, that path |
| the names of a decided round | 400, "propose a new round instead" |
| `test: true` on a registered walk | 400, `test` "a registered walk does not become a test record through a correction" |
| a person's act changed or forged | 400, the item's path (`keptActProblems`) |
| a revision that is no longer the record's | 409 `conflict` |
| neither registrant nor steward | 403, naming who registered the walk and the right that would allow it |

## What the check shows before anything is written

Each part it would replace, and inside it what changes, in the words the record page uses: "relations: removes “continues the shoot of miadi-screenwalk:2611260729-002 (…)” (continued-by-002)", "stages: changes the routing step". The plan unfolded by "Amend…" repeats them, says which revision it writes and where, and says before the confirm whether this server commits and pushes the write; a server that does not is a warning line, not a neutral fact.

## Who amends

The person who registered the walk (the wheel id recorded in `registered.by.id` equals the identity's person id), or a holder of `screenwalk_steward`; the factory's writer token holds it. The same rule guards `PATCH`. It reads only the wheel id on the token and the one on the record, so it holds whether a registering agent signs in with a token of her own (her id is recorded when she registers without naming an `agent`) or acts inside a person's account (that person's id is recorded). A walk registered by an agent the writer token named records no id, and its stewards correct it.

The PATCH route existed before this build (jgwill/Miadi#1084, `expected_revision`, `note`, the parts, `dry_run`); this build gives it the same "who" and adds the page's route to the same `amendRegistration`.

Since jgwill/Miadi#1097 (2026-11-25) a person defines their agent at /me and generates the agent's own token; the agent is a person of role `participant`. The rule above does not reach through that link: an agent's token amends a walk when the agent itself registered it or holds `screenwalk_steward`. A walk registered inside Guillaume's account records his id, so his agent's own token needs the grant, or the correction goes through the page under his sign-in.

## Scenario: Iggy's prepared correction of 2611260648

- Given the payload kept by the factory as `_staging_for_new_episodes/mail-presence-261120/received/261126-iggy-screenwalk-entry-door/screenwalk-2611260648-payload-amended.json` (a whole entry, no note),
- when it is checked with a note, the door answers *amendment*, revision 1 → 2, replacing `stages` (the routing step's note now names the tracked item that holds the walk's starter prompts) and `relations` (removes `continued-by-002`); video, proposal, basis, knowledge, purposes, topics and coverage read the same and stay as they stand.

## Scenario: the continues pair of 2026-11-26

- Given 2611260648 at revision 1 stating `continued-by-002` (kind `continues`, target 2611260729-002) and 2611260729-002 stating `continues-001` toward it,
- when the registrant opens `/screenwalks/new?amend=2611260648`, removes `continued-by-002` from `relations`, writes why, and checks,
- then the door answers *amendment*, revision 1 → 2: relations removes “continues the shoot of miadi-screenwalk:2611260729-002 (…)” (continued-by-002), nothing written;
- and when they confirm, revision 2 is written and committed, the three SharedSpark relations keep Guillaume's stamps, the amendment is logged, and 2611260729-002 is unchanged at revision 1. The record page then reads one `continues` relation between the two, stated by part two and read inward on part one.
