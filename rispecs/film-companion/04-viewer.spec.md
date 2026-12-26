# 04 The viewer

> Part of [`SPEC.md`](./SPEC.md). Shown in [`09-film-companion-mockup.html`](./09-film-companion-mockup.html). Drawn in [`a-newcomer-opens-a-concept.sqdf.json`](./a-newcomer-opens-a-concept.sqdf.json) and [`flag-lifecycle.smdf.json`](./flag-lifecycle.smdf.json).

## Creative intent

A reader stays with the film and has, within reach, what they need to understand it. They decide when to look and when to come back.

## Screens

### Film and companion

The film with the companion beside it.

- **Behavior**
  - Opens on the first window with the film paused at 0, or at the position the reader left on this device.
  - The film plays, pauses and moves only by the reader's action on it, or by "Return to m:ss" and "Play from here", which name their target before they act.
  - Opening a concept holds the current film position and shows the passage. The film continues if it was playing.
  - "Pause when I open something" is a switch, off at first, kept on the device.
- **Styling** Miadi's signature (`skills/miadi-ui-signature/SKILL.md`): dark ground, one gold accent for what can be opened, the light theme from the page's tokens.
- **Layout** At 900 px and wider: film on the left, two thirds, with the windows under it. Companion on the right, one third. Under 900 px: film on top and kept in view, then the companion. Nothing scrolls sideways at 400 px.

### The film as text

The same companion with no player.

- **Behavior** Each window is a second-level heading with its time. Under it: its phrases, then its concepts, each with its passage, its readings and its sources. "Play from here" returns to the first screen at that phrase.
- **Styling** One column, 70 characters at most.
- **Layout** A list of windows at the top links to each heading.

### Another version

What a reader sees when the film they opened is not the film of the companion.

- **Behavior** Says which version the companion belongs to and which one was given, with the first 12 characters of both digests. Each opens to its 64. Offers the version the companion names, and the text reading. Never lines up the old times on the new film.

## Components

### Player

- **Behavior** The browser's own video element with its controls, and the captions as a track made in the page from the manifest's phrases. No caption file is fetched: the file door refuses a `.vtt` [OB29]. The film is loaded from `media_ref` under the reader's own session.
- **Layout** Keeps the film's proportions. A line under it marks the windows and the held position.

### Map

- **Behavior** Shows the concepts named so far, the links between them, and marks the current ones. "Whole map" adds those the film has not reached, each with the time it comes. "Read first" and "part of" are drawn as arrows, because each has a direction. Choosing a concept opens its passage. Changes to the map are not announced to a screen reader while the film plays.
- **Styling** A current concept is filled and carries the word "current". The word "now" is kept for the second reading of a claim. Colour is never the only sign.
- **Layout** Under 600 px, and for whoever chooses it, the map is a list with the same content: the concept, what it needs first, what it relates to.

### Passage

- **Behavior** Shows the label, the text, the readings of its claim, its sources, and the question left open when there is one. Five actions:

| action | what it does |
|---|---|
| **Explain** | opens the passage a concept needs first. A trail shows the way back |
| **Source** | shows the address, the place in it and when it was read |
| **Related** | lists the concepts one link away |
| **Keep for later** | makes a flag at the held position |
| **Open in another tab** | opens the source or the passage's own address in a new tab. The film and the held position stay as they are |

- **Styling** The two readings are two lines, "In the film" and "Now", each with its mark, its word and its date.

### Return control

- **Behavior** Reads "Return to 2:03". It seeks to the held position, restores playing or paused as it was, closes the passage and gives the focus back to what opened it. "Close" closes the passage and leaves the film where it is. Escape does what "Close" does. On a phone the control stays in view at the foot of the passage.

The position is kept as a decimal number of seconds. A returned position is exact when the player's reported time is within 0.05 s of it before playback resumes.

### Kept list

- **Behavior** Each flag shows its concept, its time, and whether a question waits on it. A flag plays from its time, opens its passage, or is removed, and a removed one can be put back until the list is closed. Opening a flag does not move the film. "Export" writes a file on the device. A line at the top says: "Only on this device. Nobody has been told."

