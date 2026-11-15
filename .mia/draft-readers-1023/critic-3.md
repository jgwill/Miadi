# The critic's last narrow re-check, as returned

`miadi-ui-critic` on the sonnet class, 2026-11-15 at about 03:16 EST, on commit 50abc7de and the 37 shots taken after the second pass's fixes. Asked to judge N1 to N4 only. Kept as it answered. 82,874 tokens, 25 tool uses.

🧠: N1 to N4 are resolved. Three new findings, none rated `breaks`. I read the signature, critic-2's N1 to N4, the listed shots, and the source for `answering`, the approved-row block, `askWords` and both toggle buttons. The wide 6c shot is cut after the second approved row and the phone 6c shot after the declined row. No 6c shot shows the answered row. I took the answered state from `author-phone-7-answered.png`, which is outside your list.

## Previous findings

- **N1: resolved.**
  - `author-wide-6c-questions.png` shows both states: the started row reads "t8-draft-implication-67b35948-2611150301" with a check glyph and "Started. The agent reads the draft…". The not-started row (`author-wide-6-approved.png`, `author-phone-6c-questions.png`) reads "t8-draft-implication-67b35948" with a dashed glyph and "Not started. Open it and press Start…".
  - The state now comes from the prepared record (`route.ts:52-62`) and drives the name, the glyph, the sentence and the link's label (`drafts-card.tsx:862-888`).
  - The withdrawn and "no session prepared" branches are in no shot. I read them in source only. They use `TriangleAlert` and `data-warn`, which is consistent.
- **N2: resolved.**
  - `reader-phone-1-view.png`, `reader-phone-5-answered.png`, `reader-phone-6-stale.png` and `author-phone-7-answered.png` now break between facts ("…changed 21h ago" / "the factory chooses the moment"; "about v5" stays whole).
  - The source is `page.tsx:82-83` and `drafts-card.tsx:144`. See M3 for what the fix left behind.
- **N3: resolved.**
  - Every row's age ends at x≈989 on wide in `author-wide-6c-questions.png`, with or without the Gavel. On phone it ends at x≈331 in `author-phone-5-decide.png`, `author-phone-6c-questions.png` and `author-phone-7-answered.png`.
  - Rows with no action reserve the 34 px column (`drafts-card.tsx:848`, `.tide-draft__seat-none` at line 146).
- **N4: resolved.**
  - The visible words start both accessible names: "Show it to a person: …" (`drafts-card.tsx:762, 766`) and `${askWords}: …` (`page.tsx:221, 362, 369`). The stale wording now reaches a screen reader.
  - Each name changes with open and closed.

## New findings

### M1
- **where**: `author-phone-6c-questions.png` and `author-phone-7-answered.png`, the row "its agent" under an approved question. `drafts-card.tsx:869-874`, `.tide-draft__seat-link` at line 137.
- **what the signature says**: an identity is cut at its start so its identifying end shows, and the whole id lives in `title`.
- **what the shot shows**: the name is cut at its end ("t8-draft-implication-67b359") with no ellipsis visible. The stamp "-2611150301" that separates a started session from a prepared one is the part that disappears. The `title` carries a sentence about the New session tab, so the full name is not on screen or in a tooltip.
- **severity**: `cheap`

### M2
- **where**: `author-phone-7-answered.png` (wide: the "Started." line in `author-wide-6c-questions.png`), the line "Started. The agent reads the draft on this host…". `drafts-card.tsx:880`.
- **what the signature says**: one meaning per icon on a surface (U16), and `CircleCheck` is "completed".
- **what the shot shows**: `CircleCheck` means "answered" on the row header below. Here it sits inside a row whose header says "approved, not answered", beside an agent that is still reading. Two checks on one screen with two meanings.
- **severity**: `cheap`

### M3
- **where**: `reader-phone-1-view.png`, `reader-phone-5-answered.png`, `reader-phone-6-stale.png` and `author-phone-7-answered.png`, the wrapped line of facts. `app/globals.css:216`, `page.tsx:83`.
- **what the signature says**: a faint middle dot sits between the facts.
- **what the shot shows**: the dot belongs to the fact that follows, so it opens the second line ("· the factory chooses the moment", "· about v5 · answered 36m ago"). That line starts one dot-width inboard of the first.
- **severity**: `polish`

Kept, because a later change could break it: the reserved 34 px action column makes the age edge line up across "Shown to" and "Asked what it implies" at both widths.

Remaining `breaks`: 0.

🌸: The author now reads whether the answering session was started, from the session's own record, instead of from a sentence that stays the same.
