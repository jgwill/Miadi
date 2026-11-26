# 01 — Reverse-engineer: the entry door on the morning of 2026-11-26

## What the cycle is

Guillaume runs an eight-step screenwalk cycle in Episode 257 (miadi-chronicle://257): a walk is recorded and uploaded, questioned with the question pack, registered, related, corrected, and hunted. Registration goes through the registry's entry door, built in jgwill/Miadi#1084: one whole registration as data, checked field by field before anything is written, landed in the chronicle as a commit.

## What the door did

| Operation | Route | Observed behaviour |
|---|---|---|
| create | `POST /api/screenwalks/registrations` | Checks the entry; `dry_run` previews; writes revision 1 and commits it. A registered id is refused: 409 `duplicate`. |
| page | `/screenwalks/new` | Calls the same POST. A registered id shows "Screenwalk 2611260648 is already registered, at revision 1… Nothing was written." |
| amend | `PATCH /api/screenwalks/registrations/<id>` | Replaces named parts, each whole, under the same validation; keeps a person's acts; logs the amendment. Reached only with a token whose person holds `screenwalk_steward`. No page calls it. |
| read | `GET …/<id>?format=brief` | The brief a model reads. |

## Where the cycle met its limits (2026-11-26)

- **Correcting.** The agent that registers walks for Guillaume acts inside his account through the page and holds no steward token, so PATCH was out of reach and the page refused the walk's own id. Seven corrections waited: the continues-pair correction of the day (miadi-screenwalk:2611260648 stated `continued-by-002` as kind `continues` toward 2611260729-002, while 2611260729-002 already states `continues-001` toward it) and six from 2026-11-25.
- **The title.** `proposalProblems` refused a `proposal.title` longer than 100 characters ("A YouTube title is 100 characters at most; this one has 112"). The registration of 2611260729-002 had put the walk's creative title there. In the factory the title is the YouTube title (the schema and the `screenwalk-names` skill); the record had no place for a creative title that is not it.
- **Hunting.** Ten relations of kind `correlates` labelled "SharedSpark possibility: …" target miadi-chronicle://257, from 2611260648 (3), 2611260729-002 (4) and 2611260827 (3), with their timeframes in the relation's note. The episode room's Screenwalks card reads `screenwalk.json` only and showed none of them.

## What was kept as found

- Relations are written once, on the walk's record, with a label and a note.
- A registration is the single source: `screenwalk.json` follows it (`syncScreenwalkRecord`).
- Every write lands as one commit, and the answer says whether it was committed and pushed.
