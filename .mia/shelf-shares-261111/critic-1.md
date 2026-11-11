🧠: I read the signature, all eight shots and `app/research/page.tsx`. I found two `breaks`, eleven `weakens` and four `note`s.

## Findings

### U1
- **where**: 1280-4-share-plan.png and 400-4-share-plan.png. This is the gold-bordered plan under the select that begins "Every member of **Episode 75 planning with Miette circle** (4 members now)…". The plan is `ConfirmUnfold` called from `SharePanel`, `page.tsx` lines 754–767.
- **what the signature says**: an unfold gives one line per fact with an icon at the left of each, and the most consequential fact gets a line of its own.
- **what the shot shows**: the plan is one paragraph in textDim under a single dim `ShieldAlert`, nine lines long at 400. "4 members now" is the only number a person sees, while "anyone seated later" (readers nobody has named yet) and "written to the folder and pushed" (an outward write) sit in the middle of sentences.
- **severity**: breaks

### U2
- **where**: 1280-3-share-panel.png and 400-3-share-panel.png. This is the card's first facts line, "🔒 11 Nov 2026 · an agent, through the connector · shared with 1". Lines 68–69 and 1004 render the Lock as `VISIBILITY.private`, and line 736 renders the panel's "Only you read it now" with the same Lock.
- **what the signature says**: every state is a glyph, and the glyph must be true.
- **what the shot shows**: a report one circle can read still starts its card with the Lock, and the same card's panel defines that Lock as "Only you read it now". On the subject of this whole change (who reads this report), the glyph misleads a person at a glance.
- **severity**: breaks

### U3
- **where**: 1280-1-shared.png and 400-1-shared.png, the rows of the Shared list. `SharedView`, line 809, and `RouteLines`, line 782.
- **what the signature says**: a row reads left to right as state, identity, actions, and the state sits in the left slot.
- **what the shot shows**: the left slot holds the same `FileText` on every row, centred beside the facts line rather than the title. The state the ask is about (reached through a circle or directly) is a 14 px `Users` or `UserRound` on the third line, after the title and the facts.
- **severity**: weakens

### U4
- **where**: 1280-1-shared.png. Row 1 reads "Mia's · …" and then "Shared with you by Mia". Row 2 reads "Mino's · …" and then "shared by Mino". The code is lines 813 and 785–787.
- **what the signature says**: one row per thing, never a line plus a second block repeating the same identity.
- **what the shot shows**: every row names the owner twice. Only the owner can share, so `r.by` always equals `owner`, and the repeat is built in, not a quirk of the fixture.
- **severity**: weakens

### U5
- **where**: all shots. `Users` is drawn for the Shared tab (line 1444), for visibility "circle" (line 68), for the circle route and the circle share row (lines 719 and 782), and for the "shared with N" fact (line 1006).
- **what the signature says**: one meaning per icon on a surface (U16).
- **what the shot shows**: the "shared with 1" fact uses `Users` even when the share is with one person, and inside the panel right below it `Users` means a circle and `UserRound` means a person. A report with circle visibility would show `Users` twice in one facts line with two meanings.
- **severity**: weakens

### U6
- **where**: 1280-3-share-panel.png, the withdraw action at the right of the "Episode 572 Root Circle" share row (line 731), and the withdraw confirm (line 769). On the same page, `Undo2` is also "Send back" in the Decisions tab (line 75).
- **what the signature says**: one meaning per icon on a surface (U16).
- **what the shot shows**: `/research` uses `Undo2` for two unrelated acts, sending a request back for revision and ending someone's access to a report.
- **severity**: weakens

### U7
- **where**: 1280-4-share-plan.png and 400-4-share-plan.png. The outlined "Share" next to the select (line 752) and the filled gold "Share" in the plan (lines 761–762) are on screen together.
- **what the signature says**: the one thing to act on is obvious, and the confirm is the single filled verb.
- **what the shot shows**: two buttons with the same `Share2` icon and the same word "Share" sit about 140 px apart, and the outlined one stays enabled while the plan is open.
- **severity**: weakens

### U8
- **where**: source only, the withdraw flow in `SharePanel`, lines 731 and 768–769. No shot shows it.
- **what the signature says**: a plan opens under its own row, and the button that opens it carries `aria-expanded` and says what it does in each state (U21).
- **what the shot shows**: the withdraw plan appears below the select and the Share button, away from the share row it is about. The `Undo2` button gets no expanded state, turns no colour and carries no `aria-expanded` while its plan is open. With several shares, only the bold name in the plan tells a person which share is being withdrawn.
- **severity**: weakens

