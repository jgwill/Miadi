# The critic's narrow re-check, as returned

`miadi-ui-critic` on the sonnet class, 2026-11-15 at about 02:57 EST, on commit 09310b40 and the 35 shots taken after the first pass's fixes. Kept as it answered. 158,982 tokens, 54 tool uses.

🧠: U1 and U2, the two `breaks`, are resolved. Of the other 15, 12 are resolved, 3 are partly resolved, and none stands. I found one new `cheap` and three new `polish`. No new `breaks`.

Shots are in `/a/src/Miadi-18/.mia/draft-readers-1023/shots/`. Source is `/a/src/Miadi-18/app/drafts/[id]/page.tsx` (below `page.tsx`) and `/a/src/Miadi-18/components/tide/drafts-card.tsx` (below `drafts-card.tsx`).

## Status of U1 to U17

- `U1` **resolved**: `author-wide-5-decide.png` now says "a session is prepared … You start it yourself". `author-wide-6-approved.png` shows an "its agent" row with a next step, and `author-wide-6b-prepared.png` lands on a filled form with Start. `reader-phone-3b-approved.png` says "Its answer is not written yet". The three texts now agree. See N1 for what the row says after Start.

- `U2` **resolved**: `author-wide-3-show-plan.png` says "at most 6 of the chips above: every one except its paths, its repositories and its issues". `reader-wide-1-view.png` shows 6 chips (the episode and 5 packages), and the sentence maps onto what is on screen.

- `U3` **resolved**: `author-wide-1-row.png` and `author-phone-1-row.png` show a gold `MessageCircleQuestion` 15 px with the count, next to the state glyph. It sits 567 px from "judged" at 1280 and 131 px at 400.

- `U4` **resolved**: `reader-wide-2-ask-plan.png` and `reader-wide-5-answered.png` show the whole row as one press target, with a gold glyph and chevron. Only one icon is drawn in the row, and the plan opens in a gold border.

- `U5` **resolved**: `reader-phone-6-stale.png` shows `RefreshCw` with "The draft changed since this answer: it is at v5 now", and the button reads "Ask again, about the draft as it is now". `reader-wide-5-answered.png` offers a plain "Ask again" when the version is the same.

- `U6` **resolved**: `reader-wide-1-view.png` and `reader-phone-1-view.png` show all six chips in `#d4a843`. The cockpit's own chips above the author's block are unchanged: teal, yellow and gold in `author-wide-3-show-plan.png`. Those are not part of this change.

- `U7` **resolved**: `author-wide-3-show-plan.png`, `author-wide-4b-stop-plan.png`, `author-wide-5-decide.png` and `reader-wide-2-ask-plan.png` show one bordered group. The border turns gold, the plan has its own ground and a top edge, and there is one X. The row's own icon stays.

- `U8` **resolved**: `author-wide-2-readers.png` and `author-phone-2-readers.png` show the row with a link icon, "its page" and the gold path. Copy and `ArrowUpRight` sit in the action column. "Show it to a person" is its own row.

- `U9` **resolved**: in `drafts-card.tsx`, `Scale` is used once (line 434). Deciding uses `Gavel` (841), and wording about the draft uses `MessageSquareText` (868, 893). `EyeOff` means only "stop showing" (699, 720), `CircleSlash` means declined (561), and `Ban` means withdrawn (157). In `page.tsx`, reload is `RotateCw` (226) and `RefreshCw` appears once, for "changed since" (342).

- `U10` **resolved**: `author-wide-4b-stop-plan.png` and `author-phone-4b-stop-plan.png` show two facts, then Stop (icon and verb) and one X.

- `U11` **resolved**: `reader-phone-1-view.png` shows radius 12 and 5×12 padding. The three two-line chips hold their text with room, and `walk-reader.log` reports no sideways scroll.

- `U12` **resolved**: `reader-phone-0-signed-out.png` shows one line at 42 px. `walk-reader.log:4-5` shows the link keeps `?next=%2Fdrafts%2F67b359483b7d` and returns the reader to the draft. `reader-phone-0b-sign-in.png` is the landing screen. It does not show the URL, so the log carries that proof.

- `U13` **partly**:
  - Now walked: the first screen before any question (`reader-wide-1-view.png` against `reader-wide-5-answered.png`), the ask plan at 400, the gold waiting mark at 400, a declined question, an approved one, and "Nobody" for a draft shown to nobody.
  - Still unwalked: the reader's page for a withdrawn draft (`page.tsx:225, 316-321`), the error alerts (`page.tsx:262-267, 396-401` and `drafts-card.tsx:935-940`), the author's declined row, and the state after the author starts the prepared session.
  - The same-person limit is recorded and not counted.

