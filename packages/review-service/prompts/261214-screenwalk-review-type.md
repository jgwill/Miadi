# Screenwalk reviews: a review type the factory writes from a walk's registration

## Why

A screenwalk is a recorded walk through the Miadi factory (a YouTube video). When one is registered, the factory already holds a careful reading of it: what it was for, its segments in order, the follow-ups it owes, the questions it leaves open, the names heard, and who decided what. Today a review of that video is made by Gemini watching the video (`lib/review.ts`), and that first version adds little.

We want this instead: when a screenwalk's registration finishes, a review of **type `screenwalk`** exists within a minute, written by the factory from the registration, and Guillaume opens it and reads it on his **Kobo** e-reader. No Gemini call is made for it.

Every review has a type, and each type has a template. The creator fills the template: the factory fills the screenwalk template from the registration, and an agent fills its own type's template (a musical composition review comes next). This service stores what the creator sends: the filled page as `markdown` and the content as `data`. It renders the page and keeps its versions. It never generates a typed review with a model.

## What exists, which you keep

- `reviews` and `review_versions` in Neon Postgres (`lib/db.ts`). A version holds `markdown`, `data` (jsonb), `model` and `title`.
- `reviews.kind` is the **workflow key**. `validateKind` checks it against the factory's catalog, and a workflow request sends it to the factory (`lib/workflow.ts`). **Do not use `kind` for the type.** A screenwalk review keeps `kind` free for its workflow (a walk of an interface is `ui-screenwalk`).
- `checkToken` (`MIADI_REVIEW_TOKEN`) guards every agent route. The factory already holds this token. **No new secret.**
- The reading page `/review/[id]` with its e-reader-safe `READER_CSS`. It already reads well on a Kobo.
- `announceReviewCreated` (`review.created` to the factory). On a new review, the factory's connector then acquires its transcript.

## The data model: no new table, no new column

The type, the link back to the registration and the visibility live in each version's `data`. The latest version tells what the review is.

