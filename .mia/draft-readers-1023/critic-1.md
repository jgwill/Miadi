# The critic's first pass, as returned

`miadi-ui-critic`, one pass, 2026-11-15 at about 02:45 EST, on commit 88bcccc5 and the shots in `shots/`. Kept as it answered. 155,326 tokens, 39 tool uses.

🧠: The change does not meet the signature: 2 `breaks`, 12 `cheap`, 3 `polish`.

Shots: `/a/src/Miadi-18/.mia/draft-readers-1023/shots/`. Source read: `/a/src/Miadi-18/app/drafts/[id]/page.tsx` (below `page.tsx`) and `/a/src/Miadi-18/components/tide/drafts-card.tsx` (below `drafts-card.tsx`).

## Findings

### U1 · breaks · Approve starts nothing, and the reader is told an answer is being written
- **where**: `author-wide-5-decide.png` (plan line "Approve: an agent on this host reads your words and writes what the draft implies"), `author-wide-6-approved.png` ("None is started from here."), `author-wide-8-preview.png` ("Your question was taken, and an answer is being written."). `drafts-card.tsx:794-799, 811`, `page.tsx:121`.
- **signature**: the confirm shows what will happen before it happens, and the most consequential fact gets a line of its own.
- **shot**: the plan promises an agent that writes, the state after Approve says none is started, the reader's page says an answer is being written, and the approved row has no action and names no next step.
- **severity**: `breaks`. The reader waits on work nobody started, and the author cannot act on an approved question.

### U2 · breaks · The Show plan's count cannot be matched to the chips
- **where**: `author-wide-3-show-plan.png`, `author-phone-3-show-plan.png`, line "(1 address, 5 capabilities, 0 packages at most)". `drafts-card.tsx:723-724`.
- **signature**: what will happen is shown before it happens.
- **shot**: the five chips directly above the plan, and the same five on the reader's page, each carry the word "package", so "0 packages" reads as those five staying hidden while the reader sees all five, and nothing on screen is labelled a capability.
- **severity**: `breaks`. The author decides what another person sees from a count that reads as false.

### U3 · cheap · The row mark reads "1 judged"
- **where**: `author-wide-1-row.png`, row `t8-loomino-cockpit-2611130417`. `drafts-card.tsx:120-121, 321-334`.
- **signature**: a state is readable at a glance, and icons are 15 to 17 px.
- **shot**: the gold count sits about 8 px left of the faint schedule word "judged" and reads "1 judged", on a surface where a gate judges questions and the unfold says "The gate has not read it". The mark's icon is 14 px.
- **severity**: `cheap`. Colour separates the two and the unfold corrects it in one press.

### U4 · cheap · The reader's one act is the dimmest thing on the page
- **where**: `reader-wide-2-ask-plan.png`, `reader-wide-5-answered.png`, `reader-phone-5-answered.png`, row "Ask what this draft implies" / "Ask again, about the draft as it is now". `page.tsx:60, 332-351`.
- **signature**: gold marks what a person acts on, and in the seat row gold is the action (`components/tide/open-in-tide.tsx:196`).
- **shot**: the only act is a `#d0d0d0` icon button at the right edge, about 620 px from its sentence at 1280, with the same `MessageCircleQuestion` drawn twice in the row, a sentence that is not pressable, and no gold in the card until it is open.
- **severity**: `cheap`

### U5 · cheap · An answer older than the draft has no glyph
- **where**: `reader-wide-5-answered.png`, "about v5" under the wording and "v5" in The draft card. `page.tsx:323-326, 335`.
- **signature**: every state is a glyph, and `RefreshCw` is "changed since shown".
- **shot**: whether the answer still describes the draft is left to comparing two version numbers in two cards, and "Ask again, about the draft as it is now" is offered while both read v5.
- **severity**: `cheap`

### U6 · cheap · Three inks on the reader's page
- **where**: `reader-wide-1-view.png`, `reader-phone-1-view.png`, card "What it touches".
- **signature**: one accent per surface.
- **shot**: gold `#d4a843` (state glyph, Ask), `#fde047` (episode chip) and `#5eead4` (five chips) share one 720 px column, and the teal is what the eye meets first. The chip inks are `@miadi/reference-ui` tokens (`packages/reference-ui/src/reference-ui.css:33, 38`).
- **severity**: `cheap`

### U7 · cheap · The plans have no container and two closes
- **where**: `author-wide-3-show-plan.png`, `author-wide-5-decide.png`, `author-phone-5-decide.png`, `reader-wide-2-ask-plan.png`. `drafts-card.tsx:709, 801` (`borderTop: 0`), `704, 757, 789, 842`. `page.tsx:348, 372`.
- **signature**: the unfold opens under its row inside the same bordered card, the border turning gold.
- **shot**: on the author's side only the row's border turns gold, inside a draft card that is already gold, and the plan lies under it on `#1c1c1c` over `#1c1c1c` with no edge. Each new plan has two `X`, where Run, Ready and Withdraw in the same card keep their icon and have one.
- **severity**: `cheap`

### U8 · cheap · The "its page" row
- **where**: `author-wide-2-readers.png`, `author-phone-2-readers.png`, row "its page /drafts/67b359483b7d". `drafts-card.tsx:678-706`.
- **signature**: a row reads state, identity, actions, and an outbound row carries `ArrowUpRight` in its action column (U35).
- **shot**: the row sits in the "Shown to" list with the same faint `Eye` as a person, its gold path opens a new tab with no icon saying so, and the `UserRoundPlus` that adds a reader hangs on the link's row.
- **severity**: `cheap`

