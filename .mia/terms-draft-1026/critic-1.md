🧠: Critic pass on `/terms` (jgwill/Miadi#1026). Model class: Fable 5.2 (`claude-fable-5-2`). No finding is rated `breaks`. There are five `should fix` and four `note`.

I read every listed shot, plus `wide-en-4-cannot-be-taken-back.png` and `wide-not-named.png` from the same folder.

## Findings

### U1 — French facts lines wrap at 400 px with a leading separator dot
- **where**: French phone, the facts line under the excerpts of clauses 4.2, 4.6 (twice), 4.7 and 6.1, and the heads of passages P6, P8, P9. No shot shows it, because the French phone walk stops at section 3. File: `/a/src/Miadi-18/app/terms/page.tsx` lines 42 and 60.
- **what the signature says**: "A line of facts: under a title, facts in faint mono with the class `miadi-facts`, which puts a faint middle dot between them", and "Walk at 400 px every screen a person reaches".
- **what the shot shows**: In `phone-en-4-cannot-be-taken-back.png` the English P6 line is about 330 px wide in a 334 px column. The French `how` ("dicté, commentaire de 21 h 53 HNE") is 3 characters longer, about 351 px. Each fact is `inline-block`, so the third fact drops whole to a second line that begins with the dot. The P6, P8 and P9 heads break the same way, with the code alone on the first line.
- **severity**: `should fix`. This is derived from the shot's measurements and the CSS, not seen. English has 4 px to spare at 400, so it wraps at 390.

### U2 — "built" and "Open" are two faint circles of the same size
- **where**: `wide-en-4-cannot-be-taken-back.png`, clause 5.4 "Open" and clause 6.2 "Today, built". Also `phone-en-3-drafts-who-sees-them.png`, clause 4.1 "Today, not built". File: `page.tsx` lines 54, 122, 133.
- **what the signature says**: "completed | `CircleCheck` | dim", under "States: every one is a glyph".
- **what the shot shows**: `CircleCheck` is drawn faint (`#959595`), the same colour and size as `CircleHelp` for "Open". A settled state and an undecided one differ only by the mark inside a 16 px circle. "Not built" uses `Hammer`, which is outside the state set and reads as work under way.
- **severity**: `should fix`

### U3 — The same id repeated, and P1's row hides where it goes
- **where**: `wide-en-7-passage-source-row.png` and `phone-en-7-passage-source-row.png`, passages P1 to P4. Files: `page.tsx` lines 157–183, `/a/src/Miadi-18/app/terms/lib/terms.ts` line 92.
- **what the signature says**: "One row per thing. Never a chip line plus a second block repeating the same id", and for an outbound row "the identity in gold (it is the link)".
- **what the shot shows**: `jgwill/Miadi#962` appears five times in one wide viewport: in each "where" sentence, then again in the gold row beneath it. P1's row opens the exact comment and P2 to P4 open the issue top, yet all four rows and their `title` read the same. Clause 4.6 (source only, no shot) draws the identical P8 facts line twice.
- **severity**: `should fix`

### U4 — Paths drawn in sans beside addresses in mono
- **where**: `phone-en-7-passage-source-row.png` and `wide-en-7-passage-source-row.png`, the "where" sentence of P1. File: `lib/terms.ts` lines 98–106.
- **what the signature says**: "`FONT_MONO` … for ids, addresses, commands, paths and counts".
- **what the shot shows**: `jgwill/Miadi#962` is mono, and `_staging_for_new_episodes/…/AGENTS.md` in the same sentence is sans. Only issue references are marked as addresses. Passage codes in prose ("as P1") and the row's kind word "issue" are sans too, where the reference row is mono throughout.
- **severity**: `should fix`

### U5 — A passage code under an excerpt leads nowhere
- **where**: every excerpt's facts line, for example "P5 · 2026-11-14 · written, email of 10:27 EST" in `phone-en-1-top.png`. File: `page.tsx` lines 47, 59, 100, 146.
- **what the signature says**: the icon vocabulary gives "go to it on this page | `ArrowDownToLine`".
- **what the shot shows**: The full passage sits at the end of the page, after all seven sections. The source gives each clause and passage an `id` and a `scroll-margin-top`, and nothing on the page links to either. On a phone the reader scrolls the whole document to check one excerpt, then scrolls back.
- **severity**: `should fix`. The brief limits controls to the language switch and outbound rows, so this disputes that choice.

### U6 — The "not named" shots show an empty viewport
- **where**: `phone-not-named.png` and `wide-not-named.png`. File: `/a/src/Miadi-18/.mia/terms-draft-1026/walk.mjs` lines 156–160.
- **what the signature says**: "walk it in a real browser at 1280 and 400 wide and save the shots".
- **what the shot shows**: Both are blank white with no heading and no bar, while `/a/src/Miadi-18/app/not-found.tsx` draws "404 Page Not Found". The walk shoots at `domcontentloaded`, so the shot cannot tell a late paint from a blank page. The walk's 404 status and no-draft-text checks do pass.
- **severity**: `note`. This is about the evidence, not the page.

### U7 — No shot of the focused outbound row
- **where**: `a.terms__row`, `page.tsx` line 63, and `/a/src/Miadi-18/app/globals.css` line 211.
- **what the signature says**: "Keyboard: every icon button reachable, `:focus-visible` outlined".
- **what the shot shows**: Only the language control is shown focused (`phone-en-8-language-focused.png`, gold ring). The row sets no colour, so its `currentColor` ring inherits the page's white, and the page's two controls focus in two colours.
- **severity**: `note`

### U8 — The page says he corrects it and shows no place to do so
- **where**: `phone-en-1-top.png`, the preamble line "Guillaume corrects it clause by clause". File: `/a/src/Miadi-18/docs/terms/terms.json`, field `issue`.
- **what the signature says**: "Gold marks what a person acts on or what is open".
- **what the shot shows**: The draft's own issue, jgwill/Miadi#1026, is in the source and not drawn. Four rows lead to jgwill/Miadi#962 and none to where an answer to this draft would go.
- **severity**: `note`. The brief asked for a page that only reads.

### U9 — The mark's glyph is 18 px
- **where**: `phone-en-1-top.png`, the `CircleDashed` beside "Draft, not in force". File: `page.tsx` line 213.
- **what the signature says**: "`strokeWidth` 1.9, 15 to 17 px".
- **what the shot shows**: The glyph is 18 px, and every other icon on the page is 16.
- **severity**: `note`

## What holds

- There is no words-only control, no emoji and no Unicode stand-in. Gold appears only on the language switch and on the outbound rows. Addresses in prose are dim and open nothing.
- The outbound row keeps the row shape: 40 px, `miadi-row`, `miadi-press`, a 34 px action column and `ArrowUpRight`. The draft mark carries `CircleDashed` in faint, as the state table gives.
- Your measures agree with the shots: no overflow, targets of 34 px or more, and `#959595` on `#242424` at 5.18:1 by my own computation. The one thing the walk does not measure is the separator dot of the shared `miadi-facts` class (`#5f5f5f` on `#242424`, 2.43:1), which belongs to the site and not to this change.

🌸: Guillaume reads this draft on a phone, in French as often as English, and U1, U2 and U5 are the three places where he would have to work to see what is his, what is built, and where he said it.
