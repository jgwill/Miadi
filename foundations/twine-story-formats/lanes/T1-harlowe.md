# T1. Harlowe

Lane question: what does Harlowe give a book that goes with a film, and what may be done with its code? Source codes are those of [`../source-ledger.yaml`](../source-ledger.yaml). Read on 2026-12-29.

## What it is

Harlowe is the format Twine proposes first. Its manual says it is designed for authors with "no familiarity with HTML, Javascript or CSS" [h-manual]. A passage is prose with macros in parentheses, such as `(set: $x to 1)`, and hooks in square brackets.

| | |
|---|---|
| version in use | 3.3.9. Twine 2.12.0 and 2.12.1 both carry it. The last tag in its repository is v3.3.8, of 2023-11-29 |
| next version | 4.0.0, marked unstable, last changed on 2025-05-27 [h-repo] |
| licence | **zlib** |
| size | the published test book is 472 kB |

## Findings

**H1. The licence is zlib, not GPL.** The `LICENSE` file is the zlib text on the default branch, on the 3.x branch and at the tags v3.3.8 and v1.2.4. `package.json` says `Zlib` in the same four places, and so do the three Harlowe files Twine carries [h-licence]. An earlier study of ours said GPL-3.0. Its source was a mirror of version 1.1.0 whose `package.json` says "GPL v3", beside a `LICENSE` that is already the zlib text [h-mirror].

**H2. It has no command for sound or film.** The word "audio" is absent from the 3.3.8 manual. The change list of 4.0 adds `(image:)` and `(pic:)`, and names no macro for sound or film [h-manual] [h-changes]. A film is written in plain HTML in the passage, and it plays (measures).

**H3. Two kinds of saving.** The state is kept in the browser's session storage by itself since 3.0.0 [h-changes]. A macro, `(save-game:)`, keeps it for longer when the author asks. Measured: a reload stays on the page, and a new tab starts the book again.

**H4. Its links work by keyboard and do not say they are links.** A link is `<tw-link tabindex="0">`. It is reached with Tab and followed with Enter. It has no `role`, so Chrome's accessibility tree holds no link of that name. WCAG 4.1.2 asks that the role can be read by software [wcag]. The page region also has no `aria-live`.

**H5. It is closed to extension from outside.** "No Harlowe internal methods and modules are currently accessible inside scripts" [h-manual]. An author can write macros in Harlowe's own language and read variables from a script. A house format on Harlowe would have to change its source, which zlib allows when the change is marked.

**H6. It needs text evaluated as code.** Under a page policy without `unsafe-eval`, nothing is drawn (measures).

## Cautions

- 4.0 changes the language. A book written for 3.3.9 is not promised to work there.
- Harlowe reads `$word`, `_word` and `(word: …)` in ordinary prose as code. A generator has to escape them.

## For our books (ours)

Harlowe stays a good place for a person to write and play a story in Twine. It is not a base for a format of ours, because of H5 and H6. The licence is no longer a reason.
