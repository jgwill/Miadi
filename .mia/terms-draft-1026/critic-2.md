🧠: Model class: Sonnet 5.5 (`claude-sonnet-5-5`). I read the signature, critic-1, `page.tsx`, `lib/terms.ts`, `walk.mjs` and `walk.log`, and every shot you listed. I did not re-run the walk. Shots are in `/a/src/Miadi-18/.mia/terms-draft-1026/shots/`.

**The nine**

- **U1: settled.** `phone-fr-6b-passages-p6-to-p8.png` and `phone-fr-6c-passages-at-360.png` show the passage head as "P6 2026-11-14", the how line "dicté, commentaire de 21 h 53 HNE" on its own line, and "clauses · 1.1 · 4.1" on one line, at 400 and 360 px. No line starts with a dot. `walk.log` has the 0-broken check at 1280, 400 and 360 in both languages. Neither shot reaches P8 or P9, so the walk is the evidence there. The longest facts line is three facts.
- **U2: settled.**
  - **Shots:** `wide-en-4-cannot-be-taken-back.png` (5.4 "Open", 6.2 "Today, built"), `phone-en-3-drafts-who-sees-them.png` (4.1 "Today, not built") and `phone-fr-4-cannot-be-taken-back.png`.
  - **What I see:** built is a check circle, open is a question circle, and not built is a dashed ring. `Hammer` is gone.
  - **Contrast I computed:** built `#d0d0d0` on `#242424` is 10.06:1, and faint `#959595` is 5.18:1, which matches the walk's figure. Each state also has its word in bold.
- **U3: settled.** `phone-en-7-passage-source-row.png` and `wide-en-7-passage-source-row.png` show the "where" sentences saying "the issue linked below". Only two rows remain, P1 "comment jgwill/Miadi#962" and P2 "issue jgwill/Miadi#962", so the id shows twice in the viewport instead of five times. P3 and P4 carry no row and say "the same issue". `phone-fr-3b-two-excerpts-one-row.png` shows 4.6 with two excerpts and one P8 row. The only difference between the two #962 rows is the faint mono kind word. The `title` carries the kind too.
- **U4: settled.** The P1 and P2 shots show the path, "#962" and "P1" in mono. `wide-en-6b-passages-p6-to-p8.png` shows "P5", `.mia/guillaume-comments-261114.md` and "(M5)" in mono. The row kind words "passage", "issue" and "comment" are mono. `walk.log` reports "addresses in sentences are mono" at 24 of 24 in both languages. I could not tell "P5," from sans at 360 px in the French shot, but the wide shot is clear.
- **U5: settled, with one gap in the evidence.**
  - **Shots:** `phone-fr-3-drafts-who-sees-them.png` and `phone-en-3-drafts-who-sees-them.png` show the row in the row shape: `Quote`, the word "passage", the code in gold, the date, and a gold `ArrowDownToLine` at the right edge.
  - **Landing:** `phone-en-9-at-the-passage.png` lands on P5, whose head sits about 95 px down, with the end of P4 above it.
  - **Back:** the back-returns-to-the-clause check passes in `walk.log`, but no shot shows the return.
  - **WebKit gap:** `walk.log` records a Chromium run only. The WebKit measurement you cite is not in anything I read.
- **U6: settled.** `phone-not-named.png` now shows "404 Page Not Found" painted. A red dev-server "1 Issue" badge sits bottom-left. It comes from the dev server and is not the page.
- **U7: settled.** `phone-en-8b-outbound-row-focused.png` shows a gold ring around the "issue jgwill/Miadi#1026" row. `walk.log` has `rgb(212, 168, 67)` for the language control, an outbound row and a passage row, in both languages and at both widths.
- **U8: settled.** `phone-en-1-top.png` shows the status card ending with an "issue jgwill/Miadi#1026" row, above the fold at 400. Its purpose ("where this draft is discussed") lives only in `title` and `aria-label`. A phone reader sees "issue" and an id with no words saying where an answer goes. That is a residue, not a defect.
- **U9: settled.** The code passes `size={17}` after the spread, and `walk.log` reads "17 px". The glyph in `phone-en-1-top.png` is the dashed ring beside "Draft, not in force".

**New findings from these changes**

- **N1, note.** `CircleDashed` now means two things on one surface. It is the page's "Draft, not in force" mark, and it is "Today, not built" on four clauses (`phone-en-3-drafts-who-sees-them.png`). The signature gives that glyph to "draft, awaiting a decision" and asks for one meaning per icon on a surface (U16). The two never share a viewport, and `CircleHelp` still carries "awaiting a decision" as "Open".
- **N2, note.** The new "clauses · 2.1 · 3.1" line in each passage names clauses that lead nowhere (`phone-en-7-passage-source-row.png`, `wide-en-6b-passages-p6-to-p8.png`). It is the reverse of U5. A reader who came through a row has the browser's back. A reader who scrolled to the passages has 36 clauses to scroll past to find "6.1".

No finding is rated `breaks` or `should fix`.

What holds and a later edit could break: the three controls share one gold focus colour because the row's colour is gold. If anyone sets `.terms__row` to a text colour, the outbound and passage rows go back to a white outline.

🌸: A reader on a phone can now tell what is built from what is open, follow an excerpt to its passage, and find where to answer the draft.
