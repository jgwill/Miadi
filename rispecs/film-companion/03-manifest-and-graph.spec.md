# 03 The manifest and the one graph

> Part of [`SPEC.md`](./SPEC.md). Drawn in [`film-companion.erdf.json`](./film-companion.erdf.json) and [`companion-lifecycle.smdf.json`](./companion-lifecycle.smdf.json).

## Creative intent

Authors describe once what a film names, when, and how those things relate. Everything a reader or an agent sees comes from that description, so a correction is made in one place.

## The file

`companion.json`, UTF-8, schema `miadi.film-companion/1`. Its exact shape is [`companion.schema.json`](./companion.schema.json): required fields, closed lists, ids, dates. The schema is in force when it and a drawing or a sentence disagree. A complete manifest that passes is [`examples/companion.json`](./examples/companion.json). This file is its authors' copy. What a reader receives is made from it, by [`10`](./10-two-copies-and-acceptance.spec.md). It waits where [Where the files wait](#where-the-files-wait) says.

```json
{
  "schema": "miadi.film-companion/1",
  "companion_id": "fc-583-une-session-prend-sa-place",
  "companion_version": "0.1.0",
  "language": "fr",
  "film": {
    "episode": "miadi-chronicle://583",
    "film_id": "261214-une-session-prend-sa-place",
    "version": "v4",
    "sha256": "fb450485d6dc3fd8bbc11f58db0891fcbd7aa2ffaf2a1631d3706a76596e8d92",
    "duration_s": 202.006,
    "media_ref": "miadi-chronicle://583/film/261214-une-session-prend-sa-place/keep/une-session-v4.mp4"
  },
  "cues": {
    "path": "cues/reperes-r04.json",
    "format": "reperes",
    "sha256": "91a85068a0529d238ba91b87266c8b3e23b0e366a3ef78cbd378e1232603ccbb",
    "time_base": "film"
  },
  "access": { "audience": "named", "approval": null, "consent": null },
  "attribution": { "film": ["…"], "companion": ["…"] },
  "windows": [
    { "id": "w4", "title": "Une session est démarrée", "start_s": 96, "end_s": 133 }
  ],
  "phrases": [
    { "id": "U4-1", "start_s": 97.0, "end_s": 101.22, "voice": "Nyro", "text": "…" },
    { "id": "U4-8", "start_s": 121.47, "end_s": 127.68, "voice": "Nyro", "text": "…" }
  ],
  "concepts": [
    { "id": "participation", "label": "Participation", "passage": "p-participation",
      "cues": ["U4-1", "U4-8"] }
  ],
  "links": [
    { "from": "session", "to": "participation", "kind": "prerequisite" }
  ],
  "passages": [
    { "id": "p-participation", "concept": "participation", "text": "…",
      "sources": ["s-film-u6-6", "s-door-1236"],
      "claim": {
        "said": { "status": "proposed", "source": "s-film-u6-6", "read_at": "2026-12-22" },
        "now":  { "status": "observed", "source": "s-door-1236", "read_at": "2026-12-22" }
      },
      "next_inquiry": "…" }
  ],
  "sources": [
    { "id": "s-door-1236", "title": "The door that records participations", "kind": "code",
      "address": "https://github.com/jgwill/Miadi/pull/1236", "audience": "public",
      "revision": "0ced12fb", "selector": { "type": "FragmentSelector", "value": "…" } }
  ]
}
```

This extract of the first pilot is partial and does not pass: it names ids it does not hold, and an ellipsis is text an author writes. Its film and cue digests were measured on 2026-12-22 [S4] [S5].

## What each part means

