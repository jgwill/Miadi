# Status

As of 2026-12-26. The repository was read at `4c5c003e` on 2026-12-22. **Specified. The page of a film's book is built** (04, The hosted book). The viewer with its own player is not. An interactive mockup with example data shows it.

## By phase

| phase | state | file |
|---|---|---|
| R Reverse-engineer | done | [`01-reverse-engineer.md`](./01-reverse-engineer.md) |
| I Intent | done | [`02-intent.md`](./02-intent.md), [`film-companion.kin.md`](./film-companion.kin.md) |
| S Specify | done, three held decisions stay open (H1, H2, H4). H3 was decided on 2026-12-26 | [`SPEC.md`](./SPEC.md), parts 03, 04, 07, 08, 10, the schema and its example, six drawings and their system |
| E Export | done | [`05-export.md`](./05-export.md), [`09-film-companion-mockup.html`](./09-film-companion-mockup.html), the rows of `rispecs/README.md` and `.miadi/capabilities.jsonl` |
| Return | not run. It waits for the first offline companion. One dated correction, below | [`05-export.md`](./05-export.md) |

## Built and not built

| | state |
|---|---|
| manifest for the 583 film | not written. The film is ready for it: v4 was watched and validated by Guillaume on 2026-12-15, verdict great [S30]. Jerry's own watching is awaited, apart |
| schema and complete example | written, and valid. No film, page or track stands behind the example |
| checks C1 to C13 | not written. Their code belongs to the kit's family |
| renderer | not chosen. The kit's family measures three |
| viewer | not built. The mockup shows its behaviour |
| page of a book | built, jgwill/Miadi#1309: `app/chronicle/film/[episode]/[film]/`, `lib/film-book.mjs`, `scripts/ops/film-book.mjs` |
| hosted viewer | not built, V13 |
| reading tools RT1 to RT4 | not built, after the connector's capability review |
| comparison | not run |

## Tried on the mockup

The mockup draws a stand-in for the film and a simulated player, so it proves the interaction and not the playback of a file. Walked on 2026-12-22 in Chromium 145.0.7632.6 and WebKit 26.0 through Playwright 1.58.2 on Linux, at 1280 and 400 px, in both themes [S26].

| | tried | result |
|---|---|---|
| T1 | one concept opened while playing, then "Return" | the position returned within 0.02 s of the held one, playing as before, in all eight walks |
| T2 | one passage kept, then a reload | still kept, position restored |
| T5 | reach a concept, open it, return, by keyboard alone | works, and the focus goes back to the concept. A screen reader was not tried |
| T6 | storage, parent document, network and cookies from a frame with `sandbox="allow-scripts"` | storage, parent and network refused in both engines. For cookies Chromium raises an error and WebKit gives an empty text [OB28] |
| T7 | widths and contrast | nothing scrolls sideways. The lowest text contrast measured is 5.29:1. Every control is at least 34 px |
| | a question written, left and opened again, then a reload with the film moved on | the words are kept, the passage is listed as kept "with a question not sent", the position is the held one, and the packet shown is the packet exported |
| | requests to the network | none |
| | without script | the windows, phrases, passages, readings and sources are readable |
| T3, T4 | another render, a flag of an earlier version | not tried. The mockup shows the first as a screen |

**A page opened from disk** hashes with SHA-256 and keeps web storage, in both engines tried [OB27]. Firefox, Safari on Apple's systems and a phone were not tried. The hypothesis of 04 is settled for two engines and open for the third.

**One pass of the interface critic** (`miadi-ui-critic`) read the first version and returned 23 findings, four of them rated as breaking. All four were corrected: the question screen now shows everything that would leave, a control that closed the passage no longer said "Stay here", a question left aside keeps its words, and the version screen names one version for each thing. The other findings were corrected too, except that the mockup's "Other version" screen is a button here and would be reached by the check in the built viewer. The specification (04) carries the changes. The critic did not read the corrected version.

## Checks on this folder

| check | result |
|---|---|
| `check_system` on [`film-companion.sysdf.json`](./film-companion.sysdf.json) | 0 error, 0 warning, 6 members, all scenario paths accepted |
| `rispecs_layout_check.py` on the repository, before | 45 folders, 3 errors, 117 warnings, 6 infos |
| the same, after | 45 folders, 3 errors, 117 warnings, 6 infos: unchanged |
| findings on `rispecs/film-companion/` | none, in the default listing or with `--all` |

## Citation gate

Run on 2026-12-22, before the pull request. A second agent, which had not written the text, read the folder against its sources and opened the cited files, the doors and the upstream records. It returned 23 findings. Each was checked again at its source by the session that wrote the text, and all 23 led to a change. The ones that changed the design:

| found | now |
|---|---|
| a manifest placed in a public episode would be public before anyone approved it | it waits outside the episode until the file door keeps `companion/` back (03, V13) |
| caption files do not count from the start of a scene, and drift inside one | times come from the cue sheet alone, C4 accepts only `film` |
| without SHA-256 a page would have trusted the film's length | the film does not play beside the companion, the text reading opens (04) |
| the manifest did not hold the phrases, titles and source lists that the views need | they are in the schema and the ERD (03) |
| an offered version could go back to draft, and a superseded one could not be withdrawn | both corrected in `CompanionLifecycle` |
| the readers of a comment and of an inquiry were given as one group | 07 gives each its own [S13] [S28] |

