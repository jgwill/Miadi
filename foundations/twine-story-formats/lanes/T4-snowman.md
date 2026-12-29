# T4. Snowman

Lane question: what does Snowman give a book that goes with a film, and who is it for? Read on 2026-12-29.

## What it is

The smallest runtime, for people "who already know JavaScript and CSS" [n-readme]. It has no macros. A passage is Markdown with JavaScript between `<%` and `%>`.

| | |
|---|---|
| released | 2.1.5, 2026-08-25 [n-releases]. Five versions of the 2.1 line came out between 2025-11 and 2026-08 |
| carried by Twine | 2.1.1 in Twine 2.12.0. The repository of 2.12.1 holds 2.1.4, and its release notes say 2.1.3 [t-notes] |
| in preparation | 3.0.0 on the main branch, with no tag on this date |
| licence | MIT |
| size | the published test book is 173 kB with 2.1.4, and 653 kB with the 3.0.0 file of the main branch |

## Findings

**N1. It has no command for sound or film.** None was found in its source. Both are written in HTML.

**N2. Saving arrives with 3.0.0.** The files of 2.1.1 and 2.1.4 never name the browser's storage. 3.0.0 adds `createSave` and `restoreSave`, which the author calls [n-storage]. Measured in both: a reload opens the first page.

**N3. In 3.0.0, a link cannot be reached by keyboard.** 2.1.4 writes `<a href="javascript:void(0)">`, which Tab reaches. 3.0.0 writes `<tw-link role="link">` without `tabindex` [n-links]. In 25 presses of Tab the link is never reached, and the mouse works. WCAG 2.1.1 asks that everything works by keyboard [wcag]. The version is not released, so this can still change.

**N4. Templates are code.** Under a policy without `unsafe-eval`, 2.1.4 shows the error in place of the page and 3.0.0 draws nothing (measures).

## Cautions

- The two lines differ in their dependencies and their links. A claim about "Snowman" needs its version.
- An earlier study of ours dated 2.1.3 from 2024 and called the format quiet. It was released on 2026-07-11, and the work is active.

## For our books (ours)

Snowman is the place to study a small runtime, about 2,900 lines in 3.0.0. A book on it would have us write the reading, the place kept and the access ourselves, which Chapbook gives.
