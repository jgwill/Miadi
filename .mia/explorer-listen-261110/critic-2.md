# miadi-ui-critic, narrow re-check (sonnet), 2026-11-10, build hYXm8GS0

U1-U7, U9-U15 fixed. U8 still fine-but (title cut at 400; the S-code still identifies the part).

U16 weakens: each DeskRecord calls onBusy(false) on mount into one shared boolean, so opening a second part's answer while the first records re-enables listening.
U17 weakens: "paused while you record" is cut at 400; disabled buttons only dim to .7 and the reason lives in title, which a touch screen never shows.
U18 weakens: only wheel, touch and keys stop following; a jump through "Go to a part", a hash link or a scrollbar drag does not, so the page snaps back.
U19 fine-but: the part square's Pause is outlined green while the player's Pause is gold, the same act in two colours.
U20 fine-but: on an answer card the mark stops 16 px short (bottom: 14px sized for sections).
U21 fine-but: the 40 px square is top-aligned beside a two-line Answer button on a phone.
U22 fine-but: the player title button's aria-label replaces its visible "part 8 of 12 · paused".

VERDICT: 0 breaks, 3 weakens, 5 fine-but
