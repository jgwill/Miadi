# 06 Source ledger

> Every source this family drew on, with the date it was read, what it supports and how far it is trusted. Every observation made on the way, numbered when it was seen, and what became of it. All readings are of 2026-12-22 unless a row says otherwise. Code was read at jgwill/Miadi `4c5c003e`.

**Confidence.** *High*: read or measured directly for this work, on the surface that decides. *Medium*: read through one step, an abstract, a sheet, another person's report. *Low*: relayed or produced by a machine and not checked.

## Sources

| | source | supports | confidence |
|---|---|---|---|
| S1 | jgwill/Miadi#1309 and its comment | the intent, the four acceptances, the two pilots, the review before a public endpoint | high |
| S2 | jgwill/miadi-orchestration-kit#257 and its comment | the split between design and tool | high. Its statements about another host: medium |
| S3 | `https://llms.jgwill.com/llms-rise-framework.txt`, version 2.5.1 of 2026-12-06 | the phases, the files, the citation gate, the HTML export | high |
| S4 | Episode 583, `film/261214-une-session-prend-sa-place/film.md` and `keep/une-session-v4.mp4`, hashed and probed | version v4, SHA-256 `fb450485…6e8d92`, 202.006 s, rendered 2026-12-15 | high |
| S5 | the same folder, `cues/reperes-r04.json` (SHA-256 `91a85068…603ccbb`), `cues/sections.json` (`cc8e7ec2…239e0a30`), `dialogue/scene-N.vtt` | 39 phrases with ids, starts, ends and words, 44 named shapes with one time each, six scenes. Each caption file was compared with the sheet | high |
| S6 | Episode 596, `film/261215-un-fork-et-son-amont/`, sheet and cues | four scenes, 99 s, phrase ids | high for the cues. The render is on another host, its digest was read from the sheet: medium |
| S7 | `app/api/ceremony/[id]/participations/route.ts`, jgwill/Miadi#1236 merged 2026-12-08T16:43:18Z as `0ced12fb` | a door lists and records participations, and accepts a `routing_decision_id` | high |
| S8 | `@medicine-wheel/ontology-core` 0.34.1, `participation.js` | four roles: worker, witness, coordinator, companion. Four origins: named, default, moved, routed | high |
| S9 | search for `ceremonial_agent`, `RoutingDecision`, `routing_decision`, `routingDecision` in `app`, `lib`, `packages` (`*.ts`, `*.tsx`, `*.json`) | one use, in S7. No record type for a routing decision, no ceremonial agent, in those surfaces | high for the surfaces named. The wheel's own repository was not searched |
| S10 | `app/chronicle/books/[story]/route.ts` | a book opens by story id, never by path | high |
| S11 | `app/api/chronicle/episodes/[ref]/files/[...path]/route.ts` | media by byte range under the audience, HTML as a download | high |
| S12 | `rispecs/episode-participants/`, `packages/connector/src/comments.ts`, `EpisodeComments.tsx` | a comment at a position of a media file, and the address that points at it | high |
| S13 | `packages/connector` 0.1.63, `registerTool(` counted, texts of `open_inquiry` and `comment_on_episode` | 64 tools, and what the two say they publish | high for the code. What a given caller may call was not tried |
| S14 | `lib/chronicle-audience.ts` | a community episode is not named to a visitor, an episode without an audience is public | high |
| S15 | `packages/episodic-memory-schema/src/story-library-manifest.ts`, `episode-story.ts`, `packages/AGENTS.md` (jgwill/Miadi#592) | who declares, lists, derives and renders a story, and the two kinds of story id | high |
| S16 | `packages/passages/rispecs/` | a book is stamped against its episode's files and drift is refused | high |
| S17 | `rispecs/media-provider/` | media addressed by SHA-256 | high for what is proposed. Not built |
| S18 | walk 2612050753, Episode 257, registration and chapter headings | that the walk exists and is an ancestor by the brief. No rule rests on it | low. The headings were read by a machine and are marked unverified |
| S19 | the formulation of 2026-11-30, as relayed by the session brief | that an earlier text exists. No rule rests on it | low. The original was not found on gaia |
| S20 | WHATWG HTML, web storage | a document with an opaque origin gets a `SecurityError` | high |
| S21 | W3C Web Annotation Data Model, W3C WebVTT | the names of the selectors, and caption times | high |
| S22 | `klembot/chapbook` at 2.3.1, `src/runtime/state/state.ts` and its guide on continuity | the format saves its state to web storage by default, so it cannot do so in the frame of rule I2 | high. Used by the kit's family, which specifies the renderer |
| S23 | Beege and Ploetzner, *Learning from interactive video: the influence of self-explanations, navigation, and cognitive load*, Instructional Science, 2024, doi:10.1007/s11251-024-09693-5 | 128 participants, learning time held equal: no effect of navigation or prompts on performance, and prompts raised cognitive load | medium. The abstract was read, not the article |
| S24 | `rispecs/scenario-participation/scenario-participation.kin.md` | a session of 2026-11-11 whose sign-in had no contribute scope | medium. One session's record |
| S25 | search for "film companion", "hyperbook", "companion manifest" in `packages`, `app`, `lib`, `rispecs`, `foundations`, `docs`, and in the pull requests and branches of jgwill/Miadi | nothing of this kind exists there. One line uses the words for an agent | high for the surfaces named |
| S26 | the walk of [`09-film-companion-mockup.html`](./09-film-companion-mockup.html) in Chromium 145.0.7632.6 and WebKit 26.0, through Playwright 1.58.2 on Linux | what a page opened from disk can do, what a sandboxed frame is refused, contrast, widths, keyboard | high for those two engines. Safari itself, Firefox and a phone were not tried |
| S27 | `lib/chronicle-room.ts` and `@miadi/episode-vessel` | the folders of an episode the file door keeps back | high |
| S28 | `packages/connector/src/record-shares.ts` | who reads a record of the ledger | high for the code |
| S29 | Episode 583, `diagrams/`: one system, one data drawing, one machine, two sequences | the relations among session, participation, circle and ceremony | high |
| S30 | Guillaume's correction, received by the authoring session on 2026-12-22 at 18:45 | he watched v4 of the 583 film and validated it on 2026-12-15, verdict great. Jerry's own watching is separate and awaited | high. The person who watched says so |
| S31 | `film.py`, the tool that writes a film's sheet, functions `write_sheet` and `v_sheet`. Its branch is not pushed (jgwill/miadi-orchestration-kit#255), so it was read on the host that keeps it | the default sentence of a sheet, and the `--watched-by` field that replaces it | high |
| S32 | WHATWG HTML, "determining navigation params policy container", read on 2026-12-22 | a `srcdoc` document receives a copy of its parent's policy | high for the text. No engine was tried with a compiled story |
| S33 | a second reading of both pull requests, by an agent that had written neither, kept in Episode 587 (miadi-chronicle://587) and received on 2026-12-22 | ten findings, each checked again here in the files before anything changed | high for what the two texts said |
| S34 | a second reading of `efe85b7e` here and `0966242` in the kit, by an agent that had written neither text, asked by Guillaume and received on 2026-12-24 as a steering correction in two parts | fifteen points, four of them for this family, each checked in the files before anything changed | high for what the two texts said |

Not read, though jgwill/Miadi#1309 cites it: Clark and Brennan (1991) on grounding. No sentence here rests on it.

## Observations

Each was numbered when seen. *Used* says where. *Parked* and *dropped* give the reason.

| | observed | became |
|---|---|---|
| OB1 | The digest and length of the v4 file match its sheet | used: SPEC, 08 |
| OB2 | `plan.json` of the 583 film still says v3 while v4 is in force | used: 03, the digest is the identity |
| OB3 | On 2026-12-22 the sheet of the 583 film read "personne n'a encore dit l'avoir regardée" for v4. It was not a true fact about the film: see OB31 | used: 01, 08, the correction in STATUS |
| OB4 | On gaia the film's `exports/` folder is absent and `keep/` holds v4 in git | used: 01, section F |
| OB5 | Caption files count from the first word of each scene, the cue sheet from the start of the film. In scene 5 of the 583 film the two drift apart by 2.5 s from the fourth phrase | used: 01, 03 (`time_base`) |
| OB6 | The sections end at 202 s, the file lasts 202.006 s | used: 03, the tolerance of C5 |
| OB7 | The film calls the participation proposed. Its door was on `main` a week before v4 was rendered | used: 01, 02, 03, the reason for two readings |
| OB8 | A participation can name a routing decision, and no record type for one was found | used: 08, table C |
| OB9 | "Ceremonial agent" is not one of the four participation roles | used: 08, table C |
| OB10 | The book route sends its own set of response headers, chosen for books | parked: the hosted companion's headers are chosen with H3. The frame's document carries its policy itself (04, I4) |
| OB11 | The file route sends an episode's HTML as a download | used: 01, SPEC |
| OB12 | "Film companion" already names an agent in `rispecs/ceremony-threshold/` | used: H1 |
| OB13 | "Companion" also names two packages and a door of the platform | used: the kin file, under H1 |
| OB14 | `comment_on_episode` publishes at once, to every signed-in person who may open the episode, and to its Root Circle when the author sits there | used: 07 |
| OB15 | The connector registers 64 tools | used: 07 |
| OB16 | An opaque origin has no web storage | used: 04, I3 |
| OB17 | `story:` and `story-document:` ids name different things | used: 03 |
| OB18 | Neither pilot's `episode.yaml` has an `audience:` field | used: 08 |
| OB19 | The chapter headings of walk 2612050753 are marked unverified | used: 01, and S18's confidence |
| OB20 | The formulation of 2026-11-30 was not found on gaia | used: 01, and S19's confidence |
| OB21 | The 596 sheet says its last scene shows an accepted contribution in general | used: 08 |
| OB22 | Captions exist for each scene and carry the phrase ids | used: 01, the second scenario of SPEC |
| OB23 | The connector's text for `comment_on_episode` repeats who reads a comment | dropped: the same fact as OB14 |
| OB24 | `rispecs/` had 3 errors and 117 warnings of the layout checker before this folder existed | parked: other topics' folders, out of scope. The counts are in STATUS |
| OB25 | A cue-sheet format is being drafted outside `main` | parked: read again when it is merged. The manifest records the format of the cue file it read |
| OB26 | `mw-repomap` refuses an app row whose `--path` holds no `package.json`, and accepts it without a path | parked: a behaviour of that tool. The row is stated without a path |
| OB27 | A page opened from disk hashes a file with SHA-256 and keeps web storage, in Chromium 145 and WebKit 26 | used: STATUS, 04's hypothesis, V2 of 05 |
| OB28 | In a sandboxed frame both engines refuse storage, the parent document and the network. For cookies Chromium raises an error and WebKit gives an empty text | used: STATUS, test T6 |
| OB29 | The file door answers 415 for a `.vtt` file | used: 01, 04, captions made from the phrases |
| OB30 | Without a sign-in, the file door gives `plan.json` of the 583 film | used: SPEC, 03, where the files wait, V13 |
| OB31 | That sentence is what the sheet's tool writes when its `watched_by` field is empty. It shows that no watching was recorded, and not that none happened | used: 01, 08, the correction in STATUS |
| OB32 | A `srcdoc` document is held by the page's policy as well as by its own, so the page's must allow what the story needs | used: 04, I4 |
| OB33 | In the cue files of both pilots no time has more than three decimals | used: 03, 10, the schema, PA4 of the kit |
| OB34 | The two texts of 2026-12-22 gave a manifest and a receipt by extracts alone, and named no file as the reader's | used: 10, the schema, the examples |
| OB35 | The policy of I4 refuses the evaluation of text as code, and did not say so. The engine inside the kit's story format evaluates some of what it reads, and the kit now writes its passages without it (OB38 of the kit's ledger) | used: 04, I4 |
| OB36 | A build without an audience answer could pass RA6 and never RA1, RA3 or RA5, and no rule said what its reader's form leaves out | used: 10 |

Balance: 36 observed, 31 used, 4 parked, 1 dropped.