| part | meaning |
|---|---|
| `film` | One render. The digest is the identity, the version a label for people. A plan or a project file that carries another label does not count [OB2] |
| `cues` | The file the times were read from. `time_base` is `film`, the only one accepted. `path` is relative to the film folder. `format` names how the file was read, `reperes` for the pilots' (below). The pilots' caption files count from the first word of each scene, and in scene 5 of the 583 film they run 2.5 s early from the fourth phrase on, because the film holds a pause they lack [OB5]. Times are taken from the cue sheet and never from those files |
| `windows` | What a reader sees as one stretch. Start included, end not included. They follow each other from 0 to the end of the film |
| `phrases` | What is said, copied from the cue file with its ids, times and words, so that captions and the text reading need no other file. `voice` is optional |
| `concepts` | The nodes. A concept has one id for life, one label in the film's words, one passage, and `cues`: the ids of the phrases that say it. Its times are those of the phrases. A shape of the cue sheet has one time and no id, so it is attached to the phrase during which it appears |
| `links` | `prerequisite`: `from` is read before `to`. `part_of`: `from` is a part of `to`. `related`: no direction, written once. The kinds are closed in version 1 |
| `passages` | A text that can be read alone, at most 120 words. `sources` are the ids of those its words rest on, at least one. `further`, optional, are the ids of others a reader could open, on which its words do not rest. `next_inquiry` is a question its authors leave open |
| `claim` | Present when the passage says that something exists, is planned or was decided. Its authors judge that, and no check guesses it. The source of a reading is one of the passage's `sources`. See below |
| `sources` | Each has a `title`, a `kind` (`film`, `code`, `record`, `page` or `note`), an address a reader can open and a selector that says where in it. `words` holds what is said there when the selector is a time. Selectors use the Web Annotation names: `TextQuoteSelector` for words, `FragmentSelector` for a media time such as `t=121.47,127.68` [S21] |
| ids | One set for the whole manifest: a window, a phrase, a concept, a passage and a source never share an id, because an address and a message carry the id alone |
| `access` | Who may open the companion: `named`, `community` or `public`, from narrow to wide. `named` points with `approval` to the record that names the people. `consent` points to the agreement of the people in the film |
| `attribution` | The film's authors and the companion's authors, in two lists |

### What is read from a `reperes` cue file

| in the file [S5] | in the manifest |
|---|---|
| `phrases[]`: `id`, `de`, `a`, `voix`, `texte` | a phrase: `id`, `start_s`, `end_s`, `voice`, `text`, unchanged |
| `scenes[]`: `nom`, `start_s`, `duree_s` | a window: title, start, and start plus length. Its id is `w` and its rank |
| `formes[]`: `forme`, `t` | a concept proposed to the author, attached to the phrase during which `t` falls, or to the last one before it |

A phrase belongs to the window in which it starts. A concept and its passage belong to the windows of its phrases. Times have at most three decimals in the files of both pilots [OB33] and in the manifest, so nothing is rounded.

### The shape and the drawing

The ERD draws the same data as tables. A list of the manifest is an entity there, `concepts[].cues` is `ConceptCue`, and `said` and `now` are two rows of `ClaimReading`. `attribution` and `selector` are objects in the file and one field each in the drawing.

## Two readings of a claim (K3)

| status | it means | it needs |
|---|---|---|
| `proposed` | someone wants it or drew it | the words or the drawing that say so |
| `observed` | someone saw it, in code, in a record or running | where and when it was seen |
| `verified` | someone tried what the claim says and it held | the trial, its date and its result |

`said` never changes once the film version is fixed. `now` is read again when a companion version is prepared, and keeps its date, so an old reading shows its age. When nobody has looked since the film, `now` is `null`, the passage leaves the question in `next_inquiry`, and the viewer says "Nobody has looked since the film". That is said of our reading and not of the thing. The viewer shows both, each with its own source and date, also when they agree.

The film of Episode 583 is why there are two. It presents the participation as proposed. A door that lists and records participations was merged on 2026-12-08 [S7], before v4 was rendered on 2026-12-15 [S4]. One status could only be wrong about the film or wrong about the platform [OB7].

## Views computed from the graph (K2)

| view | how |
|---|---|
| current at `t` | the concepts with a phrase where `start_s <= t < end_s` |
| the map so far at `t` | the concepts with a phrase where `start_s <= t`, and the links between them |
| the whole map | every concept, those not yet named drawn as such |
| the text reading | windows in order, each with its phrases, concepts and passages |
| the Twine story | one passage of the story per passage of the graph, written by the toolchain |
| the captions | the phrases, as a caption track |
| the metadata track | a WebVTT file with one cue per pair of concept and phrase, so a player can follow times without a timer. Its form is in the kit's `04` |

Each is computed from the reader's form of [`10`](./10-two-copies-and-acceptance.spec.md). None is edited. A change is made in the manifest and the views are made again.

## The checks

The toolchain runs them, and a viewer runs the first two again when it opens. A failed check stops the build. Its message names the field, the value expected and the value found.