### U9
- **where**: 1280-3-share-panel.png and 400-3-share-panel.png, the `SharePanel` section (line 714) with its padding of 12 and its `borderSubtle` border.
- **what the signature says**: actions sit at the right edge so the action column lines up (U19), and spacing is even.
- **what the shot shows**: the share row and the select are indented about 13 px past the card's own content edge, inside a border of `#2a2a2a` on `#242424` (1.08:1) that a person cannot see. The withdraw action's right edge is at about 1128 px and the card's actions end at about 1145 px (at 400: about 352 against 369), so the two action columns do not line up.
- **severity**: weakens

### U10
- **where**: 400-3-share-panel.png and 400-4-share-plan.png.
- **what the signature says**: no ragged row at 400 px.
- **what the shot shows**: three rows are ragged.
  - The select cuts its text to "Episode 75 planning with Miette circ" and the Share button drops to a line of its own at the left edge.
  - The share row's facts take three lines, the last starting with a stray dot ("· since 11 Nov").
  - The card's facts line takes three lines, two of them starting with "·", the last being "· shared with 1".
- **severity**: weakens

### U11
- **where**: 1280-3-share-panel.png, the select "Share it with a circle or a person…" (line 739, `FIELD`).
- **what the signature says**: one shape per kind of control on a surface, with even heights in a row.
- **what the shot shows**: this is a bare `FIELD` select (15 px white text, 44 px tall, no leading icon), while the page's own "Newest first" and "By kind" selects (line 1130) have an icon, 13.5 px textDim text and a height of 38 px. It also sits beside a 38 px Share button, so the two heights differ in one row.
- **severity**: weakens

### U12
- **where**: the tab grid, line 1482 (`repeat(auto-fit, minmax(min(100%, 150px), 1fr))`, gap 6, page padding 16).
- **what the signature says**: no ragged row on a phone or a narrow window.
- **what the shot shows**: the shots are taken at 400 and 1280 only. At viewport widths from about 494 to 650 px the grid fits three columns and leaves Threads alone on a second row. This contradicts the code's comment, "one line … two by two on a phone".
- **severity**: weakens

### U13
- **where**: 400-1-shared.png, the gold "Episode 572 Root Circle" link inline in the route line (line 785), and 400-3-share-panel.png, the same name in the share row (line 722).
- **what the signature says**: touch targets are 34 px or more, and every pressed control takes `miadi-press`.
- **what the shot shows**: both links are bare inline `Link`s about 17 to 19 px tall, without `miadi-press`.
- **severity**: weakens

### U14
- **where**: source only, the empty state of the Shared tab, line 801, "Nothing is shared with you yet…".
- **what the signature says**: every state is a glyph.
- **what the shot shows**: the empty state is words with no glyph, while the panel's matching empty state ("Only you read it now") has one.
- **severity**: weakens

### U15
- **where**: 1280-1-shared.png. Each row shows "11 Nov" in the facts line and again, with no label, after the route line.
- **what the signature says**: each fact says what it is.
- **what the shot shows**: two dates in the same format, one for when the report was saved and one for when it was shared, and nothing tells a person which is which.
- **severity**: note

### U16
- **where**: 1280-2-shared-read.png and 400-2-shared-read.png, the reader opened from a Shared row (line 823).
- **what the signature says**: what opens belongs to its row, inside the bordered card whose border turns gold.
- **what the shot shows**: the gold border wraps only the row, and the reader below is a separate grey-bordered box. The reader has no close at its end, unlike `ReportCard` (line 1037), so a real report of any length ends far from its close.
- **severity**: note

### U17
- **where**: the withdraw plan, line 769.
- **what the signature says**: the plan shows what will happen.
- **what the shot shows**: the share plan says "written to the folder and pushed". The withdraw plan is pushed through the same `send` but does not say so.
- **severity**: note

### U18
- **where**: the shots folder `/a/ws/jgwill/Miadi/shelf-shares/.mia/shelf-shares-261111/shots/`.
- **what the signature says**: walk at 400 px every screen a person reaches.
- **what the shot shows**: several screens were never walked: the withdraw plan (half of ask (2) in jgwill/Miadi#1005), the plan for sharing with one person, the result line after an act, the empty Shared tab and "Only you read it now".
- **severity**: note

What a later change could break: the 400 px Shared tab fits one screen width with no horizontal overflow, and the share row's own fact "a circle, its members now and later" is the right wording for the circle case.

🌸: Until U1 and U2 are fixed, an owner can share a report without plainly seeing that people who join the circle later will read it too, and a shared report still shows the lock that means only its owner reads it.