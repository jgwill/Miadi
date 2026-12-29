# Synthesis

Six lanes, and one book measured in six files. Codes such as H1 or O3 point to a finding in a lane.

## The four, and ours

Measured in Chrome 159 on 2026-12-29 unless a lane is named. Data in [`measures.json`](./measures.json).

| | Harlowe 3.3.9 | SugarCube 2.37.3 | Chapbook 2.3.1 | Snowman 2.1.4 | Miadi Companion 1.1.3 |
|---|---|---|---|---|---|
| for whom | a writer without code | an author of games | an author of books | a developer | an author of a film's book |
| licence | zlib | BSD, two clauses | MIT | MIT | MIT, with Chapbook's notice |
| engine's notice in the published book | no | yes | no | no | yes |
| the same seven pages, published | 472 kB | 611 kB | 148 kB | 173 kB | 194 kB, with the pages of its starter |
| sound of its own | none | the fullest | ambient and effects, with words | none | Chapbook's |
| film of its own | none | small ones inside the story | YouTube | none | a button that opens the film at the scene |
| a film in plain HTML | plays, stops at the scene's end | the same | the same | the same | not written that way |
| the film when the page turns | removed | removed | removed | removed | in its own tab |
| place kept after a reload | yes | yes | yes | no | yes |
| place kept in a new tab | no | no | yes | no | yes |
| links by keyboard | yes | yes | yes | yes | yes |
| links named as links | **no** | yes | yes | yes | yes |
| focus after a page turns | lost | lost | lost | lost | lost |
| in a sandboxed frame | works | empty page | covered by an error | works | works |
| in a locked frame, without `eval` | empty page | empty page | covered by an error | error in place of the page | **works** |

Snowman 3.0.0 is not released. On its main branch a link cannot be reached by keyboard (N3).

## Findings

**F1. The four are made for different people, and none for a film.** Each can hold a film as plain HTML, and none knows its scenes (H2, S2, C2, N1).

**F2. Chapbook remains the right base for ours.** It is the smallest, it keeps the reader's place, it states access as its first goal, and it can be extended without being changed (C1, C4, C5). What it lacks for a film has been added twice from outside (O1, O4).

**F3. The locked frame is where ours differs most.** A page that shows a book safely gives it no storage and no `eval`. Of the six files, only ours works there (O2).

**F4. The film leaves with the page, unless it is placed beside it.** This holds in all four. Film Beside shows that a small script changes it (O3, O4). Research on words and pictures gives a reason to try it with readers (R3), and no proof for books.

**F5. Nobody knows how a companion is read.** The one trial found with blind readers had no film (R6), a survey of 400 papers found few usability studies (R2), and ours was not tried by a person on a phone or with a screen reader.

## Proposals

Each has its data, the reason it follows, how sure it is, and what would overturn it.

| | proposal | data | reason | how sure | overturned by |
|---|---|---|---|---|---|
| **P1** | keep Miadi Companion on Chapbook, unchanged inside | F2, F3 | the least to maintain, and the only one that works in the frame | strong for Chrome | a Chapbook 3 that closes `engine.extend`, or a reader who needs what Chapbook refuses |
| **P2** | drop the licence as a reason against Harlowe. H5 and H6 are the reasons | H1 | the LICENSE file is zlib in four places | certain | nothing foreseen |
| **P3** | try the film beside the page with three readers, against the film in another tab | F4, R3 | the behaviour is built and measured, and its effect is not known | a trial, not a change | readers who lose their page, or a phone too small for both |
| **P4** | move the focus to the new page when a link is followed | O5 | WCAG 2.4.3 asks for an order that keeps the meaning | medium. Narrower than first written, and made in Miadi Companion 1.2.0: see the correction in the [README](./README.md) | a screen reader that says the page twice |
| **P5** | give Harlowe links a role in any Harlowe book we publish | H4 | one line of script | medium, not tried | a Harlowe release that does it |
| **P6** | put the engine's notice in each book that is given or sold | O6 | MIT asks it of all copies | strong as a reading of the text. It is not legal advice | a lawyer's reading |

## The questions, answered

- **Q1, runtime.** Answered in T1 to T4.
- **Q2, sound.** SugarCube for a book built on sound, Chapbook for a sound under the reading. Read in the guides, and no sound of a format was measured. A book that follows a piece of music by bars is not covered.
- **Q3, access.** Names, keyboard, focus and size were measured. What a person hears was not. It stays open.
- **Q4, the cost of a runtime of ours.** In lines, T5. In years, open.
- **Q5, a sold book.** The four licences allow it, and P6 is the condition to keep. The fonts, sounds and film inside a book have rights of their own, not studied here.
- **Q6, film.** Answered for Chrome. Safari, Firefox and a phone are open.

## Must not be claimed

- That a companion helps people understand a film. Nothing here shows it.
- That a format is accessible. Some conditions were measured, and no person tried them.
- That a result in Chrome holds in Safari. The end of a scene and the sandboxed frame are the two to check first.
- That Miadi Companion is a standard (R1).

## Back to the opening statement

The request asked for the four formats, so that a story HTML of our own could be explored. Two explorations came out: the same book in six files, and a format where the film stays while the pages turn. The question that moved is the base. It was "which of the four", and it is now "where does the film live, in the page, beside it or in another tab".