| | check | refuses when |
|---|---|---|
| **C1** | `render_mismatch` | the film file's SHA-256 is not `film.sha256` |
| **C2** | `duration_mismatch` | the measured duration differs from `duration_s` by more than 0.1 s |
| **C3** | `cue_mismatch` | the cue file's SHA-256 is not `cues.sha256` |
| **C4** | `time_base_unknown` | `time_base` is missing or is not `film` |
| **C5** | `window_order` | windows overlap, leave a stretch uncovered, or end more than 0.5 s from the film's end |
| **C6** | `cue_out_of_place` | a phrase lies outside the film or differs from the cue file in id, time or words, or a concept names a phrase the manifest does not hold |
| **C7** | `link_target_missing` | a link, a concept, a passage or a claim names an id that does not exist, or a claim names a source its passage does not list in `sources` |
| **C8** | `prerequisite_circle` | prerequisites lead back to where they began |
| **C9** | `duplicate_id` | an id is used twice |
| **C10** | `claim_without_reading` | a reading lacks a status, a source or a date, `said` is missing, or `now` is `null` and the passage leaves no question |
| **C11** | `audience_too_wide` | the companion's audience may not open its episode, its film, or a source listed in a passage's `sources`, by the audience answer of `10` |
| **C12** | `path_outside` | `cues.path`, resolved from the film folder with its links followed, ends outside that folder. Where the manifest itself lies does not count |
| **C13** | `language_missing` | no language tag |

C5's tolerance follows from the first pilot: its sections end at 202 s and its file lasts 202.006 s [OB6].

## Access

- A companion is never wider than its episode, its film, or a source on which a passage rests. This is asked and compared with what the manifest states (C11).
- A source of `further` that a reader may not open is left out of what they receive, in every file and inside the page ([`10`](./10-two-copies-and-acceptance.spec.md), AF1 to AF6). The page does not name it, because a community episode is not named to a visitor [S14]. The build receipt counts what was left out.
- An export is made for one audience. Changing the audience is a new build.
- An indirect path is a path: a link through a second companion, a preview image and a search answer obey the same rule.

### Where the files wait

The file door serves an episode's folder to whoever may open the episode, and keeps back `ceremonies/` and most of `captures/` [S11] [S27]. A `companion/` folder is not among those it keeps back. A manifest put in a public episode would be public before anyone approved it, and after someone withdrew it [OB30].

So until the door keeps `film/<film folder>/companion/` back in the same way, a companion waits in its authors' working folder, outside the episode. That change belongs to `@miadi/episode-vessel`, and V13 of [`05-export.md`](./05-export.md) tries it with each kind of caller. After it, the files can live in the episode in every state, and only the hosted page, which knows the approval, gives out the reader's copy. The authors' copy is given to no reader in any state.

## The life of a companion version

[`companion-lifecycle.smdf.json`](./companion-lifecycle.smdf.json): `Draft`, `Checked`, `Rendered`, `Offered`. A refusal returns to the author. A build becomes `Rendered` when RA1 to RA7 of [`10`](./10-two-copies-and-acceptance.spec.md) hold, and `Offered` when OF1 to OF4 do too. When the film, its cues or who may open them change, a version not yet offered goes back to `Draft`. An offered one becomes `OutOfStep`: it still opens on the film it names, and it is not edited. The correction is a new version, and once that is offered the earlier one is `Superseded` and stays readable. From any offered state, `Withdrawn` opens for nobody, and its record says who asked.

Only a person moves a companion to `Offered` or `Withdrawn` (H4).

## Relations

- **To the film.** Written in the manifest today. Its name and its home in the schema are H2.
- **To the episode-to-book relation.** Not used. A companion's rendering may be a Twine story, and that does not make it the episode's book. `story:<name>` ids name published stories and `story-document:` ids name story documents [S15] [OB17]. A companion takes neither.
- **To `passages`.** `passages` projects an episode into a book and stays read-only toward it [S16]. A companion is written by authors and read by the same discipline: hashes compared, never recomputed to agree.
- **To the media provider.** When it is built, `media_ref` may be a `miadi-media:` address. The digest is already the identity on both sides [S17].

## The address of a passage

`miadi-chronicle://<n>/film/<film folder>/companion#<passage id>`. It names the passage and no file, and the page that opens it applies the access rules. The chronicle's grammar accepts a path and a fragment [S12]. No new scheme is proposed.
