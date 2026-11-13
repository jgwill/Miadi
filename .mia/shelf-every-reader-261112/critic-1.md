🧠: 15 findings on jgwill/Miadi#1005: 1 breaks, 11 weakens, 3 note.

### U50
- **where**: shots 1280-4 and 400-4 (person-plan-notice), second plan line beside `Mail`: "They are told by email, at the address on their profile, with the report's title and a link." Source: `/a/ws/jgwill/Miadi/1005-shelf-sharing-every-reader/app/research/page.tsx:681`
- **what the signature says**: the confirm shows what will happen before it happens.
- **what the source shows**: the line is the same for every person. The panel cannot know whether the person has an address, because `/api/identity/people` removes emails for non-admins (`app/api/identity/people/route.ts:41-43`). The server already handles that case (`lib/research-shares.ts:66`, "has no email address on their profile"). So the plan promises an email the code knows it may not send.
- **severity**: breaks

### U51
- **where**: the result line after a share (not shot), `app/research/page.tsx:742-743` and `:804`
- **what the signature says**: a failure is a glyph (`TriangleAlert`/`CircleX`) in `--mw-south-ink`, and the glyph is never absent.
- **what the source shows**: "Shared with Ava: recorded in the folder and pushed. Ava was not told by email: Ava has no email address on their profile." appears under `CircleCheck` in `textDim`. The one part of the act that failed sits at the end of a long line under the success glyph, and the name is said twice.
- **severity**: weakens

### U52
- **where**: shot 2, "Not shared. You read it, and so do Miadi's admins (the write tier).", and shot 5, "Miadi's admins (the write tier) read it too." Source: `app/research/page.tsx:781`, `:783`
- **what the signature says**: A3 asks the card to say who else reads the report.
- **what the source shows**: the write tier is any role whose grants carry `*`, plus the legacy writer token (`lib/api-access.ts:56`, `:198`). Agent sessions and the Factory hold that token, so "admins" names fewer readers than actually read it. "The write tier" is internal vocabulary, with no count, no names and no link.
- **severity**: weakens

### U53
- **where**: shot 3 (circle-plan-notice), fourth plan line beside `BellRing`: "The page of … lists it for its members, with your name and the day." Source: `app/research/page.tsx:676`
- **what the signature says**: one meaning per icon, and the glyph says the state.
- **what the shot shows**: `BellRing` is the notification glyph, but no member is alerted. The circle's page only lists the report, so the sharer reads a bell as "they were notified".
- **severity**: weakens

### U54
- **where**: shot 1280-7 (circle-shared), the "Shared with this circle" card, `app/circles/[id]/page.tsx:133-155`
- **what the signature says**: the person sees first what matters.
- **what the shot shows**: the card comes after the two-column grid, below the whole Members column with its Seat, Hand over and Leave controls, and is off the first screen at 1280. For a circle this card is the only notice A4 delivers, and members have no reason to scroll down to it.
- **severity**: weakens

### U55
- **where**: shot 7, the row "Fixture: shared through Episode 572 Root Circle", `app/circles/[id]/page.tsx:141`
- **what the signature says**: in an outbound row, the identity is the link to that thing.
- **what the source shows**: every row links to the same `/research#shared`, and each aria-label says "Read <title>, under Shared". `/research` only switches to the tab (`app/research/page.tsx:1446-1447`) and opens nothing, so with several reports the member lands on a list and has to look for it.
- **severity**: weakens

### U56
- **where**: shot 1280-5, the card head "shared with 1 · 10 Nov 2026" above the row "person · shared 11 Nov". Source: `app/research/page.tsx:1039`, `:1043`, `:769`
- **what the signature says**: a line of facts reads as facts about one thing.
- **what the shot shows**: the saved date follows "shared with 1" on the same line, so it reads as the share date and is a day off from the row below.
- **severity**: weakens

### U57
- **where**: shots 400-2, 400-3 and 400-5, the picker showing "Share it with a circle or a pe", "Episode 75 planning with Miette circle (4" and "Reading your circles and pe". Source: `app/research/page.tsx:785-788`
- **what the signature says**: at 400 px, no ragged row.
- **what the shot shows**: the select cuts text mid-word, and the member count is cut at the open parenthesis. The one fact the picker adds is the one that gets lost.
- **severity**: weakens

### U58
- **where**: shot 5, "Reading your circles and people…", `app/research/page.tsx:709-711`, `:788`
- **what the signature says**: working is `LoaderCircle` spinning, and a state is a glyph.
- **what the source shows**: loading is shown only as words in a disabled select, beside the `Share2` glyph. When `/api/circles` or `/api/identity/people` fails, `get` returns null and both lists become empty. The select then shows only its placeholder, and nothing says why nobody can be chosen.
- **severity**: weakens

### U59
- **where**: shot 400-1 (/me), actions "Shared with you (2)" and "Admin", with "Sign out" alone on a second line. Source: `app/me/page.tsx:138`
- **what the signature says**: at 400 px no ragged row, and a button whose only content is words is a defect.
- **what the shot shows**: the new button pushes Sign out onto its own line. The row now puts one icon button beside two text-only buttons (Admin and Sign out were there before this change). The mono "(2)" after the 8 px button gap reads "you  ( 2 )".
- **severity**: weakens

### U60
- **where**: shot 7, row facts "shared by A fixture owner · 12 Nov 2026 · 32 words", `app/circles/[id]/page.tsx:145`
- **what the signature says**: mono is for ids, addresses, commands, paths and counts.
- **what the shot shows**: a person's name and the words "shared by" are set in mono. At 400 the literal "·" span ends the first line ("…owner ·") and the date drops to the next.
- **severity**: weakens

### U61
- **where**: shot 400-6 (shared-tab), the page the new /me link opens, with "· 11 Nov" and "· saved 10 Nov" each starting a line. Source: `app/research/page.tsx:835`, `:838-841`
- **what the signature says**: walk at 400 the screen a link leads to (U40), with no ragged row.
- **what the shot shows**: the route's "· day" span and the `miadi-facts` separator wrap to the start of a line, so lines in both rows open with a stray dot.
- **severity**: weakens

### U62
- **where**: the result line after a circle share, " Its members see it on the circle's page." (not shot), `app/research/page.tsx:742`
- **what the signature says**: something you can go to is a link.
- **what the source shows**: the route returns `notice.href` for the circle's page (`lib/research-shares.ts:65`), and the line names that page without linking it.
- **severity**: note

### U63
- **where**: shots 1280-3 and 1280-4, the open share panel
- **what the signature says**: the unfold opens inside the same bordered card, the border turning gold.
- **what the shot shows**: the card border is gold and the plan draws a second gold border inside it. A gold X ("Close sharing") sits top right and a second X ("Cancel") sits beside the confirm, so one card has two gold frames and two close controls.
- **severity**: note

### U64
- **where**: shot 2 against shot 5, the admins fact, `app/research/page.tsx:781`, `:783`
- **what the signature says**: one meaning per icon on a surface.
- **what the shot shows**: the same group of readers sits beside `Lock` while the report is not shared and beside `KeyRound` once it is shared.
- **severity**: note

🌸: The person sharing a report needs to know who will read it and who was told before they press Share, and U50 and U52 are where they cannot know that yet.