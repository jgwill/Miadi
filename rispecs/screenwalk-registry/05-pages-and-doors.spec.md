# 05 — Pages and doors

Every page and door reads and writes the registry home. None reads an episode folder for a record.

## `/screenwalks`

All records in the home, newest registration first, as today. The episode filter becomes "related to miadi-chronicle://<n>" and reads relations. The API takes `?related_to=miadi-chronicle://<n>`. `?episode=<n>` is answered as the same filter during the transition, and the answer says so.

## `/screenwalks/<id>`

Same URL. The line "Kept by episode folder" goes. A "Related episodes" row lists each relation whose target is an episode, with its words, label and timeframes, each linking to the episode page. Nothing else on the page changes.

## `/screenwalks/new` and `POST /api/screenwalks/registrations`

- Registration needs no episode. The form's episode field becomes an optional "Relate to an episode" row that writes a relation of the kind the person picks (`subject` or `correlates`), shown by the check as a relation.
- The check names where it would write: `miadi-screenwalks/<id>/registration.json`.
- The duplicate guard, `expected_revision`, the amend-by-entry route and `creative_title` of jgwill/Miadi#1102 stay as built.

## The amend route (entry and `PATCH`)

- `episode` leaves `AMEND_ENTRY_CONTROL`. The refusal "the walk is kept by …; an amendment does not move it" goes, since there is nothing to move.
- `relations` stays an amendable part, replaced whole, with each unchanged item keeping its `by` and `at`.
- An entry that still names `episode` (a `/2` payload, such as Iggy's seven waiting corrections) is refused with the relation to write instead, and the check lists every other part as before.
- The revision guard holds across the migration: a payload read at revision N before the move is answered 409 at N+1, and the person re-reads.

## Rights (Q3)

Today a facilitator of a circle opened for the keeper episode reviews its records (`rightsFor`). Recommended: a facilitator of a circle opened for the walk itself (`miadi-screenwalk:<id>`), or for any episode the record names by a relation, reviews it. Relations are written only by the registrant or a steward, so a relation cannot be used by others to give themselves the right. Stewards (`screenwalk_steward`) and reviewers (`screenwalk_review`) are unchanged. The rule is Guillaume's to confirm. Until he does, the build keeps "any episode the record names", which keeps Episode 257's facilitators as reviewers of the 8 walks related to 257.

## Testimony and transcripts

Recordings resolve under `<home>/<id>/testimony/` and the route refuses any path outside the record's folder. None of the 29 holds a testimony or a transcript path today.

## `/screenwalks/names`

Each name's `episode_number` (the keeper's number) is replaced by the record's related episodes.
