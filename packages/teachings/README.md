# @miadi/teachings

A teaching explains how the Miadi Factory works, in words a twelve-year-old can follow. Miette teaches the first
ones. This package reads them and keeps a person's request for one.

Specification: Episode 573 (miadi-chronicle://573), `rispecs/teachings/teachings.rispec.md`.

## What a teaching is

A Markdown file `teachings/<slug>.md` in the Chronicle episode that holds its subject, with a front matter of plain
`key: value` lines (`teaching`, `title`, `teacher`, `audience`, `answers`, `explains`, `voice`, `asked_by`,
`asked_on`, `skill`) and one paragraph per idea. The first is `teachings/closing-a-cycle.md` in Episode 573.

## Usage

```ts
import { findTeaching, listTeachings, teachingRequest, keepTeachingRequest } from "@miadi/teachings"

const all = listTeachings("/srv/miadi/episodes/miadi-chronicle")   // every <episode>/teachings/*.md, newest first
const one = findTeaching(root, 573, "closing-a-cycle")               // by episode number or folder, and slug

const made = teachingRequest({ question, about }, { id, name })     // the question kept exact, or refused
if ("request" in made) keepTeachingRequest(episodeDir, made.request) // one line in teachings/requests.jsonl
```

## Consumes

Nothing at runtime. The factory imports its source (`@/packages/teachings/src/index`), as it does for
`packages/voice`.

## Consumers

- The factory's `/teachings` section and `POST /api/teachings/requests` (jgwill/Miadi `app/teachings`).
- Next: the connector's `request_teaching`, and a seat that writes a requested teaching.

Not published. Its name is decision D1 of the specification.
