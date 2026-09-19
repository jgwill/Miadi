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

## Outcome — written after both lanes reported

Code review (Opus 5, `code-review/findings.md`) and phone UX walk (Fable 5.1, `ux/review.md`).

Predicted and found: P1 → C5 (relaid line off-centre), P2 → C3 (sheets not dialogs), P3 → C7
("1 of 90" when nothing matches), U1 → UX U2 (chrome 31–36% of the screen), U2 → UX U10 (outline
should be the phone default), U4 → UX U20 (white portal bar in light mode), U5 → UX U6/U11 (graph
first screen).

Predicted and not found: P4 (`aria-current` on buttons — changed to `aria-pressed` anyway), P5 (a
scrubber edge bug — the real scrubber defects were elsewhere), U3 (a beat editor sheet — the UX lane
found instead that a writer's tap on a card opened the editor).

Found and not predicted — the part neither half of me was looking at:
- C1: the graph followed the focus while the scrubber showed the reading position; the two named
  different beats. The largest defect of the first pass.
- UX U1 (P0): every question from a browser without a credential answered with an operator's curl
  command. I had only ever tested the chat with a draft, never with a send.
- UX U3/U4: a turned phone crossed the width breakpoint and got the tablet chrome; the tablet was
  the desktop squeezed. I had tested widths, never heights.
- UX U5, U7, U8, U9: validation named UUIDs; three axes share purples; 4px per beat is finer than a
  thumb; search did not say why a card matched.
- C2, C4, C6, C8, C9: the list could not hold beat 90; no visible slider focus; a keystroke
  re-rendered ninety beats; a live region that arrived populated; `scrubIndex(Infinity)`.

Synthesis: my own probes tested what I built; the lanes tested what a reader does. Every blocking
finding came from a task I had not walked (send a question, turn the phone, open Shawshank).

## Third lane — predictions before a WebKit review of 1dd87830 (written 2026-09-19, before dispatch)

- W1. On iOS, `overflow: hidden` on `html` does not stop the page scrolling behind an open sheet.
- W2. Something in the sheets or the chat input behaves differently in WebKit (focus into the
  dialog, the textarea under the on-screen keyboard).
- W3. The windowed graph is correct for scroll, snap and focus; a finding there would surprise me.
- W4. There is at least one other WebKit-only difference I have not thought of — that is why the
  lane runs in WebKit.

### Third lane outcome
W1 predicted (iOS scroll lock): not found — the page behind the sheet held still in WebKit.
W2 predicted (sheets/keyboard differ): partly — sheets worked; they leaked memory instead (W3).
W3 predicted (windowing correct): wrong — the window dropped a focused beat (W4) and left the
pre-hydration paint empty (W5). W4 predicted (an unthought-of WebKit difference): found, and it
was the one that mattered — my try/catch protected nothing, because Next's router writes history a
second time outside it. The fix I had shipped and described as a guard was not one.
