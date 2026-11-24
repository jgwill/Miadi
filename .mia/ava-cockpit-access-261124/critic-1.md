# Critic pass 1 (miadi-ui-critic, full pass), 2026-11-24

Shots judged: `.mia/ava-cockpit-access-261124/shots/` as first walked (12 shots, 1280 and 400).
Scope: the signed-out notice and its door, the profile card and its button, the `became` chip, the `draft became` row.

| code | where | severity | what it found | what was done |
|---|---|---|---|---|
| U1 | the "Sign in" door of the signed-out notice | breaks | its gold fill came from a class, so `miadi-press` replaced it with the 12% wash under the pointer: label at 1.3:1 | fill set inline, measured `rgb(212, 168, 67)` under the pointer in the walk |
| U2 | the composer under the signed-out notice | breaks | the send controls stayed live and would answer the bare "Unauthorized"; a 403 printed the bare "Forbidden" | the composer is hidden while nobody is signed in, a 401 on a send shows the notice, a 403 shows the server's sentence |
| U3 | the profile strip on /me | cheap | a state in words with no glyph | `CircleCheck` leads it |
| U4 | the signed-out notice | cheap | `LogIn` stood for the state and for the act | the state is `CircleDashed`, `LogIn` is the door only |
| U5 | the profile strip's button | polish | no action column | the sentence takes the room, the button sits at the right edge |
| U6 | the session name in the chip and the row at 400 px | polish | cut at its end, losing the stamp | cut at its start (`direction: rtl` with left-to-right marks) |
| U7 | the `became` chip | polish | led with the action icon, no state glyph | `CircleCheck` at the left, `SquareTerminal` at the right |
| U8 | the row's action icon | polish | 5 to 9 px right of the icon column | row padding 14 px, as the composer |
| U9 | shots not taken | polish | the sign-in page from the door, the return, the chip at rest | added to the walk; the "not in the pane list" alert and a pane with several sent drafts are not walked |
| U10 | the notice at 360 to 393 px | polish | held one row by 3 px at 400 | the words' basis is 180 px |
| U11 | the profile strip's link | polish | linked `next` raw, the sign-in returns through `mountedPath` | `mountedPath(next)` |

Meets, as returned: `/me?next=/` shows no card at both widths and the address loses `next`; the `draft became` row at rest (state glyph, faint word, gold name, 40 px target, label, title, focus ring; 6.0:1 and 8.1:1 on `#171717`).

Not changed: the chip and the row answer a session missing from the pane list differently (the chip goes to the session's address, the row says so in place).