The numbered observations balance: 36 observed, 31 used, 4 parked, 1 dropped ([`06-source-ledger.md`](./06-source-ledger.md)). Every `[S…]` and `[OB…]` used is defined, checked by a script. No secret, private address or walk content is in the folder. The corrected text was read again by its authoring session and not by the second agent.

## Second reading

2026-12-22. An agent that had written neither text read both pull requests and returned ten findings [S33]. Each was checked again in the files by the authoring session. H1 to H4 stay open.

| | found | now |
|---|---|---|
| F1 | a source left out of the page was still in the manifest given beside it | two forms, AF1 to AF6 (10). C11 covers every source a passage rests on |
| F2 | the folders of the film, the work and the reader were one | three places, and a reader receives `reader/` alone (10) |
| F3 | the receipt had no shape, and nothing said how it is accepted | the kit's schema, RA1 to RA7 and OF1 to OF4 (10), the ERD and `CompanionLifecycle` |
| F4 | the page and the story of a format were not told apart | the page is always the whole page, the story is a `srcdoc` inside it (04) |
| F5 | the audience answer was bound by a date, and a hosted film cannot be hashed before it plays | bound by digest, and the check of a hosted film is the route's (10). Proposed, within H3 |
| F6 | the direction of a link and the form of the track were not stated | 03 for the meaning, the kit's 04 for the form |
| F7 | extracts, and no shape to test against | [`companion.schema.json`](./companion.schema.json) and [`examples/`](./examples/companion.json) |
| F8 | measures and slices waited on each other | the kit's 04 and 05. The screen-reader half of T5 is taken on a real companion (OF3) |
| F9 | a packet prepared offline could not name its readers | it is a draft with `readers: null`, and is not sent (07) |
| F10 | "Film Companion" also names an agent and may be read as an episode's book | a remark on H1, which stays open. The strings of the schema are not shown to a reader |

**Tried on the example, 2026-12-22**, with a scratch script and `jsonschema` 4.25.1:

| tried | result |
|---|---|
| the manifest, the reader's form, the audience answer and the receipt against their schemas | valid |
| the reader's form made again by a second program | the same content, one source fewer, and its bytes are the canonical ones |
| the reader's form made again by another session, with a program written from AF1 to AF6 alone | another digest at first: AF2 did not say that a `further` left empty is removed. It says so now, and the digest is the same |
| the digests the receipt gives for the manifest, the reader's form, the cue file and the audience answer | those of the files |
| sixteen files broken on purpose | each refused by its schema |
| nine manifests or answers broken on purpose, for C3, C5, C6, C7, C8, C9, C11 twice, and LN7 | each refused by the check it was made for, and by no other |

That script is not the kit's code. C1, C2, C4, C10, C12, C13 and RA4 were not tried on files.

## Third reading, 2026-12-24

Asked by Guillaume, after the kit's family gave its story format a name. An agent that had written neither text read both families and returned fifteen points [S34]. Four are for this folder. Each was checked in the files by the authoring session, and all four held. The others are in the `STATUS.md` of the kit's family. H1 to H4 stay open.

| | found | now |
|---|---|---|
| 4 | the kit's receipt gained a required field, and nothing here said so | a dated line in the kin file. No file here changes shape |
| 5 | 05 did not know the kit's checks V17 and V18 | "V6 to V12, V14 and V16 to V18" (05) |
| 7 | I4 did not say that the evaluation of text as code is refused | it says so (04) [OB35] |
| 15 | a build without an audience answer could pass RA6 and never RA1, RA3 or RA5 | the three rules say what holds without an answer. AF1 and AF2 say what the reader's form keeps: the sources a passage rests on, and in `further` only what the source's own audience opens to everyone the companion is for (10) [OB36] |

Tried on the example, with the scratch script of 2026-12-22: without an answer, AF2 gives the same reader's form as with it, because every source its audience may open is `public`.

| check, after these corrections | result |
|---|---|
| `check_system` | 0 error, 0 warning, 6 members, every scenario path accepted |
| `rispecs_layout_check.py` on the repository | 45 folders, 3 errors, 117 warnings, 6 infos: unchanged, none on this folder |
| sources and observations | every code used is defined. 36 observed, 31 used, 4 parked, 1 dropped |
| the example, the digests, the files broken on purpose | the results of 2026-12-22, unchanged |

## Corrections

**2026-12-22, 18:45, from Guillaume.** This folder said, from the sheet of the Episode 583 film, that nobody had yet said they watched v4, and made a watching the first step before a manifest. That was not true. Guillaume watched v4 and validated it on 2026-12-15, verdict great [S30]. Jerry's own watching is a separate matter and is still awaited.

The sentence came from a field left empty in the film's sheet [OB31]. The citation gate had checked that the sheet said it, and not whether it was so.

| changed | now |
|---|---|
| 08, pilot 1 | watched and validated by Guillaume, Jerry's watching apart |
| 08, pilot 2 | no watching is recorded for v1, which is not a proof that none happened. It is asked |
| 05, steps 1 and 6 | step 1 is done, step 6 asks and records |
| 01, 06 | what an empty record shows, S30, S31, OB31 |
| the kin file | a dated entry |
| the sheet of the film, Episode 583 | carries the watching |

## Open

- H1, H2 and H4, in [`SPEC.md`](./SPEC.md).
- V1 to V5, V13 and V15, in [`05-export.md`](./05-export.md).
- Clark and Brennan (1991), cited by jgwill/Miadi#1309, was not read. No sentence rests on it.
- The article behind S23 was read by its abstract.
