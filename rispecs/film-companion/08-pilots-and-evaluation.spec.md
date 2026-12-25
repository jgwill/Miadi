# 08 The two pilots and the comparison

> Part of [`SPEC.md`](./SPEC.md). Times are film time in seconds.

## Pilot 1: Episode 583, v4

The render was measured on 2026-12-22: SHA-256 `fb450485d6dc3fd8bbc11f58db0891fcbd7aa2ffaf2a1631d3706a76596e8d92`, 202.006 s [S4] [OB1]. **Guillaume watched v4 and validated it on 2026-12-15, verdict great** [S30]. The step that comes before P2 is therefore done.

Jerry's own watching is a separate matter. It is awaited, and it is recorded under his name when it happens. By the film's sheet, a remark gives a v5 [S4]. A v5 has another digest, so a companion made on v4 would be prepared again for it.

Corrected on 2026-12-22: this part said, from the film's sheet, that nobody had said they watched v4 [OB3]. The sheet had no record of it, and that is all it showed [OB31].

### Table W, the six windows

| window | from | to | title | concepts first named here | cues |
|---|---|---|---|---|---|
| w1 | 0 | 33 | Ce qui existe déjà | episode, talking circle, ceremony, turn, person | U1-1 to U1-6 |
| w2 | 33 | 58 | Une session seule | session, session type | U2-1 to U2-6 |
| w3 | 58 | 96 | La question devient un tour | seat, routing decision | U3-1 to U3-6 |
| w4 | 96 | 133 | Une session est démarrée | participation | U4-1 to U4-9 |
| w5 | 133 | 166 | La vie d'une participation | proposed, joined, working, waiting, answered, suspended, resumed | U5-1 to U5-6 |
| w6 | 166 | 202 | Le retour | returned, witnessed, closed | U6-1 to U6-6 |

The windows are the scenes of `cues/sections.json`, and the concepts are the shapes of `cues/reperes-r04.json` [S5]. The episode's own drawings of a session in a ceremony give the links [S29].

### Table C, the claims and their two readings

| claim | said in the film | now, read 2026-12-22 |
|---|---|---|
| A participation joins a session to a ceremony | proposed (U6-6, 189.67 to 196.06) | **observed**. The wheel's package names four roles and four origins for it [S8], and a route lists and records a ceremony's participations, merged 2026-12-08 [S7] |
| A routing decision opens a participation | proposed, with one trial told (U3-6, 86.83 to 93.92) | **proposed**. A participation can carry a `routing_decision_id` and the origin `routed` [S7] [S8]. No record type for the decision was found in `app`, `lib` or `packages` [S9] [OB8] |
| A ceremonial agent answers for the circle | proposed, not built (U3-5, 80.54 to 86.33) | **proposed**. The four participation roles are worker, witness, coordinator and companion [S8] [OB9] |
| The path is done by hand | observed (U4-9, 128.18 to 130.62) | nobody has looked since. In the manifest `now` is `null` and the passage leaves the question. HYPOTHESIS: still so. Settled by starting a session for a ceremony and seeing who writes its participation |

Table C is the first content of the manifest's `claim` fields. Its last column is read again when the companion is prepared.

## Pilot 2: Episode 596, v1

| window | from | to | title | concepts first named here |
|---|---|---|---|---|
| w1 | 0 | 25 | Un travail qui ne revient pas | separate repository |
| w2 | 25 | 49 | Le même passé | upstream, fork, commit |
| w3 | 49 | 73 | Une contribution, une branche | branch, pull request, draft |
| w4 | 73 | 99 | La prochaine part de là | accepted contribution |

The render is kept on another host. Its digest was read from the sheet and not measured [S6]. Its sheet has no record of a watching [S6], which does not say that nobody watched it [OB31]. Two things come before a manifest is written: the people of the film are asked who watched v1, and it is recorded, and the file is hashed on that host (C1, V5).

Its claims are about how git works, and few carry two readings. The sheet says that the last scene shows an accepted contribution in general and not a merge that happened [OB21]. The passage of w4 says the same.

Two things this pilot tests that the first does not: a film of another length and scene count under the same format, and a vocabulary that is not Miadi's.

## Audience

Neither episode's manifest names an audience, and an episode without one is public under the chronicle's rule [S14] [OB18]. A pilot companion is still offered first to an approved audience, by H4: `access.audience` is `named`, and `approval` points to the record that names the people.

## The comparison

### Question

Does a timed companion help a person who was not there understand a film, compared with the film alone and with the film and a glossary? jgwill/Miadi#1309 asks it.

### What is not assumed

Beege and Ploetzner (2024) gave 128 people an instructional video with learning time held equal. Navigation features had no effect on learning performance, and prompts to explain raised cognitive load [S23]. A companion may cost time and attention and return nothing. The study is built to be able to say so.

### Conditions

| | condition | what the reader has |
|---|---|---|
| **A** | film only | the film with its captions |
| **B** | film and glossary | the film, and the same passages as one page in alphabetical order |
| **C** | timed companion | the film with the viewer of 04 |

B holds exactly the text of C. What differs is the timing, the map and the return.

### Protocol

- Each person sees both films, in two different conditions. Orders are balanced so that each film meets each condition as often.
- People who were in the ceremony and people who were not are counted apart.
- Each person agrees before taking part, may stop, and is told what is recorded. Reading traces stay on the device until the person hands them over.
- It is a small pilot. It looks for large differences and for reasons, and claims no general effect.

### Measures

| | measure | how |
|---|---|---|
| **E1** | understanding | six questions per film, two of them on what is built and what is proposed |
| **E2** | time to a source | from the question to the right source opened |
| **E3** | interruptions | pauses and seeks, each marked as the reader's own |
| **E4** | continuity | whether the reader returned to the held position, and how long they were away |
| **E5** | accessibility | E1 and E2 done by keyboard, and with a screen reader |
| **E6** | usefulness of the question | whether the people who made the film can answer it without asking what it is about |
| **E7** | time on task | total time, shown beside every other measure |

### What would change the design

| finding | then |
|---|---|
| C is no better than B on E1 and costs more time | the text reading and the glossary are kept, and the timed map becomes optional |
| people in C leave the film and do not return | the return control and the switch of 04 are drawn again |
| E1's two questions on built and proposed improve only with the two readings | the readings move into the glossary as well |
