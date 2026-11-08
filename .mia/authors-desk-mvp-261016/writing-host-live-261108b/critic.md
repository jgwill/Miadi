# The UI critic on the live writing host (2026-11-07)

`.claude/agents/miadi-ui-critic.md`, on live shots of https://ecrire.sanctuaireagentique.com taken read-only as Mia. Asked again because the explorer host (jgwill/Miadi#966, ac39bb62) changed `components/writing-host.tsx`. That change does not alter what a person sees on the writing host: `app/layout.tsx:170` passes `place="writing"` unless the Host is the explorer host.

The first pass on these files (shots in `../writing-host-live-261108/`) rated U28 `breaks`. On the writing host, /me's "Leave" removed a circle seat in one press, and only the circle's facilitator could seat the person again. Fixed in b3dc882e, built into :3335, then walked again for this folder.

## This pass

### U28: fixed

`7-me-1280.png` and `6-me-400.png` show each circle row as the name, its arrow and the "member" pill, with no "Leave". In `app/me/page.tsx:171` the button now depends on `!onWritingHost`, and `lib/writing-host.mjs:20-33` no longer lists `api/circles/[^/]+/members`. A person can no longer drop a seat by mistake from this host, from the page or from the door.

### U29: fixed

The line under "Mia" now reads only "Ceremony Facilitator." (`page.tsx:133`). "Your desk" sits at y≈120 of the 400 px shot, the first thing after the name.

### U17: still `cheap`

`7-me-1280.png`: with Leave gone, every row has one height. The arrows still trail each name at a different x, though, and are not in a column at the right edge.

### Still open, unchanged

- U30 (`cheap`, a repeated `main-content` id that predates the writing host).
- U25 (`polish`, was `cheap`: #955 fixed the empty-editor half; "Sign out" does not say unsaved words stay on the device).
- U26, U27 and U15 (`cheap`, no shot).
- U10, U21, U24 and U6 (`polish`).
- U11 to U13 (not this change).

Good, and a later change could break it: the fix depends on `useOnWritingHost`, which is also true on the explorer host, so both restricted hosts hide Leave and the permission list together.

Verdict: U28 and U29 are fixed, and nothing rates `breaks`.
