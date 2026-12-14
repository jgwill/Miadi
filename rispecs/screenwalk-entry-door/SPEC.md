# Screenwalk entry door

The registry's entry door, `POST /api/screenwalks/registrations` and the page `/screenwalks/new` that calls it, through which a walk is registered and corrected; and the episode room's gathering of what the walks relate to their episode.

## Desired outcome

Carried from `02-intent.md`: one door for a walk's whole life, the record as the single source, and the episode's view following the records.

## How its parts compose

- `03-amend-by-entry.spec.md`: the door reads an entry for a registered walk as a correction of its record.
- `04-youtube-title-check.spec.md`: the title is the YouTube title, 100 at most; a creative title of any length has its own field and is noted.
- `05-episode-gathering.spec.md`: the episode page reads the relations toward it from the records at read time.
- `09-screenwalk-review-type.spec.md`: a walk's registration becomes a Miadi review of type screenwalk, written by the factory from the registration through a template, published after each write, and read on a Kobo. It replaces D1 and D4 of `08`.
- `08-walk-transcript-and-review.spec.md`: the registration is where a walk is read, verified by a person and routed to sessions. Its page shows the transcript its related review holds, read through and compared with the digest this host recorded, and a steward's script stores a transcript with no review.

`03` and `04` share one check: both run in `entryProblems` and `proposalProblems` of `@miadi/episodic-memory-schema` (`screenwalk-registration.ts`), the same code for the page, the API and the PATCH route. `05` reads what `03` writes: a correction is seen on the episode page at the next read, with nothing to resynchronise.

## Surface

| Where | What a person or agent does there |
|---|---|
| `/screenwalks/new` | Pastes or types an entry; "Check, writing nothing" says *new registration* or *correction*; "Register…" or "Amend…" unfolds the plan; the filled confirm writes; the answer names the revision and its commit. |
| `/screenwalks/new?amend=<id>` | Opens the form with the record as its whole entry (JSON), and asks why. |
| `/screenwalks/<id>` | A row "correct · This record, through the entry door" for the registrant or a steward; the "Amended through the entry door" section lists every correction with its note. |
| `/chronicle/<episode>` | The card "Related here by its walks": the relations toward the episode, grouped, each with its walk and its timeframes; for a person signed in. |
| `POST /api/screenwalks/registrations` | Create (unchanged) or amend by entry: `mode: "create" \| "amend"` on every answer. |
| `PATCH /api/screenwalks/registrations/<id>` | Amend by named parts, unchanged except who may: the registrant or a steward. |
| `GET /api/chronicle/episodes/<ref>/relations` | The gathering, as data, behind the comments' two gates (jgwill/Miadi#1093). |
| `GET /api/screenwalks/registrations?format=entry` | The door describes `amend_by_entry` beside create, amend, remove and verify, and `transcript`. |
| `/screenwalks/<id>`, Transcript | The registration's own transcript, else the one its related review holds, with its source, what made it, when, its sha256 and how it stands against the digest recorded (`08`). |
| `POST /api/screenwalks/registrations/<id>`, `action: "transcript"` | A person from the page, or a steward's token from a script (`08`). |

## Quality criteria

- Nothing is written by a check; every refusal lists each failing field by its path.
- A correction is one revision, logged in `amendments` with who, when, why and the parts replaced.
- What a person did on the record (verified items, routes, holds, settled names, supplied asks, withdrawn notices) is kept exactly.
- The episode page holds no copy of a relation.
- An episode is the same episode whatever zeros its address carries.
- A transcript shown on a walk's page says where its words come from, and a text read from the review service is compared with the digest recorded when it was stored.
- A review service that does not answer is never shown as a review without a transcript.
