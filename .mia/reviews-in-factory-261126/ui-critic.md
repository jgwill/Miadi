# miadi-ui-critic, final narrow check (sonnet) · passes 1 to 3 beside this file

Nothing rates `breaks`.

## The four codes

- **U29: fixed.** Shot `19-ask-after-send-back-400` offers "Ask for a new version" again, and `19-sent-back-record-400` shows the send-back glyph rather than the waiting ring. The connector hands back only a request that still waits (`packages/connector/src/tools.ts:416`), so the offered confirm records a new one.
- **U27: fixed, read from code only.** `components/reviews/review-view.tsx:63` gives "no version yet" its glyph. Shot `05-review-top-400` has a version, so it does not show this state.
- **U30: fixed.** Shots 15 and 17 keep "Guillaume" whole, and the open row says who asked and when. No shot has a longer asker name.
- **U31: fixed, read from code only.** The "separate" claim is gone, and the page's comparison and the route both drop a single trailing slash. The plan sentence still prints the episode as typed, slash included (`review-asks.tsx:167-168`), which is `polish`.

## Typed looks

- **`state_as_words`, `review-list.tsx`: clear.** Version, transcript, kind, Deep Diver, episode, waiting and empty states each have a glyph.
- **`state_as_words`, `review-view.tsx`: no finding.** The state marks have glyphs. The words-only lines (148, 192, 300, 330) are explanatory sentences, and line 148, identical versions, is the closest to a bare state.
- **`state_as_words`, `decision-row.tsx`: no finding from these fixes.** The row's request state has a glyph. "None.", "Nothing is filed in an episode" and "Waiting on a person who may approve" (lines 118, 188, 343) are words alone inside the open panel.
- **`act_without_plan`, `review-list.tsx`: clear.** Its controls search, clear, filter, show more, open and watch, and none writes anything.
- **`action_without_icon`, `review-list.tsx`: clear.** The title link has the arrow button beside it for the same act, and the episode addresses share one book glyph.
- **`action_without_icon`, `review-view.tsx`: clear.** Its controls have glyphs, and the episode addresses in the header share one book glyph.
- **`action_without_icon`, `research/pieces.tsx`: clear.** Only links inside running text (lines 183, 201) have none.

## Finding

- **U32** · `polish` · shots `15-arrived-at-decision-400` and `17-decided-stays-400`, facts line of the "A new version" row (`components/research/decision-row.tsx:273`): "Review reque…" is cut on the open row, which writes the kind in full nowhere else, though its icon and the title still say what it is.
