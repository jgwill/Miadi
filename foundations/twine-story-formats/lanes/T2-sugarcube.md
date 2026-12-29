# T2. SugarCube

Lane question: what does SugarCube give a book that goes with a film, and at what cost? Read on 2026-12-29.

## What it is

The largest of the four. Macros are written `<<set $x to 1>>`, with a menu bar, saves, settings and a documented JavaScript interface.

| | |
|---|---|
| version in use | 2.37.3, released 2025-01-28 [s-releases]. The development branch says 2.38.0-alpha.10, last changed 2025-12-18 |
| licence | BSD, two clauses [s-licence] |
| size | about 27,700 lines of source. The published test book is 611 kB |

## Findings

**S1. It has the fullest sound of the four.** An audio system with tracks, groups and playlists, and several files per track so the browser picks one it can play [s-audio]. Its own page lists the limits: no true gapless change between tracks, no volume control on a phone, and playback that the reader has to start. The state of a track is not saved.

**S2. It has a place for film, and it is not meant for a film.** A passage tagged `Twine.video` can hold a film as Base64 text, and `Twine.vtt` can hold its captions. The guide says to make no more than a few in Twine and "definitely do not use large sources" [s-media]. A film beside the book is written in plain HTML, and it plays (measures).

**S3. It keeps the reader's place for the session.** The state goes to session storage at each page. Automatic saves are off unless the author sets `Config.saves.maxAutoSaves`, whose default is 0 [s-saves]. Measured: a reload stays on the page, and a new tab starts again.

**S4. It does not start without browser storage.** In a frame with `sandbox="allow-scripts"`, the page stays empty and the console says "All usable storage APIs are missing" (measures). It also evaluates text as code [s-eval].

**S5. Its links are named and reached by keyboard**, with `role="link"` and `tabindex="0"`, and the page region is `aria-live="polite"` (measures).

## Cautions

- `<audio>` that starts by itself on the first page is refused by browsers. The author needs a first page the reader touches.
- No release was published in 2026.

## For our books (ours)

SugarCube fits a book where sound is played, mixed and arranged, or where the reader keeps several saves. For a film that already carries its own sound, S1 answers a question the book does not ask, and S4 closes the frame in which a companion is shown.
