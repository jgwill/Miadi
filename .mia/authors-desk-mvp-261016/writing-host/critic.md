# The UI critic on the writing host, fourth pass (2026-11-06)

`.claude/agents/miadi-ui-critic.md`, on the shots in this folder. Passes one to three rated U1 to U5, then U14 and the rest of U3, then U7 as `breaks`; each was fixed before the next pass.

No finding rates `breaks`. The one caveat: the U7 fix is judged from source and has not run live, because this host's account token holds the read grant.

Fixed since the third pass:

- U7: a person without the grant reads a Notice with no /admin pointer; "Sign in, or sign out" leads to /me, whose Sign out works on this host.
- U8: the Notices no longer show `?author=<key>` or offer "Your desk". The way back through /me is U27.
- U20: a shared token sees neither "Your desk" nor "Continue there", and the Profile card says why.
- U22: the 404's button and the Notice's links take `miadi-press`.

## New

### U26

- **where**: the Notice "This desk is not open to you yet". No shot. `app/ncp/desk/[episode]/page.tsx:27-52,65-69`.
- **what the signature says**: every state is a glyph, and refused is `CircleSlash` or `TriangleAlert`.
- **what the shot shows**: the source gives this refusal words alone, and "Sign in, or sign out" is a plain text link while the same door on the desk carries `UserRound`.
- **severity**: `cheap`

### U27

- **where**: "Your desk" on /me and the 404. No shot of this state. `app/me/page.tsx:105,133`, `app/not-found.tsx:21-33`.
- **what the signature says**: step 1 walks every screen a person reaches, including the one a link takes them to (U40).
- **what the shot shows**: for a person without the grant, or one whose last-opened desk "cannot be read", the filled "Your desk" leads straight back to that refusal, after the sign-in page promised "you are at your desk".
- **severity**: `cheap`

## Still open

| code | rating | what stands |
|---|---|---|
| U15 | `cheap` | The door's "Sign in here to open this" is a bare page with no glyph and no shot. |
| U17 | `cheap` | The arrows trail each circle name with no column in `4-me-1280.png`. |
| U25 | `cheap` | "Your desk" in the profile tab opens a second desk with an empty editor, and nothing says the unsaved words wait in the first tab. Signing out there leaves the first tab showing them. |
| U6 | `polish` | The Sources links at `works.tsx:122,188` have no arrow and are older, not this change. On the desk's links the arrow is `aria-hidden`, with no words saying the link leaves. |
| U10 | `polish` | The theme toggle left with the nav, so /me stays white beside the dark desk on a light system. |
| U21 | `polish` | The sign-in card leaves the right half of the page empty at 1280. |
| U24 | `polish` | A person with no token has no next step. |
| U11 | `polish`, not this change | The desk's text-only buttons, "ACTIVE" with no glyph, indigo accent and cut selects. |
| U12 | `polish`, not this change | /me's text-only controls such as "Sign out" and "Save". |
| U13 | `polish`, not this change | The 404's light gradient, "Whoahhhh", and the paragraph about 2 px from each edge in `7-refused-400.png`. |

Evidence limits: U7, U8, U15, U20, U26 and U27 come from tracing source, because no shot reaches those states. The no-grant Notice has not run live. The `N` in the shots is the dev server's indicator and was not counted.

Good, and a later change could break it: the no-grant Notice's only exit needs `/me` and `/api/identity/login` to stay in `REACHES` (`lib/writing-host.mjs:27,30`).

Verdict: no finding rates `breaks`, 5 rate `cheap` and 7 rate `polish`.