### U9 · cheap · One icon, several meanings
- **where**: `drafts-card.tsx:424` and `789` (`Scale`), `460-467` and `796, 810` (`ScrollText`), `657, 674, 728` (`EyeOff`), `147` and `551, 839` (`Ban`). `page.tsx:214` (`RefreshCw`).
- **signature**: one meaning per icon on a surface (U16).
- **shot**: `Scale` is the judged schedule and the decision on a question. `ScrollText` is "your words" in the run plan and the agent's wording that must not be those words. `EyeOff` is an act, a fact and an empty state. `Ban` is a withdrawn draft and a declined question. `RefreshCw` is the reload, where the table gives it "changed since shown".
- **severity**: `cheap`

### U10 · cheap · Stop showing runs on one press
- **where**: `author-wide-2-readers.png`, the `EyeOff` button on a person's row. `drafts-card.tsx:666-675`.
- **signature**: every consequential act unfolds its plan before it runs.
- **shot**: one press ends a named person's access, and what follows ("their link then opens nothing") is in `title` only, which a phone never shows, while showing the same person takes a four-line plan.
- **severity**: `cheap`. It is the direction that discloses less.

### U11 · cheap · Two-line chips at 400 px
- **where**: `reader-phone-1-view.png`, chips "ep 568 What each repository provides…", "@medicine-wheel/developer-repository-mapping", "@miadi/relational-git-repository-mapper". `page.tsx:75`.
- **signature**: nothing is cramped or ragged at 400 px.
- **shot**: two lines of 16 px leading fill a 34 px pill with no vertical padding and fully round ends, 1 px from each border.
- **severity**: `cheap`

### U12 · cheap · The signed-out row
- **where**: `reader-phone-0-signed-out.png`. `page.tsx:226-233`.
- **signature**: walk every screen a link takes a person to (U40).
- **shot**: "sign in" breaks into two lines beside a gold sentence on two more, and the row leads to `/me` with no return address although `/me` reads one (`/a/src/Miadi-18/app/me/page.tsx:37, 72`), so a reader who signs in lands away from the draft. No shot shows that screen.
- **severity**: `cheap`

### U13 · cheap · The walk misses the first screen
- **where**: the shot set.
- **signature**: walk at 1280 and 400 every screen a person reaches.
- **shot**: `reader-wide-1-view.png` is the same frame as `reader-wide-5-answered.png`, and `reader-phone-1-view.png` the same as `reader-phone-5-answered.png`, so no shot shows the page before a question with its plan closed. The ask plan has no 400 px shot. `author-phone-1-row.png` shows the faint `Eye 2`, not the gold waiting mark. Declined, withdrawn, "Nobody. Only you read this draft." and the error lines are unwalked. Author and reader are the same person in every shot.
- **severity**: `cheap`. U3 and U4 at 400 px are judged from source.

### U14 · cheap · The author's rows lose their facts at 400 px
- **where**: `author-phone-7-answered.png`, `author-phone-5-decide.png`. `drafts-card.tsx:136, 793`.
- **signature**: facts sit under their title in a faint line.
- **shot**: a waiting question shows no age and an answered one no time, and the author's copy of the wording carries no version, where the reader's has "wording about the draft, not its words · about v5".
- **severity**: `cheap`

### U15 · polish · The person select
- **where**: `author-phone-3-show-plan.png`. `drafts-card.tsx:130-135`.
- **signature**: `:focus-visible` is outlined.
- **shot**: focus is a 1 px border colour change (`outline: 0`), and at 400 px the select is 16 px beside 12.5 px facts.
- **severity**: `polish`

### U16 · polish · The notice after Show
- **where**: `author-wide-4-shown.png`, "…is shown to Miadi Factory. Give them its link."
- **signature**: the one thing to act on is obvious.
- **shot**: the notice names the next step at the top of the list, and the copy control is ten rows below.
- **severity**: `polish`

### U17 · polish · Small ones
- **where**: `author-wide-2-readers.png` ("since 9m ago"), `author-wide-3-show-plan.png` (red "Nothing is sent to them"), `reader-wide-4-not-shown.png` (title), `author-wide-8-preview.png` (preview line), `author-wide-6-approved.png` (fact line edge).
- **signature**: a warning is red beside its icon, and spacing is even.
- **shot**: "since" beside "ago" reads wrong. The delivery note is red while the privacy line above it is dim. The title "A session being prepared" stands over "No draft with this link is shown to you." The preview is marked by one dim line among facts. The post-approve fact starts 10 px left of the plan facts.
- **severity**: `polish`

## Good, and a later change could break it

No shot and no source path puts a draft's words on the reader's page. Every new control has an icon, a label for each state and `miadi-press`. Nothing overflows at 400 px. The pairs that looked close pass: `#959595` on `#202020` 5.4:1, on `#242424` 5.2:1, on `#1c1c1c` 5.7:1, `#d4a843` on `#202020` 7.4:1, `#ff7b72` on `#1c1c1c` 6.8:1.

Fix first: U1 and U2.

🌸: With U1 and U2 fixed, a reader stops waiting on an answer nobody started, and an author knows what a person will see before showing them the draft.
