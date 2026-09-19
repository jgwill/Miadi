# Review predictions — written before the review lanes report

Author: the implementing session (Claude Opus 5), 2026-09-19, before dispatching two
independent review lanes on commit `91c7b259` (jgwill/Miadi#361). Written first so the
contrast with what the lanes find cannot be quietly absorbed afterwards.

## What I expect the code review to find

- P1. StoryGraph keeps `centered` across a layout change. Toggling cards/compact changes the
  spacing, the focus effect sees `focusedBeatId === centered` and skips, so the focused beat
  is left off-centre.
- P2. The sheets have no Escape-to-close and no focus trap or focus return (DragSheet gives a
  handle button, not a dialog's keyboard contract).
- P3. The beats filter always keeps the focused beat, so "signpost" reads "5 of 90" with four
  signposts — correct by design, confusing to read.
- P4. `aria-current="page"` on buttons that are not links.
- P5. Something in the scrubber's pointer handling at the strip edges or on pointercancel.

## What I expect the phone UX critique to say

- U1. The sticky bar plus scrubber plus bottom bar take too much of a small screen; hide on
  scroll down.
- U2. The outline should be the default for long stories on a phone.
- U3. Editing a beat inline on a phone is a long form inside a long list; it wants its own sheet.
- U4. The portal's white top bar clashes with the dark room.
- U5. The graph view still spends a lot of height on its description and density toggle.

## What I do not expect, and would be surprised by

- A layout break at 360px width.
- The chat sheet failing when the on-screen keyboard opens (I could not test a real keyboard).
