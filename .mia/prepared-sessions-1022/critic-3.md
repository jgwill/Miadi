# The critic's second narrow re-check, 2026-11-15 at about 03:20 EST

`miadi-ui-critic` (sonnet), scoped to F1 to F11 of `critic-2.md`, on three shots of the folder chooser taken at 03:09 to 03:13 EST. No finding is rated `breaks`.

Fixed: F1, F2, F3, F4, F6, F7, F8, F9, F10.

### F5 (partly)

Focus returns to the chevron and its label says the folder, but Escape is handled only on the list. On the chevron, which holds the focus, Escape does nothing.

### F11 (partly)

The 52vh cap ends exactly at the screen's bottom edge. The list still fills the lower half, and nothing but the row cut at the edge says it scrolls.

### G1 (cheap)

With `overscroll-behavior: contain` on a list about 325 of 400 px wide, a swipe on the list does not move the page once the list reaches its end. The Agent field below is reached only by the 25 px margins.

### G2 (polish)

The dot after the live fact sits inside its inline-flex span, so its gap is about 21 px against about 17 px between the other facts.

### G3 (polish)

`role="radio"` rows promise arrow-key movement and a single tab stop. Every row is its own tab stop and arrows do nothing.

### Keep

The row reads icon, name, path, then facts, and the chosen state is a gold box and a check, not colour alone.
