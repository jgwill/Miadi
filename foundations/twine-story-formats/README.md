# twine-story-formats

What each of the four Twine story formats gives a book that goes with a film, read at its source and
measured in a browser, and what that says of the format we make. It grounds the film companion
(jgwill/Miadi#1309) and its story format (jgwill/miadi-orchestration-kit#257).

| | |
|---|---|
| address | `miadi-foundation:twine-story-formats` |
| date | 2026-12-29 |
| method | `deep-research-foundations@0.3.0`: six lanes, one set of measures, a check of what is missing and a synthesis, all by one seat |
| verification | mixed: 47 sources, 42 opened (nine of them as an abstract), 2 read in an excerpt, 3 as a record only. No finding rests on those 3 |
| second reading | by the same seat: 16 quotations compared word for word with their sources, and four statements corrected. Then by a reader who did not write the claims (SR5), the same day: see [below](#the-reading-by-another-seat) |
| grounds | jgwill/Miadi#1309, `rispecs/film-companion/`, jgwill/miadi-orchestration-kit#257, the skill `miadi-film-companion` |
| accountable | Guillaume, who asked for it. The seat that wrote it ran in the `gmusic` account on gaia |

## What it says

1. **None of the four is made for a film.** Each plays one as plain HTML, and each removes it when the page turns.
2. **Chapbook stays the right base for ours.** It is the smallest, it keeps the reader's place, it is extended without being changed, and access is its first stated goal.
3. **Ours is the only one of six files that works in a locked frame**, the place where a companion is shown.
4. **Harlowe is zlib, not GPL.** An earlier study of ours had it wrong.
5. **A film can stay beside the pages while they turn.** A trial format does it on Chapbook's engine, unchanged. Whether it helps a reader is not known.
6. **Nobody has tried a companion with readers**, on a phone or with a screen reader.

## Read in this order

1. [`synthesis.md`](./synthesis.md): the comparison, findings F1 to F5, proposals P1 to P6, what must not be claimed.
2. [`intent-understanding.md`](./intent-understanding.md): the request in Guillaume's words, and the six questions.
3. [`measures.json`](./measures.json): the seven-page book in six files, in Chrome.
4. [`lanes/`](./lanes/): [Harlowe](./lanes/T1-harlowe.md), [SugarCube](./lanes/T2-sugarcube.md), [Chapbook](./lanes/T3-chapbook.md), [Snowman](./lanes/T4-snowman.md), [a format of ours](./lanes/T5-a-format-of-ours.md), [reading beside a film](./lanes/T6-reading-beside-a-film.md).
5. [`context-layer.md`](./context-layer.md) and [`source-ledger.yaml`](./source-ledger.yaml).

## The reading by another seat

Done on 2026-12-29 by a session of the `mia` account, which had written the context page of the request and none of the claims. It read the whole packet and checked these against their sources:

| claim | how | result |
|---|---|---|
| T1 H1, Harlowe is zlib | `LICENSE` and `package.json` read on the default branch, on 3.x and at v3.3.8 and v1.2.4, and in the mirror | holds |
| the files measured are the ones Twine carries | sha256 of Harlowe 3.3.9, SugarCube 2.37.3, Chapbook 2.3.1 and Snowman 2.1.4 against twinejs at `4edcbe67` | the same bytes |
| T5 O2, the locked frame | another script, in Chrome, on the six published books | holds: Miadi Companion alone opens and turns its pages there |
| T5 O6, the notices | the six published books searched for their engine's author and licence | holds. The "MIT License" lines in the books of Chapbook, Harlowe and Snowman 2.1.4 belong to other packages |
| T5 O7, the security fault | Twine's release notes | the quotation is exact |
| T6 R3, text near the film | the abstract deposited with the DOI | the four figures are exact |

Two details of `measures.json`: SugarCube's list of errors in the frame is empty, while the message quoted in T2 S4 was seen again in this reading. `scene_end_asked_s` is 37 because that measure was taken on the page of the scene from 35 to 37 seconds.

Not checked again: the other findings, and the research of T6 apart from R3.

**A correction to T5 O5, 2026-12-29.** This reading let the finding pass, and it said too much. The focus is on the document after a page turns, as measured. What follows from it was then measured with Miadi Companion 1.1.3, on a book of 17 pages:

| the page was opened from | the next Tab, in Chrome | in WebKit |
|---|---|---|
| a link in the text | the first control of the new page | the same |
| the list at the foot of the book | the list at the foot again. In a frame, the Tab after it leaves the book | the first control of the new page |

Miadi Companion 1.2.0 puts the focus on the name of the new page (jgwill/miadi-orchestration-kit#410). The other formats were not measured again.

Orca 43 was then listened to by its log, in Chromium and Firefox. When a page turns in Miadi Companion, the `aria-live` region of Chapbook has the whole page read, and in Chromium its parts come in disorder, links before text. This is so with and without the focus on the new page, and the text is not said twice.

## What stays open

- Safari, a real phone, a screen reader used by a person, captions. Firefox, apart from what Orca said in it.
- A sound of a format, played and measured. A book that follows music by bars.
- The years of care a runtime of our own would take.
- The rights of fonts, sounds and films inside a book that is sold.

## What this packet is not

- Not a decision. P1 to P6 are proposals.
- Not a specification of a second format. Film Beside is a trial, kept outside this repository.
- Not legal advice.
