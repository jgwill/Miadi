# T5. The contract of a format, and a format of ours

Lane question: what is a story format, what does it take to have one, and what does ours do that the four do not? Read and measured on 2026-12-29.

## The contract

A format is one JavaScript file that calls `window.storyFormat({…})`. Only `version` and `source` are required. `source` is a whole HTML page with two places to fill, `{{STORY_NAME}}` and `{{STORY_DATA}}` [spec-formats]. Publishing is that replacement and nothing more, which the exploration of this packet does in twenty lines. The story keeps the name and version of its format in `<tw-storydata>` [spec-html].

A person adds a format to Twine by its address, once. The specification also allows a `file://` address in most desktop versions [spec-formats]. Twine itself is not changed.

## Findings

**O1. A format of ours exists, and its engine is Chapbook, unchanged.** Miadi Companion 1.1.3 adds commands of ours, the way a book opens its film, and our look [k-spec]. It is about 310 lines of ours beside the 7,300 of Chapbook's runtime. Its build refuses to run if the engine's bytes change. The skill `miadi-film-companion` of jgwill/miadi-orchestration-kit teaches an agent to write a book with it.

**O2. It is the only one of the six files measured that works in a locked frame.** With `sandbox="allow-scripts"` and no `unsafe-eval`, it opens and turns its pages. SugarCube, Harlowe and both Snowman draw no page there. Chapbook draws its first page and covers it with an error (measures). Two choices explain it: its commands take their argument in their name, so nothing is evaluated, and it turns saving off when storage is refused [k-grammar].

**O3. In the four formats, turning the page removes the film.** The film is part of the passage. When the passage is replaced the element leaves the page and stops (measures). Miadi Companion avoids the question: it opens the film in another tab, and the page stays.

**O4. A film can stay while the pages turn.** A second exploration, Film Beside 0.1.0, puts the film next to the pages and not in them. It is made on the same engine, unchanged, with 75 lines of script. Seen in Chrome: the film goes on while the page turns, a scene played from its button stops at its end, a film at rest waits at the scene of the page, and when the film reaches another page's scene the book offers that page and does not turn it. It works in the locked frame too. It is a trial and not a second house format.

**O5. After a page turns, the focus falls back to the top of the document.** This is so in Harlowe, SugarCube, Chapbook, Snowman 2.1.4 and Miadi Companion (measures). In Film Beside the focus goes to the new page. The first text of this finding went further than its measure and said that a reader on a keyboard starts again from the first control each time. See the correction of 2026-12-29 in the [README](../README.md).

**O6. A published book does not always carry the notice of its engine.** The files published with Chapbook 2.3.1, Harlowe 3.3.9 and Snowman 2.1.4 name neither their author nor their licence. SugarCube's carries its licence, and so does Miadi Companion's for Chapbook. MIT asks that the notice be "included in all copies or substantial portions of the Software" [c-licence], and BSD asks it of binary copies [s-licence]. zlib asks it of source copies only [h-licence].

**O7. Twine 2.12.1 closes a security fault.** Before it, "a maliciously-crafted story could run commands locally in App Twine" [t-notes]. A host that opens stories from others needs 2.12.1 or later.

## What keeping a runtime costs

| | lines we would keep | what comes with it |
|---|---|---|
| an extension of Chapbook, as today | about 310 | each new Chapbook is tried on our books. 27 commits reached its repository in 2026 |
| a fork of Chapbook | about 7,600 | every fix of Chapbook is ours to bring over |
| an engine of our own | about 2,900 for the size of Snowman 3.0.0, and more for the reading, the place kept and the access | everything |

The counts are of source files without tests. The years of care are an estimate nobody has made.
