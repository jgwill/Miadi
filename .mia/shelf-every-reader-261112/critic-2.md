🧠: Re-check of 10 findings: 9 resolved, 1 not resolved (U59, in part). 2 new findings, both note (U65, U66).

**Checked**

- **U50: resolved.** The Mail line is now conditional ("If their profile holds an email address…") and points at the result below. That matches `lib/research-shares.ts:66`, which answers "no email address on their profile". Shots 1280-4 and 400-4 show it as one line at 1280 and four lines at 400, with no overflow.
- **U51: resolved in source, not shot.** `said.told` is its own `role="status"` line (`/a/ws/jgwill/Miadi/1005-shelf-sharing-every-reader/app/research/page.tsx:806-812`). It uses `TriangleAlert` in `--mw-south-ink`, which is 6.2:1 on `#242424`, and the name appears once per line.
- **U52: resolved, with one caution on its premise.**
  - The card now names the repository readers. In shots 1280-2 and 400-2 the line sits in faint `#959595` on `#242424`, about 5.2:1.
  - The 401 on `identity.system` is true for every `app/api/research/*` route.
  - The connector is a second door. `app/api/identity/me/route.ts:46` gives the shared writer token `api_tier: "write"`, and `packages/connector/src/mission-result.ts:381` accepts `system:writer`. That identity presents as Admin, so "its admins" still holds.
- **U53: resolved.** Shots 1280-3 and 400-3 show `ListPlus` on the circle page line with "No one is sent a message." `ListPlus` appears only for that meaning (page.tsx lines 676 and 808).
- **U54: resolved.** In shot 1280-7 the "Shared with this circle" card is the first card under the header. In 400-7 it is the first card after Deactivate. It renders only for a member of a circle with at least one shared report (`/a/ws/jgwill/Miadi/1005-shelf-sharing-every-reader/app/circles/[id]/page.tsx:111`).
- **U55: resolved in source, not shot.**
  - Both the circle row (circles page line 118) and the email (`/a/ws/jgwill/Miadi/1005-shelf-sharing-every-reader/app/api/research/reports/[artefact]/shares/route.ts:62`) link to `/research?report=<folder>#shared`.
  - `/research` reads the hash and `report` (page.tsx lines 1463-1467), and `SharedView` opens the item whose `artefact` matches.
  - Shots 1280-6 and 400-6 were taken without `report`, so an opened report in the Shared tab was never walked at either width. See U65.
- **U59: not resolved, in part.**
  - Fixed: "Shared with you (2)" is one sans string in shots 1280-1 and 400-1.
  - Still there: in 400-1, "Sign out" sits alone on a second line, indented from the buttons above it.
  - Still there: "Admin" and "Sign out" remain words-only beside the new icon-and-words button (`/a/ws/jgwill/Miadi/1005-shelf-sharing-every-reader/app/me/page.tsx:138`).
  - Severity: weakens.
- **U60: resolved.** Shots 1280-7 and 400-7 show "Shared by A fixture owner" in sans, then "12 Nov 2026 · 32 words" in mono on its own line. No dot opens a line.
- **U62: resolved in source, not shot.** For a circle, the result line is `ListPlus` plus "Its members see it on the circle's page." plus an `ArrowUpRight` `IconAction` to `notice.href` (page.tsx lines 743 and 810).
- **U64: resolved.** `KeyRound` now carries the admins fact in both states (shots 1280-2 and 1280-5). `Lock` now means only "not shared".

**New findings**

### U65
- **where**: `/a/ws/jgwill/Miadi/1005-shelf-sharing-every-reader/app/research/page.tsx:827-833`, `:1450-1467` and `:1568-1570`, the Shared tab reached by a link with `?report=`.
- **what the signature says**: the nearest rule is the unfold. The person opens it and closes it, and a link may open it once.
- **what the source shows**: the Shared tab is only rendered while it is selected, so `SharedView` remounts each time the tab is chosen and its `opened` ref resets. `opensReport` is never cleared. A person who closes the linked report, visits Shelf and comes back sees it open and scrolled to again.
- **severity**: note

### U66
- **where**: shots 400-2 and 400-5, the `KeyRound` line, `/a/ws/jgwill/Miadi/1005-shelf-sharing-every-reader/app/research/page.tsx:784`.
- **what the signature says**: at 400 px, no uneven rows, and a state glyph leads its line.
- **what the shot shows**: the longer admins sentence wraps to three lines, and its glyph is centred on the three lines. In 400-3 and 400-4 the plan lines in the same card put their glyph at the first line.
- **severity**: note

Outside this pass, not coded. In shot 400-7 the circle row's title is cut at "Fixture: shared through Episode 57…" (circles page line 121, `truncate`). Its `title` attribute holds the folder slug, not the title, and the Shared tab wraps titles. I cannot tell from the uncommitted tree whether a fix or the first pass introduced it.

Worth keeping: the share result keeps "recorded and pushed" and "who was told" on two lines with separate glyphs. Merging them would bring U51 back.

🌸: The person sharing a report now sees, before they press Share, whether the other person will be told, and a phone user still meets "Sign out" dropped onto a line of its own on /me.

---

## Applied after this re-check (by the author, then walked again at 1280 and 400, 14 shots, no overflow)

- U59: Admin and Sign out on /me carry icons (ShieldCheck, LogOut) and `miadi-press`. The wrap of
  Sign out to a second line at 400 stays: three buttons do not fit 368 px.
- U65: the linked report opens once; `opensReport` is cleared when it opens.
- U66: the KeyRound glyph sits on the first line of its sentence.
- The circle row's title wraps instead of truncating, and its `title` holds the title.