### Question

- **Behavior** Says first who would read it, or "Not known here" when the page cannot ask, then the moment, the passage and the sources, and unfolds the whole packet of [`07`](./07-agent-and-connector.spec.md) word for word. Nothing leaves that is not in it. When the film leaves a question open, the field starts with it and says so. The person edits the question. Writing one keeps the passage as a flag, if it was not. When they go back, their words stay on the device with that flag, and the list says a question is waiting. "Send" is available when the person is signed in and may contribute. Without that, "Export" is.

## Data

### What the device keeps

- **Behavior** One record per companion and film digest, key `miadi.film-companion/<companion_id>/<film sha256>`: the position, the switch, the flags, and the questions not sent. The position kept is the held one while a passage is open. Written when it changes. It survives a seek, a reload and a closed tab.
- A flag made on one film version is not moved to another. The list says "kept on v3" and opens it there.
- When the device refuses storage, the viewer says so once and offers the export. It does not promise to remember.

### What crosses between the page and the passages

`companion.html` is always the whole page: the player, the map, the return control, the flags, the question and the reader's form. The film and the record above belong to it. When a story format drew the passages, its compiled story is inside that same file, as the `srcdoc` of a frame that can reach neither. So no second file is fetched, from a folder or from a site.

| rule | why |
|---|---|
| **I1** The film plays in the page, never in the frame | the frame has no session with which to fetch an audience-limited film |
| **I2** The frame has `sandbox="allow-scripts"` and nothing more | its document then has an opaque origin, and cannot read the page, its cookies or its token |
| **I3** The page keeps the flags, not the frame | web storage throws a `SecurityError` in a document with an opaque origin [S20] [OB16]. Chapbook saves there by default [S22] |
| **I4** The frame's document forbids every network request by policy: `default-src 'none'`, with inline style and script allowed for that document alone, and never the evaluation of text as code [OB35]. A `srcdoc` document also inherits the page's own policy [S32] [OB32], so the page's allows inline style and script and adds only the film | a passage has nothing to fetch |
| **I5** The frame sends ids, never addresses | the page looks the id up in the manifest and opens only a source listed there |
| **I6** The page accepts a message only when its source is that frame's window | the origin of an opaque document is the string `null` and proves nothing |

Messages, version 1:

| from | message | carries |
|---|---|---|
| page | `companion.state` | companion version, open passage, ids of kept passages |
| page | `companion.time` | film time, window id, current concept ids. At most four times a second |
| frame | `passage.opened` | passage id |
| frame | `flag.asked` | passage id |
| frame | `source.asked` | source id |
| frame | `return.asked` | nothing |

An unknown message, or an id the manifest does not hold, is ignored and counted.

A page that draws the passages itself from the reader's form needs no frame, and I1 to I6 and T6 do not apply to it. The frame is for HTML that a story format produced.

### Offline

- **Behavior** One folder, `reader/` of [`10`](./10-two-copies-and-acceptance.spec.md): the page, the reader's form, the track, and the film when it was asked for. The authors' manifest and the receipt are not in it. Opened from disk with no network, it does all of the above except sending.
- The page asks the reader for the film file when the browser will not load it by its relative path, and compares its digest and its length before it plays.
- HYPOTHESIS: a page opened from disk can compute SHA-256 and keep its record in each of the three browser engines. The record of the trial in [`STATUS.md`](./STATUS.md) says which were tried. Where SHA-256 cannot be computed, the film does not play beside the companion: a render of the same length would pass a check of duration. The page says so and opens the text reading (K1). Where storage is missing, it offers the export.

## Accessibility