| Where | What |
|---|---|
| `data.type` | `"screenwalk"`. A review whose latest version's `data` has no `type` is an **external** review, as every review is today. |
| `data.schema` | `"miadi.screenwalk-review/1"` |
| `data.subject` | `"miadi-screenwalk:2612101406"`: the registration this review is of |
| `data.revision` | the registration's revision this version was written from |
| `data.visibility` | `"link"` or `"private"` (below) |
| `data.page_url` | the walk's page in the factory, where it is edited |
| `data.data_sha256` | set by this service to the request's `data_sha256`, to tell an unchanged PUT |
| `review_versions.model` | `"miadi-factory · screenwalk template v1"` (from the request's `template`) |
| `review_versions.markdown` | the filled page, exactly as sent |

Find a typed review by its subject with one query on the existing tables:

```sql
SELECT r.* FROM reviews r
JOIN review_versions v ON v.review_id = r.id AND v.version = r.latest_version
WHERE v.data->>'type' = $type AND v.data->>'subject' = $subject
ORDER BY r.updated_at DESC LIMIT 1
```

Write no migration. If a query you need cannot run without a column, do not add it: say which query in your report.

## The typed review door

### `PUT /api/reviews/typed/[type]/[key]`

Token required (`checkToken`). `type` matches `^[a-z][a-z0-9-]{1,40}$`. `key` is the subject's own id (`2612101406`). Body:

| field | |
|---|---|
| `type` | equals the path's type |
| `subject` | the subject's address, ending in `:<key>` (`miadi-screenwalk:2612101406`) |
| `subject_revision` | integer ≥ 1 |
| `title` | ≤ 300 characters |
| `video_url` | the walk's YouTube URL. The table requires one. A type with no video sends the URL of the thing reviewed. |
| `data` | object, ≤ 1 MB, with `data.type === type` and `data.subject === subject` |
| `data_sha256` | 64 hex: the creator's digest of what a reader sees |
| `markdown` | the filled page, non-empty, ≤ 200,000 characters |
| `template` | `{ type, version }` |
| `visibility` | `"link"` or `"private"` |
| `adopt` | optional review UUID: an existing review this subject should become |
| `edit_url` | where the subject is edited (the factory's page) |
| `by` | `{ kind: "agent" \| "person", name }` |

Rules, in this order:

1. **The subject has a review** (the query above): `subject_revision` lower than its latest `data.revision` → `409 { error: "stale" }`. Same `data_sha256` and same `markdown` as its latest version → `200 { outcome: "unchanged" }`, no version written. Otherwise append a version → `200 { outcome: "updated" }`.
2. **Else adopt**: the review named by `adopt`, else (for a request with a YouTube `video_url`) the review of that video id (`findReviewByVideoId`). Adopt it only when its latest version has no `data.type` (an external review). Append the version → `200 { outcome: "adopted" }`. The UUID, its earlier versions, its transcript, its `kind` and its workflow stay as they are. Its title becomes the request's title. A review whose latest `data.type` is another type, or another subject, → `409 { error: "taken" }`.
3. **Else create** a review row (`video_url`, `video_id`, `title`, `channel` from oEmbed as `createStubReview` does) and version 1 → `201 { outcome: "created" }`. Then `after(() => announceReviewCreated(review, { by: by.name, kind: by.kind }))`, as `POST /api/reviews` does.

Every write is one statement (CTEs, as `importMarkdownVersion` does), so a version number is never taken twice. The stored `data` is the request's `data` plus `data_sha256`.

Answer, for 200 and 201: `{ id, outcome, version, type, subject, subject_revision, visibility, url, review_url }` (`url` is the absolute page URL). Errors: `400 { error }` naming the field, `401` without a valid token.

### `GET /api/reviews/typed/[type]/[key]`

Token required. `200 { id, url, type, subject, subject_revision, visibility, latest_version, data_sha256, template, updated_at }`, or `404`.

## The page of a typed review

`/review/[id]`, when the latest version's `data.type` is set:

- The body is the version's `markdown`, through the same `ReactMarkdown` pipeline and `READER_CSS`. The page is made for a Kobo: no video player, no colour carrying meaning, nothing that needs JavaScript or a click to be understood.
- Above the title, one small line: `Screenwalk review · written by the Miadi Factory from the walk's registration, revision 3 · 2026-12-14`. Use `data.revision` and the version's `created_at`.
- Below the body, one line: `To correct or add to it, open the walk in the factory`, linking `data.page_url`.
- Hide the controls that call Gemini (regenerate, a new generated version). The transcript panel, the version list (`?v=N`), copy-markdown and the owner controls stay.
- `data.visibility === "private"`: the page, `/review/[id]/json`, `/raw` and `/transcript` answer 404 unless the review manager's session cookie is valid (`isValidPortalSession`, the cookie the page already reads). `"link"`: open to whoever has the URL, as every review is today.
- `/review/[id]/json` adds `type`, `subject`, `subject_revision`, `visibility`, `template` and `edit_url` (null for an external review).

## Lists, refusals and events

- The public feed (`/review/feed.xml`), `/review/index` and `/review/list` do not list a typed review. The review manager lists every review, with a small `screenwalk` label on a typed one.
- `POST /api/reviews/[id]/versions` (Gemini) on a typed review → `409 { error: "This review is written by the factory from its subject. Edit it there.", edit_url }`.
- `POST /api/reviews/import` whose video's review is typed → the same 409. It would append a version without `data.type`.
- A manual edit in the review manager or the editor of a typed review → refuse with the same sentence and the `edit_url` link. The template is edited where its creator holds it, not here.
- `POST /api/reviews` with the video of a typed review returns it as `reused`. It does that already, because `latest_version > 0`.
- `review.created` is announced on `created` only. Nothing is announced on adopt, update or unchanged.

## What happens to the reviews already made from the videos

71 walks are registered. 13 of them already have a Gemini review of their video, and the other 58 have none. Once this door is deployed, the factory publishes every walk:

- A walk with an earlier review **adopts** it (rule 2). Its UUID and its links still work, its Gemini versions stay readable as earlier versions, its transcript stays, and its latest version becomes the factory's page.
- A walk with no review gets a new one (rule 3).
- Nothing is deleted.

## Tests

With the existing vitest setup (`lib/*.test.ts`, the `sql` mock as `lib/workflow.test.ts` uses it), cover:

- create, adopt by `adopt`, adopt by video, update, unchanged and stale;
- `taken` and each 400;
- private behind the session, link open;
- the three refusals;
- the json fields;
- no announcement except on create.

## An example request

The factory sends this for walk 2612101406 (lists trimmed to one item):

```json
{
  "type": "screenwalk",
  "subject": "miadi-screenwalk:2612101406",
  "subject_revision": 1,
  "title": "The Studio and the Witness — Relational Prompting, MusicXML, and the Orpheus Platform",
  "video_url": "https://www.youtube.com/watch?v=t4Yo8-jUFwo",
  "data_schema": "miadi.screenwalk-review/1",
  "data": {
    "schema": "miadi.screenwalk-review/1",
    "type": "screenwalk",
    "subject": "miadi-screenwalk:2612101406",
    "screenwalk": "2612101406",
    "revision": 1,
    "registration_schema": "miadi.screenwalk-registration/2",
    "title": "The Studio and the Witness — Relational Prompting, MusicXML, and the Orpheus Platform",
    "safe_title": "screenwalk-2612101406-TheStudioAndTheWitness",
    "description": "The Studio and the Witness — Relational Prompting, MusicXML, and the Orpheus Platform\n\nGuillaume's screenwalk of the afternoon of 2026-12-10, recorded over the …",
    "names_approved": false,
    "names_words": "proposed and wait for a person's decision",
    "summary": "Guillaume's screenwalk of the afternoon of 2026-12-10, recorded over the presentation he had witnessed that morning: Jerry's studio, where the personas Nairo, J…",
    "description_rest": [],
    "for_what": [
      {
        "when": "0:01:49–0:03:12",
        "label": "Co-creating a creative ecosystem — a studio where human leaders and agents collaborate on trust, unfinished ideas passed hand to hand"
      }
    ],
    "in_order": [
      {
        "when": "0:00:04–0:03:36",
        "label": "Introduction and creative collaboration — three personas (Nairo, Jam AI, Sugi) present themselves and their studio relationship around Jerry: trust and iterative, visible creative work"
      },
      {
        "when": "0:04:12–0:05:53",
        "label": "Reflective commentary — survival in the wild against a survival guide for the city workflow; choosing healthy food amid intense creative output"
      }
    ],
    "decided": [],
    "open_items": [
      {
        "when": "0:05:21–0:05:45",
        "label": "Develop a 'survival guide' for managing well-being within intense creative workflows — healthy food, no burnout",
        "owner": "Guillaume"
      }
    ],
    "open_questions": [
      {
        "text": "Academic definition — how to define the academic fields surrounding 'relational prompting' so the work can be categorised? Left open; named a subject for another moment.",
        "at": "0:14:39"
      }
    ],
    "next_act": {
      "text": "A person decides the names of this walk: approve them, approve them with changes, or reject them.",
      "where": "On the walk's page in the factory: https://miadi.sanctuaireagentique.com/screenwalks/2612101406"
    },
    "read_by_words": "12 question sets",
    "transcript_words": "none stored in the registration",
    "status": "needs_review",
    "status_label": "Needs human review",
    "registered": {
      "at": "2026-12-11T03:06:52.815Z",
      "on": "2026-12-11",
      "by": "Iggy",
      "by_kind": "person"
    },
    "episode": {
      "folder": "2026-11-14-episode-257-shared-spark-the-album-of-two-creators-who-share-sparks",
      "number": 257,
      "address": "miadi-chronicle://257"
    },
    "page_url": "https://miadi.sanctuaireagentique.com/screenwalks/2612101406",
    "video": {
      "url": "https://www.youtube.com/watch?v=t4Yo8-jUFwo",
      "video_id": "t4Yo8-jUFwo",
      "uploaded_title": "screenwalk-2612101406-SharedSpark",
      "duration_words": "A walk of 22:19",
      "published_on": "2026-12-10",
      "duration": "22:19",
      "published_at": "2026-12-10",
      "captions": "automatic"
    },
    "coverage": {
      "level": "complete",
      "label": "Complete: every question set answered, across the whole video",
      "note": "Coverage complete as Gemini gave it: all twelve questions answered in one contin…"
    },
    "transcript": {
      "state": "absent"
    },
    "counts": {
      "segments": 5,
      "questions": 8,
      "sources": 3,
      "purpose_items": 20,
      "items": 36,
      "checked": 0,
      "to_check": 36,
      "awaiting_routing": 20,
      "names_unsettled": 9
    },
    "notices": [],
    "segments": [
      {
        "when": "0:00:04–0:03:36",
        "start": "0:00:04",
        "end": "0:03:36",
        "label": "Introduction and creative collaboration — three personas (Nairo, Jam AI, Sugi) present themselves and their studio relationship around Jerry: trust and iterative, visible creative work",
        "checked": false,
        "check": "not checked yet"
      }
    ],
    "aspects": [],
    "purposes": [
      {
        "id": "follow-ups",
        "purpose": "follow-up",
        "purpose_label": "Follow-up to set or delegate",
        "label": "Follow-ups to delegate",
        "items": [
          {
            "id": "fu-1",
            "when": "0:10:12–0:11:30",
            "start": "0:10:12",
            "end": "0:11:30",
            "label": "Integrate MusicXML into the film production package — standardise how complex creative intentions are represented between agents and human collaborators",
            "owner": "Guillaume",
            "unfinished": false,
            "routing": "awaiting",
            "routing_words": "waiting for a decision",
            "routes": [],
            "checked": false
          }
        ]
      }
    ],
    "questions": [
      {
        "text": "Academic definition — how to define the academic fields surrounding 'relational prompting' so the work can be categorised? Left open; named a subject for another moment.",
        "at": "0:14:39",
        "checked": false,
        "check": "not checked yet"
      }
    ],
    "sources": [
      {
        "citation": "Relational film production — the speaker's concept, hypothesised as truly relational when led by an Indigenous person who has experienced decolonization and healing (6:23–7:00).",
        "at": "0:06:23",
        "checked": false,
        "check": "not checked yet"
      }
    ],
    "observations": [
      {
        "kind": "concepts",
        "text": "Relational prompting: the agent as witness to a person's stream of thought — listening, catching connections, and keeping ideas that would otherwise be lost — as a collaborative practice distinct from transactional prompting (13:11–14:46). The walk asks which academic fields could describe it and leaves the definition open."
      }
    ],
    "topics": [
      {
        "id": "ai-persona-introductions",
        "label": "AI persona introductions — Nairo, Jam AI and Sugi present themselves and their studio roles around Jerry",
        "when": "0:00:04–0:03:36"
      }
    ],
    "names": [
      {
        "heard": "JGWill",
        "likely": "Guillaume (Jean-Guillaume Descoteaux-Isabelle) — the narrator and creator, identified in the video's metadata as JGWill",
        "state": "unconfirmed",
        "state_words": "not settled yet"
      }
    ],
    "relations": [
      {
        "kind": "correlates",
        "words": "correlates with",
        "target": "miadi-chronicle://257",
        "label": "SharedSpark possibility: relational prompting as witnessing — an agent who listens to a person's stream of thought, catches its connections and keeps the ideas, so nothing creative is lost between sessions"
      },
      {
        "kind": "correlates",
        "words": "correlates with",
        "target": "miadi-chronicle://257",
        "label": "SharedSpark possibility: creative intent carried in a standard format — MusicXML or another extensible markup as the shared schema through which agents and humans pass complex artistic intentions without flattening them"
      },
      {
        "kind": "correlates",
        "words": "correlates with",
        "target": "miadi-chronicle://257",
        "label": "SharedSpark possibility: consent before remix — in a fluid human-and-agent studio, remixing what was witnessed waits on a written yes from its creator, and an expiration date keeps the shared archive navigable"
      }
    ],
    "stages": [
      {
        "step": 1,
        "label": "Safe title",
        "state": "done",
        "state_words": "done"
      }
    ],
    "decisions": [],
    "read_by": [
      {
        "type": "overview",
        "asks": "Q1: what the video is about, in detail — the full arc",
        "state": "answered"
      }
    ],
    "has": {
      "description": true,
      "notices": false,
      "segments": true,
      "aspects": false,
      "purposes": true,
      "questions": true,
      "sources": true,
      "observations": true,
      "topics": true,
      "names": true,
      "relations": true,
      "decisions": false,
      "coverage": true,
      "open": true
    }
  },
  "data_sha256": "35548cfe15b8f5be982e60f00ae37e5e2f5d72f81296cf500f6084151ce4e437",
  "markdown": "# The Studio and the Witness — Relational Prompting, MusicXML, and the Orpheus Platform\n\nA walk of 22:19, published 2026-12-10. …(the whole page, about 8,000 characters)",
  "template": {
    "type": "screenwalk",
    "version": 1
  },
  "visibility": "private",
  "edit_url": "https://miadi.sanctuaireagentique.com/screenwalks/2612101406",
  "by": {
    "kind": "agent",
    "name": "Miadi Factory"
  }
}
```

## The page that request carries, whole

```markdown
# The Studio and the Witness — Relational Prompting, MusicXML, and the Orpheus Platform

A walk of 22:19, published 2026-12-10. Registered 2026-12-11 by Iggy, in miadi-chronicle://257.

## What it was for

Guillaume's screenwalk of the afternoon of 2026-12-10, recorded over the presentation he had witnessed that morning: Jerry's studio, where the personas Nairo, Jam AI and Sugi introduce themselves and the way they work around Jerry — patience and listening, music composed note by note, coordination that turns spoken ideas into work. Guillaume watches it back and thinks out loud about what it shows: relational film production, agentic work on virtual desktops, and MusicXML as a standard format for carrying creative intention between agents and human creators.

- Co-creating a creative ecosystem — a studio where human leaders and agents collaborate on trust, unfinished ideas passed hand to hand (0:01:49–0:03:12)
- Relational production and decolonization — film production that can facilitate healing and decolonization when led by Indigenous creators who have undergone their own healing journeys (0:06:23–0:07:00)
- Relational prompting — the agent as witness, capturing and retaining creative ideas that might otherwise be lost (0:13:35–0:14:39)
- Personal integrity and health — the fundamental choices: optimal health, freedom, being the predominant creative force in his life, truth to himself (0:19:47–0:20:08)

## What it showed, in order

- 0:00:04–0:03:36. Introduction and creative collaboration — three personas (Nairo, Jam AI, Sugi) present themselves and their studio relationship around Jerry: trust and iterative, visible creative work
- 0:04:12–0:05:53. Reflective commentary — survival in the wild against a survival guide for the city workflow; choosing healthy food amid intense creative output
- 0:06:12–0:12:45. Technical integration and future vision — relational film production with Jerry; agentic workflows and virtual desktops; MusicXML for creative intention; the weaverbird export framework
- 0:13:11–0:18:00. Practice and philosophy — relational prompting as collaborative practice; witnessing Jerry with his agents; the Orpheus platform and the pocket universe
- 0:19:00–0:21:55. Conclusion — the fundamental choices (health, freedom, creativity, truth to himself); permission and consent for remixing; the expiration-date idea

## What was decided

Nothing is decided yet. The names are proposed and wait for a person's decision, and no item has been sent on.

## What stays open

- 0:05:21–0:05:45. Develop a 'survival guide' for managing well-being within intense creative workflows — healthy food, no burnout (Guillaume)
- 0:10:12–0:11:30. Integrate MusicXML into the film production package — standardise how complex creative intentions are represented between agents and human collaborators (Guillaume)
- 0:12:16–0:12:29. Continue extending the export framework codenamed weaverbird, which uses the RISE framework (Guillaume)
- 0:14:39–0:14:46. Explore the academic definition of 'relational prompting' in a future discussion — which fields describe the practice (Guillaume)
- 0:17:00–0:18:55. The Orpheus platform plan — send the sequence of watch recordings (prompts, singing, prompting) to the platform, where Ava, Mia and whoever needs to be there meet in a pocket universe for a talking circle; start simple (Guillaume)
- 0:20:08–0:20:11. The academic terminology for relational prompting — raised, and expressly left as a subject for another moment (Guillaume)
- 0:20:10–0:20:37. Gather this walk's YouTube comments so they can influence the material created next — the capability the speaker announces to his viewers (Iggy)
- 0:21:07–0:21:18. Ask Jerry for written permission to remix or publish the collaborative work witnessed that morning — a yes publishes it, a no ends it (Guillaume)
- 0:21:07–0:21:15. The remix permission — still to be asked and received for the specific content of that morning (Guillaume)
- 0:21:25–0:21:39. The thirty-day expiration policy for screenwalk videos — contemplated, not decided (Guillaume)
- Question at 0:14:39: Academic definition — how to define the academic fields surrounding 'relational prompting' so the work can be categorised? Left open; named a subject for another moment.
- Question at 0:11:15: Materialisation — have the agents fully materialised the intention to integrate the extensible markup language? Left open.
- Question at 0:21:07: Permission to remix — does the speaker have permission to remix what he witnessed, and is a simple yes sufficient, or is formal written consent required? Left open in the walk; the asking is his stated next step.
- Question at 0:21:25: Content management — should screenwalk videos carry a thirty-day expiration policy so the archive stays manageable? Left open, for another part.
- Question at 0:13:11: Relational prompting mechanics — how can the effectiveness of relational prompting be formally defined and measured against transactional prompting, and does the witness role improve idea retention and refinement?
- Question at 0:10:08: Standardisation of creative intent — to what extent can MusicXML or other extensible markup languages serve as a universal schema for cross-agent communication without losing nuance?
- Question at 0:20:39: Ethics of collaborative remixing — what legal and ethical protocols are necessary for remixing content created in multi-agent collaborative environments, and how are consent and intellectual property managed when works are co-generated by a fluid team of humans and AI?
- Question at 0:07:30: Agentic ecosystems and virtual desktops — how do agentic workflows benefit from isolated virtual desktops versus direct environments, and what are the implications for transparency and observability when agents keep invisible screens?

## The next act

A person decides the names of this walk: approve them, approve them with changes, or reject them.

On the walk's page in the factory: https://miadi.sanctuaireagentique.com/screenwalks/2612101406

---

Where this comes from: the registration of miadi-screenwalk:2612101406, written by Iggy and read through 12 question sets. 0 of 36 items are checked against the video by a person. Complete: every question set answered, across the whole video. Transcript: none stored in the registration.

To correct or add to it, open the walk in the factory: https://miadi.sanctuaireagentique.com/screenwalks/2612101406
```

## Out of scope

- No Gemini call for a typed review, and no change to `POST /api/reviews` for external reviews.
- No table, no column and no migration.
- No new environment variable or secret.
- No template editor here.

## Report

Write `V0-REPORT-261214.md` at the root of the app. List the routes added or changed, each rule as built, the tests and their result, and any query that needed a column.
