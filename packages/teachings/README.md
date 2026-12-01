# @miadi/teachings

A teaching explains how the Miadi Factory works, in words a twelve-year-old can follow. Miette teaches the first
ones. This package reads them from the episodes that produced them, indexes the terms they explain, relates them
to one another, and keeps a person's request for one with where it stands.

Specification: Episode 573 (miadi-chronicle://573), `rispecs/teachings/teachings.rispec.md`. Review of the first
version and what was built on it: `REVIEW-261107.md`.

## What a teaching is

A Markdown file `teachings/<slug>.md` in the Chronicle episode that produced it, with a front matter of plain
`key: value` lines and one paragraph per idea. The first is `teachings/closing-a-cycle.md` in Episode 573.

| key | what it holds |
|---|---|
| `teaching` | the slug, the same as the file name |
| `title` | what a person reads in the list |
| `teacher` | the voice that teaches it, `miette` first |
| `audience` | who it is written for, in words |
| `answers` | the question it answers |
| `explains` | the terms it explains, in brackets, separated by commas |
| `voice` | the voice message id of its spoken version, when there is one |
| `asked_by`, `asked_on` | who asked for it, and when |
| `request` | the `at` of the request in `requests.jsonl` this teaching answers, when it answers one |
| `skill` | the skill an agent loads for the same subject, when there is one |
| `language` | the language it is written in, as a code (`en`, `fr`) |
| `translates` | the teaching it translates, or that translates it: `<slug>` in the same episode, or `<episode number or folder>/<slug>`. One key on either file is enough: `translationsOf` finds the pair from both sides |
| `revised_on` | the day of its last revision, `YYYY-MM-DD` |
| `revised_for` | what caused the revision: an issue, a commit, or a person's words with where and when they were said |
| `revised_from` | the chronicle commit that holds the text before the revision |

An episode that holds a teaching has reached the stage **teaching available** (S7). That stage is read from the
files and nowhere else: `byEpisode` and `teachingsOf` say which episodes have reached it.

## What a request is

One JSON line in `teachings/requests.jsonl` of the teachings' episode (Episode 573): `at`, `person` (id and
name), `question` (exact), `about` (addresses, optional), `how` (`typed`, `dictated` or `relayed`). The file only grows.
A request may carry `revises: "<episode folder>/<slug>"`: it asks that a teaching that exists be revised. A relayed
request carries `relayed: { by, from }`: the steward who kept it for `person`, and the address of where the person asked.
Later lines point at a request's `at`:

- `{ "said": "<at>", "at": "...", "circle": { "state": "spoken" | "owed", ... } }`: the circle heard it, or why
  it is owed. Written by the factory's door after it speaks the request, and again when the person says it again.
- `{ "request": "<at>", "at": "...", "stage": "evaluating" | "host-found" | "episode-proposed" | "written" | "spoken", "host"?: "<episode folder or number>", "teaching"?: "<episode>/<slug>", "by"?: { "id", "name" }, "note"?: "..." }`:
  written by the agent that takes the request up (S7). `host` names the episode found or proposed for the
  teaching; `teaching` names the file once written.

`readTeachingRequests` folds these into each request; `requestStates` gives each request one state a person
reads: `owed`, `heard`, a stage, or `answered` when the teaching is in the section (its `request:` key names the
request, or a stage line named the file written). `REQUEST_STATE_LABEL` has the words for each.

## What an answer to a teaching is