| | requirement |
|---|---|
| **A1** | Everything is done by keyboard, in reading order, with a visible focus |
| **A2** | No shortcut is a single letter. Escape closes what is open |
| **A3** | The focus moves only when the reader opens or closes something |
| **A4** | Text and marks reach 4.5:1 and 3:1 in both themes, and the page stays usable in the system's high-contrast mode |
| **A5** | With reduced motion asked, nothing moves but the film |
| **A6** | Every control is at least 34 px, 44 px on a touch screen |
| **A7** | Captions are offered wherever the companion has them. When it has none, the page says so |

## Hosting

Two things are hosted, and they are not the same. **The hosted book** is built. The viewer above, with its player beside the passages, is not.

### The hosted book

A book is a companion that a story format drew as one HTML file. It has no player: its links open the film in a tab, at a moment. Decided on 2026-12-26 (H3).

- **Address** `/chronicle/film/<episode>/<film>/book`, under the film's own page, `/chronicle/film/<episode>/<film>`. The two words are those of the film's address at the media host.
- **Who opens it** Whoever may open the film. A visitor is asked to sign in, with the same page whatever the address names. For a person signed in, a film they may not open, one that does not exist and one with no book are the same "not found".
- **Where it is kept** Outside the episode, by the rule "Where the files wait" of [`03`](./03-manifest-and-graph.spec.md): `<MIADI_FILM_BOOKS_DIR>/<SHA-256 of the film>/book.html`, `/srv/miadi/factory/film-books` when nothing is said. When another version of the film comes in force, the book of the earlier one is not shown beside it.
- **How one is given** `node scripts/ops/film-book.mjs <book.html> <the film's address>`. It refuses a book that names another film than the version in force. No code changes and nothing is restarted. Taking the file away closes the page.
- **From one to the other** The film's card has "Read its book", on every page that shows the card. The book's page has "Watch the film". Each opens a tab, so the other keeps its place. The film's page at the media host has the link too, from the door's next release.
- **What holds the book apart** Its bytes answer at no address. The page puts them in the `srcdoc` of a frame, under I2 and I4, with one difference: the frame also has `allow-popups` and `allow-popups-to-escape-sandbox`, because a book opens its film in a tab, where the film needs the reader's sign-in. It never has `allow-same-origin`. The page sends `frame-src 'none'`, so the frame cannot be moved to another address. The page and the book exchange no message, so I5 and I6 have nothing to rule.
- **A fade that the browser drops** is not an error. A story format fades between pages, and a browser drops the fade when it is late or when the tab is behind another. The format would then cover the page with an error. The frame answers for a dropped fade, and every other error still reaches the book.
- **Not kept** The place in the book, after a reload: the frame has no storage (I3), and a book does not yet tell its page where the reader is.
- **Proof** T6, by `tests/film-book-frame.test.mjs` with a book written to do harm. Access, versions and the command by `tests/film-book.test.mjs`.

### The hosted viewer

- The address proposed is `/chronicle/film/<episode>/<film>/companion`, resolved from the episode's catalog. The caller names an episode and a film and never a path, as the book route does [S10].
- A reader the episode is hidden from receives the same "not found" as for a film that does not exist.
- The host page carries the media session, and gives the film only while the stored file has the digest the companion names ([`10`](./10-two-copies-and-acceptance.spec.md), Opening). The page's policy is sent as a header, and the frame's document, which is inside the page, inherits it and carries I4.
- The film sheet of an episode links to the companion when one is `Offered`.

## Proof

| | test |
|---|---|
| **T1** | Open three concepts while the film plays, return each time: the position reported equals the held one within 0.05 s, and playing or paused is as it was |
| **T2** | Keep two flags, seek, reload, close and reopen: both are there |
| **T3** | Give the viewer another render: it refuses and names both digests, whole |
| **T4** | Keep a flag on v3 and open v4: it is listed under v3 and not shown at a v4 time |
| **T5** | Walk T1 and T2 by keyboard alone, then with a screen reader |
| **T6** | From the frame, try to read storage, cookies, the parent document and the network: each attempt fails. `not_applicable` when the page has no frame |
| **T7** | Open the page at 400 px and at 1280 px: nothing scrolls sideways, and measured contrast meets A4 |
