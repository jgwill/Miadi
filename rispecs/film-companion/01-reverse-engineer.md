# 01 Reverse-engineer: what already holds a film's meaning

Read on 2026-12-22 at jgwill/Miadi `4c5c003e` and in the chronicle on gaia. `[S…]` names a source and `[OB…]` an observation in [`06-source-ledger.md`](./06-source-ledger.md).

## A. Core creative intent

Two earlier texts point the same way. Neither carries a rule of this family.

- A written formulation of 2026-11-30 reached this work through the session brief. The original was not found on gaia, and no agreement to publish it was found, so its words are not given here [S19].
- The walk 2612050753 of Episode 257 (miadi-chronicle://257) is named by the brief as an ancestor. Its chapter headings were read by a machine and its registration marks them unverified, so nothing here rests on what it says [S18].

jgwill/Miadi#1309 gives the intent its present form: a film that came from a ceremony becomes intelligible to people who were not there, and to agents, with no change to the film [S1].

What people create with it: their own understanding of a film, at their own pace, and questions that carry their sources back to the people who made it.

## B. User creation flows

| who | what they make today | with what |
|---|---|---|
| the film's authors | a linear film from a dialogue whose every phrase has an id and a time | the film folder of an episode: `dialogue/`, `cues/`, `film.md` [S4] [S5] [S6] |
| a person who watches | a comment at a position of a media file, read by every signed-in person who may open the episode | the episode's page, or `comment_on_episode` [S12] [S13] |
| an agent | an open question for a circle, with its references | `open_inquiry` [S13] |
| a story's author | a book projected from an episode, checked against the episode's files | `passages` [S16] |

A person who does not know a word in the film finds no companion to open beside it [S25].

## C. Feature inventory

| exists | what it gives a companion | source |
|---|---|---|
| `cues/reperes-r04.json` (Episode 583) | 39 phrases with an id, a start and an end in film time, and 44 named shapes with one time each and no id | [S5] |
| `cues/sections.json` | the scenes, with start and end in film time | [S5] |
| `dialogue/scene-N.vtt` | captions with the same phrase ids, timed from the first word of each scene | [S5] [OB5] |
| the film sheet `film.md` | the version in force, a digest prefix, and who is recorded as having watched it. An empty record is not a proof that nobody watched | [S4] [S31] [OB3] [OB31] |
| `GET /api/chronicle/episodes/{ref}/files/{path}` | text, media by byte range, and HTML as a download, to whoever may open the episode. A `.vtt` file is refused with 415 | [S11] [OB11] [OB29] [OB30] |
| `lib/chronicle-audience.ts` | a community episode is not named to a visitor | [S14] |
| `/chronicle/books/{story}` | a Twine book opened by its story id, never by a path | [S10] |
| `@miadi/episodic-memory-schema` | stories by id, linked to episodes, and a separate relation to story documents | [S15] |
| `rispecs/media-provider/` | media held by SHA-256, proposed | [S17] |

No companion, manifest or viewer exists: a search for "film companion", "hyperbook" and "companion manifest" in `packages`, `app`, `lib`, `rispecs`, `foundations` and `docs` found one line, which uses the words for an agent [S25] [OB12].

## D. Aspirational and creative goals

- A newcomer follows the film without having been in the ceremony.
- A word the film leaves open says whether the thing exists. In Episode 583's film the difference between built and proposed is part of what is told [OB7].
- An agent answers about a film from the same passages the person reads, and says where each answer comes from.
- What a person sets aside stays theirs until they decide to send it.
- More navigation is not assumed to help. The one controlled study read for this work found no effect of navigation features on learning when learning time was held equal [S23].

## E. Structural patterns worth preserving

1. **Source and rendering travel together.** `passages` stamps a book against the files it came from and refuses drift [S16].
2. **A reader supplies an id, never a path.** The book route takes a story id and finds the file from the catalog [S10].
3. **The digest is the version.** The film sheet names each render by SHA-256 [S4].
4. **Every phrase has an id.** The cue ids of the pilots can carry links without a new numbering [S5].
5. **A comment points at a position.** `miadi-chronicle://<n>/<path>#t=<seconds>` is specified in `rispecs/episode-participants/SPEC.md` [S12].
6. **The schema declares, the enumerator lists, `passages` derives, the app renders** (jgwill/Miadi#592) [S15].

## F. Prototype addresses

| prototype | address |
|---|---|
| film of Episode 583, v4 | `miadi-chronicle://583/film/261214-une-session-prend-sa-place/keep/une-session-v4.mp4` |
| its cue sheet | `miadi-chronicle://583/film/261214-une-session-prend-sa-place/cues/reperes-r04.json` |
| film of Episode 596, v1 | `miadi-chronicle://596/film/261215-un-fork-et-son-amont/` |
| this specification's mockup | [`09-film-companion-mockup.html`](./09-film-companion-mockup.html) |