The practice the first teaching teaches, done on the teaching: a reader answers one paragraph "makes sense" or
"does not make sense", with a note. One JSON line in `teachings/<slug>.answers.jsonl` beside the teaching: `at`,
`person`, `teaching`, `paragraph` (from 0), `quote` (the paragraph's first 120 characters when answered),
`stance`, `note`, `how`. A later `said` line records what the circle heard. `tallyAnswers` counts a person's
latest answer per paragraph, and only while the paragraph still begins with the words they answered: a revised
paragraph starts again, and earlier answers are counted apart. The factory's door is `POST /api/teachings/answers`.

For the teacher: read the notes on a paragraph (`readParagraphAnswers`), revise it in the teaching's file, have it
spoken again, and the answers start fresh on the new wording.

## Where a request is held, and the writing process (2026-11-18)

Later lines of `requests.jsonl` also carry `{ "request": "<at>", "held": { "circle", "ceremony" }, "by", "note"? }` (a steward
chose where the request is talked about) and `{ "request": "<at>", "note", "by" }` (an editorial note). Stage lines may carry
a `note`. `readTeachingRequests` folds them into `held` and `notes`. The stages are now `evaluating`, `host-found`,
`episode-proposed`, `drafting`, `in-review`, `revising`, `written`, `spoken`: a draft may go from `in-review` back to
`revising` any number of times.

`TEACHING_STEPS` lists the eight writing steps, `TEACHING_CRITERIA` the eleven criteria a draft is read against, and
`TEACHING_PROMPT_DEFAULTS` the text each step starts from until a steward saves a version of `miadi/teaching/miette-<step>`
in the Ceremonial tracing project (`promptProblem`, `renderPrompt`). `termPage(teachings, slug)` builds a glossary entry from
the teachings' own sentences (`definingSentence`). Phases after this one: `PHASES-261118.md`.

## Revisions, translations, relayed requests and dated definitions (2026-12-01, jgwill/Miadi#1152)

- **Criteria.** C10 (whose words) and C11 (decided or proposed) join C1 to C9. The `draft` and `critique` prompts carry them.
- **A revision.** A request with `revises` names the teaching it asks to revise (`resolveTeachingRef`). The revised file carries
  `revised_on`, `revised_for` and `revised_from`. The request is answered when a stage line `written` names the revised file.
  `requestStates` gives such a request its `revising` teaching.
- **A translation.** `translationsOf(all, teaching)` gives the other versions of a teaching and which of the two has not
  received the other's last revision (`behind`), from `revised_on`.
- **A relayed request.** `teachingRequest({ question, relayed: { by, from } }, person)` keeps a request for a person who asked
  somewhere else. The factory's door is the steward act `ask` (`POST /api/teachings/stewardship`).
- **Staged folders and corrections.** `listStagedTeachings` reads `_staging_for_new_episodes/<name>/teachings/*.md`, which the
  section does not show. The `evaluate` step's `candidates` names staged folders, and `evaluate`, `outline` and `draft` fill
  `{{corrections}}`: a person's corrections on the subject, word for word and dated.
- **Dated definitions.** `termPage` gives `definitions`, each teaching's own sentence for a term with the day its words date
  from (`teachingDate`: `revised_on`, else `asked_on`), the most recent first. `definition` is the most recent one that defines.

## Usage

```ts
import {
  byEpisode, findTeaching, listTeachings, markTerms, relatedTeachings, teachingsOf, termsIndex,
  keepTeachingRequest, readTeachingRequests, requestStates, teachingRequest,
} from "@miadi/teachings"

const root = "/srv/miadi/episodes/miadi-chronicle"
const all = listTeachings(root)                        // every <episode>/teachings/*.md, newest first
const one = findTeaching(root, 573, "closing-a-cycle") // by episode number or folder, and slug; reads one folder
const ofEpisode = teachingsOf(root, 44)                // one episode's teachings, reads one folder
const groups = byEpisode(all)                          // under the episode that produced each, newest first
const terms = termsIndex(all)                          // every term explained, with the teachings that explain it
const near = relatedTeachings(all, one)                // same episode first, then shared terms
const parts = markTerms(one.paragraphs[0], one.explains) // the first occurrence of each term, for marking

const made = teachingRequest({ question, about }, { id, name })      // the question kept exact, or refused
if ("request" in made) keepTeachingRequest(episodeDir, made.request)  // one line, on disk before anything else
keepTeachingRequest(episodeDir, { said: at, at: now, circle })        // what the circle answered
keepTeachingRequest(episodeDir, { request: at, at: now, stage: "host-found", host: "2026-06-10-episode-044-…" })
const states = requestStates(readTeachingRequests(episodeDir), all)   // newest first, each with its state
```

## For the seat that writes a teaching (S3)

Write `teachings/<slug>.md` in the episode that produced it, with `request: <the request's at>` when it answers a
request, have Miette speak it (`voice_publish_to_episode`, persona `miette`) and record the `voice` id. Append a
stage line `written` (then `spoken`) naming the file as `<episode folder>/<slug>`. The section shows it without a
rebuild, under its episode, and the request shows as answered with a link to it.

## Consumes

Nothing at runtime. The factory imports its source (`@/packages/teachings/src/index`), as it does for
`packages/voice`.

## Consumers

- The factory's `/teachings` section, `/teachings/<episode>/<slug>`, `/teachings/terms`, `/teachings/process`,
  `POST /api/teachings/requests`, `/stewardship` and `/prompts` (jgwill/Miadi `app/teachings`), and the Teachings card of an episode's room (`app/chronicle`).
- Next: the connector's `request_teaching` (S4), and the evaluation that takes a request to a host episode (S7).

Not published. Its name is decision D1 of the specification.
