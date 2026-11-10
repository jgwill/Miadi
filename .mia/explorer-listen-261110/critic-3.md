# miadi-ui-critic, final narrow check (sonnet), 2026-11-10, build hDWFZVJ

U16 fixed: each answer box holds its take by its own key; S7's answer opening while S6 records keeps listening disabled (shots chromium-*-8, walk line 96).
U17 still fine-but: "paused: you are recording" is visible but cut at 400 to "paused: you are re…"; the gold CirclePause and the Play square carry the state.
U18 fixed (code): hashchange, a scrollbar press and a jump from "Go to a part" stop following; no walk step exercises them while the voice is live.
U19 fixed: the current part square, the answer's Hear square and the player's Pause share the gold outline.
U20 fixed: the mark runs flush on an answer card.
U21 still fine-but: the 40 px square is top-aligned beside a two-line Answer button at 400.
U22 fixed: the player's title button names the mono line and the title.
U23 weakens (new, predates this change): "Record my answer" and "Stop 0:00" are the shared DeskRecord / capture-ui DictationButton, words with no icon and no state glyph; the static gate cannot see it because the button lives in the package.

VERDICT: 0 breaks, 1 weakens, 2 fine-but
