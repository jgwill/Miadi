# Critic pass 2 (miadi-ui-critic, narrow re-check on sonnet), 2026-11-24

Scope: only the eleven findings of pass 1 (`critic-1.md`), on the shots retaken after they were worked on. Its answer, as returned:

- `U1` **status**: resolved | **where**: `1-signed-out-door-hover-1280.png` and `-400.png`, the gold "Sign in" door; `components/tide/pane-inspector.tsx` (`tide-signin__door`) | **severity**: none | The door keeps its gold fill in both shots (`#151515` on `#d4a843` is 8.2:1), and the fill is inline, which beats the `.miadi-press:hover` wash.
- `U2` **status**: resolved | **where**: `1-signed-out-pane-1280.png` and `-400.png`, below the notice; `pane-inspector.tsx` (`hidden={signedOut}`, `.tide-composer[hidden]`) | **severity**: none | Nothing sits under the notice at either width. The 401 paths for send and keys, and the 403 server sentence, are present in the source. The send-401 path is not in any shot.
- `U3` **status**: resolved | **where**: `2-me-next-page-1280.png` and `-400.png`; `app/me/page.tsx` | **severity**: none | `CircleCheck` now leads the strip at both widths, in the muted token.
- `U4` **status**: resolved | **where**: `1-signed-out-pane-1280.png`, the notice's left glyph and the door | **severity**: none | The state is a ring and `LogIn` is on the door only.
- `U5` **status**: resolved | **where**: `2-me-next-page-1280.png` and `-400.png`, "Go back there" | **severity**: none | At 1280 the sentence takes the room and the button sits at the right edge. At 400 it wraps to its own row.
- `U6` **status**: resolved | **where**: `3-card-became-400.png` (chip), `3-pane-became-row-400.png` (row) | **severity**: none | Both are cut at the start, so the 10-digit stamp shows.
- `U7` **status**: resolved | **where**: `3-card-became-1280.png` and `-400.png`, the `became` chip; `components/tide/pane-card.tsx` | **severity**: none | `CircleCheck` leads on the left and a gold `SquareTerminal` closes on the right, the same order as the row in the pane.
- `U8` **status**: resolved | **where**: `3-pane-became-row-1280.png` and `-400.png`, the row's action icon | **severity**: none | At 1280 the icon sits in the Send button's column. At 400 it is within 2 px of the "⋯" icon.
- `U9` **status**: stands | **where**: shot set; `BecameRow` and the `.map` of sent drafts in `pane-inspector.tsx` | **severity**: `polish` | The four named shots now exist. Two paths are still unwalked: several sent drafts stack uncapped 40 px rows above the composer, and the "not in the pane list" alert stays until the row is pressed again.
- `U10` **status**: resolved | **where**: `1-signed-out-pane-400.png`, the notice | **severity**: none | The glyph, the words and the door hold one row with about 40 px to spare.
- `U11` **status**: resolved | **where**: `app/me/page.tsx`, the "Go back there" link | **severity**: none | The link is `href={mountedPath(next)}`.
- `U12` **status**: stands (new) | **where**: the "Sign in" door under the pointer | **severity**: `polish` | The inline fill that fixed U1 also removed every hover cue.
- `U13` **status**: stands (new) | **where**: the notice's dashed ring beside the "Drafts" tab's dashed ring | **severity**: `polish` | One glyph carried "a draft" in the tab bar and "nobody is signed in" in the notice.
- `U14` **status**: stands (new) | **where**: `pane-inspector.tsx`, the send 401 branch and `.tide-composer hidden` | **severity**: `polish` | A send that gets 401 hid the composer with the typed message still in it, and signing in leaves the page.

## After the re-check

Measured in the walk that took the shots now in `shots/` (51 checks pass at 1280 and 400):

- U12: the door has a hover rule of its own, `#e8c471`. Under the pointer its computed background is `rgb(232, 196, 113)`.
- U13: the notice's state glyph is `CircleSlash`, the refusal's. The walk finds `svg.lucide-circle-slash` in the notice.
- U14: the composer is hidden only when the message box is empty, so words already typed stay in reach. Read from source, not walked.
- U9 is left as rated: the two paths are not walked.