- `U14` **resolved**: `author-phone-5-decide.png` shows "1m ago". `author-phone-7-answered.png` shows "4m ago" and "about v5 · answered just now". `walk-author.log` counts the ages.

- `U15` **resolved**: `drafts-card.tsx:142` now draws a 2 px gold `:focus-visible` outline on the select. 16 px at 400 is deliberate (the comment at line 144 says why).

- `U16` **partly**: `author-wide-4-shown.png` now says where the control is ('under "Shown to"'). The notice still sits at the top of the page and the copy control is about ten rows below, inside the open draft.

- `U17` **resolved**:
  - `author-wide-2-readers.png` reads "3m ago", not "since 9m ago".
  - The delivery line in `author-wide-3-show-plan.png` is dim.
  - `reader-wide-4-not-shown.png` is titled "A draft".
  - `author-wide-8-preview.png` has the preview as its own row with a glyph, first.
  - The post-approve fact in `author-wide-6-approved.png` starts at the same edge as the plan facts.

## New findings

### N1 · cheap · The approved row states "Not started" without reading it
- **where**: `author-wide-6-approved.png`, row "its agent t8-draft-implication-67b35948" and the line "Not started. Open it and press Start". `drafts-card.tsx:857-871`, `/a/src/Miadi-18/lib/tide-draft-readers.ts:242`.
- **what the signature says**: a state is read at a glance, and a row's state is not asserted by fixed text.
- **what the shot shows**: the line is fixed text, and the session name is computed from the draft id, not read from the prepared record. That record has `waiting`, `started` and `withdrawn` (`/a/src/Miadi-18/lib/tide-prepared.ts:15`), and the New session tab already says "was started as" (`/a/src/Miadi-18/components/tide/team-start.tsx:343, 402`). After Start, the row still says "Not started" and leads to a screen that says it was started. If the author renames the session in the form, the row names one that does not exist. No shot walks this state.
- **severity**: `cheap`. Only the person who just pressed Start sees the contradiction, and the link corrects it.

### N2 · polish · Facts break inside a fact at 400 px
- **where**: `reader-phone-1-view.png` ("the / factory chooses the moment"), `reader-phone-5-answered.png` and `reader-phone-6-stale.png` ("about / v5", "about / v4"), `author-phone-7-answered.png` ("about / v5 · answered just now").
- **what the signature says**: facts are a line of single facts separated by a middle dot, with nothing cramped or ragged at 400 px.
- **what the shot shows**: the wrap falls between the words of one fact, leaving "the", "about" or the version number alone at a line end.
- **severity**: `polish`

### N3 · polish · The age column moves between request rows
- **where**: `author-wide-5-decide.png` and `author-phone-5-decide.png` against `author-wide-7-answered.png` and `author-phone-7-answered.png`. `drafts-card.tsx:827-843`.
- **what the signature says**: the action column lines up at the right edge (U19).
- **what the shot shows**: a waiting row puts its age at x≈989, left of the Gavel button. Approved and answered rows have no action, so the age sits at x≈1031. A list holding both kinds (an earlier answer and a new question) will have a ragged right edge.
- **severity**: `polish`

### N4 · polish · The two toggle labels do not carry the words on screen
- **where**: `page.tsx:358-365` and `drafts-card.tsx:758-762`.
- **what the signature says**: the label says what the control does in each state.
- **what the shot shows**: the reader's toggle reads "Ask again" or "Ask again, about the draft as it is now", but its accessible name is always "Ask what this draft implies: read what happens first". The author's toggle reads "Show it to a person", but its name is "Show this draft to a person: read what they will see first". The visible words are not in either name, so voice control by the visible words will not find them, and a screen reader never hears that the answer is old.
- **severity**: `polish`

## Kept

The reader's page carries none of the draft's words, and `walk-reader.log` asserts no "/a/src/", "/workspace/" or ids on it. The shared border with one close is the shape to keep for any further plan. Close pairs measured:

- `#d4a843` on `#242424` is 7.0:1.
- `#151515` on the gold fill is 8.2:1.
- `#959595` on `#242424` is 5.2:1.
- `#ff7b72` on `#151515` is 7.2:1.

Remaining `breaks`: 0 (old 0, new 0).

🌸: A reader now sees only what is true of their question, and an author sees what approving does before pressing it.
