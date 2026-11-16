# UI critic, pass 1 (miadi-ui-critic, 2026-11-16) on jgwill/Miadi#1032

Findings as returned, with what was done about each.

- U1 breaks: the prefilled field read `…/review/5`, the form sat under another review's title. Done: the form opens with "Add to this episode: <review title>" (read from /api/reviews/search by id), a rule above it separating it from the list, and that line takes the focus.
- U2 breaks: one "sign in" line for three cases. Done: visitor, signed in without the holding, and an unreadable door each get their own sentence (whoAmI decides the first two).
- U3 breaks: the sign-in link dropped `?review=`. Done: ReturnLink, which carries the address back.
- U4 breaks: the dark .miadi-row fill took the gold press wash on a white card (1.4:1 to 2.8:1). Done: rows on bg-card with measured inks (comment in search-center.tsx ROW).
- U5 weakens: dark slab on a light page. Done with U4.
- U6 weakens: the whole id broken by break-all, no glyph. Done: the review's title (or the id's first 8 with the whole in title), CircleSlash.
- U7 weakens: states as words. Done: LoaderCircle, SearchX, CircleDashed; the signed-out note's Sign in is a ReturnLink.
- U8 weakens: text-only buttons, 32 px, blue checkbox. Done: Plus / X icons, miadi-press, 34 px, gold accent-color; the confirm's outline is gold.
- U9 weakens: focus stayed at the top. Done: the form's heading takes the focus without scrolling.
- U10 weakens: no kind icon, one arrow for two meanings, name not containing the visible words. Done: Clapperboard and BookOpen, ArrowUpRight for the new tab and ArrowRight for the episode, names from the visible words.
- U11 weakens: companion chips 24 px tall. Held: the chip style predates this change and is shared by every companion card; raising it is its own change.
- U12 weakens: chip not in view at 1280. Done: re-shot with the chip centred.
