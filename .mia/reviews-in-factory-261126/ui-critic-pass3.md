# miadi-ui-critic, pass 3 (sonnet), narrow re-check of pass 2's nine codes

One finding rates `breaks`: U29, introduced by the U2 fix, read from the code.

Fixed: U2, U24, U13, U11, U25, U28, U26. Not fixed: U27 (one place), U19 (the looser row remains).

- U29 · `breaks` · `review-asks.tsx`: a person's own sent-back request counts as `standing: "waiting"` (`request-state.ts`), so "New version" says exactly this waits and removes the confirm, although the connector would record a new one. The same cause gives that record the awaiting glyph.
- U27 · `cheap` · the review page's header says "no version yet" in words alone.
- U30 · `cheap` · the decision row cuts the asker's name at 400 px, and the open row shows it nowhere else.
- U31 · `cheap` · "This one is separate" is false when a request made outside the factory holds the connector's default key, or the episode is typed with a trailing slash.
- U19 · `polish` · the first card's waiting line sits lower than in the cards below it.
