🧠: Of the 18 first-pass findings, 16 are resolved, 2 are still open (U10 weakens, U18 note) and none was left by choice. The change introduces 7 new findings, 3 weakens and 4 notes, with no `breaks`.

## First-pass status

- **U1 resolved.** The plan is now one icon-led line per fact (1280-4, 400-4, 1280-5). Later readers has its own `UserPlus` line and "pushed" has its own line. All lines are the same textDim, so none leads, which is not worth a finding.
- **U2 resolved.** The Lock is gone from a shared card. It reads a `Share2` glyph plus "shared with N", and the plain Lock stays only for no shares. See U19 for the count.
- **U3 resolved.** The left slot is `Users` or `UserRound` by route (1280-1, 400-1).
- **U4 resolved.** The owner is named once per row.
- **U5 resolved** for the miss named: "shared with N" no longer uses `Users`. The `Share2` reuse is U22.
- **U6 resolved.** `Undo2` is gone from withdraw. Its replacement has its own problem, U20.
- **U7 resolved.** One Share is on screen while a plan is open (1280-4, 1280-5). The cost is U21.
- **U8 resolved.** The withdraw plan opens inside the share's own `li`, the row border turns gold, and the button becomes X with `aria-expanded` and "Keep the share" (1280-7, 400-7).
- **U9 resolved.** The padded, invisible-border panel is gone and share rows span the card's content width. The action column sits 4 px inside the card's (1141 vs 1145 at 1280), which is the signature's own row padding.
- **U10 still open, weakens.**
  - Fixed: Share stays on the select's row at 400, and the share row's facts are one line.
  - (a) The card's facts line at 400 still wraps to a second line that starts with a dot: "· an agent, through the connector" (400-3 to 400-8).
  - (b) Shared row 2 at 400 puts "· saved 11 Nov" alone on a line, leading dot included (400-1, 400-2).
  - (c) The select text is still cut mid-word at 400: "Share it with a circle or a pe", and "Episode 75 planning with Miette circle (4", which cuts the member count the plan then restates.
- **U11 resolved.** The select sits in the labelled box with a leading icon, 13.5 px textDim and 38 px, beside a 38 px Share (1280-3).
- **U12 resolved.** The grid is `grid-cols-2 sm:grid-cols-4`, 2×2 at 400 and four across at 1280, and the comment now matches. No shot between 640 and 700. By arithmetic it fits, about 147 px per tab against about 120 px of content.
- **U13 resolved.** The circle name is plain text. A 34 px `ArrowUpRight` with `miadi-press` opens it from the action column.
- **U14 resolved.** The empty state has a `Share2` glyph (1280-9, 400-9). At 400 the glyph is centred on three lines instead of the first, which is cosmetic.
- **U15 resolved.** The dates are labelled "shared" and "saved". See U23.
- **U16 resolved.** The gold border now wraps row, reader and "Close the report" (1280-2, 400-2). See U25.
- **U17 resolved.** The withdraw plan carries the "pushed" line.
- **U18 still open, note.** Now walked: the withdraw plan, the person plan, both results and the empty Shared tab. Still unwalked:
  - the zero-shares panel ("Only you read it now" with its Lock);
  - a failed act (the `TriangleAlert` status) and "Already shared";
  - a Shared row with more than one route;
  - the card header after the reload settles (U19).

## New findings

### U19
- **where**: 1280-6, 400-6, 1280-8 and 400-8, the card's first facts line against the share rows under it. `/a/ws/jgwill/Miadi/shelf-shares/app/research/page.tsx` lines 1027–1032 read `entry.shares`. The panel keeps its own list. The page reloads 1.5 s after an act (line 1533).
- **what the signature says**: a state glyph must be true (the U2 rule).
- **what the shot shows**: after sharing with Mia the header says "shared with 1" above two share rows. After withdrawing her it says "shared with 2" above one row.
- **severity**: weakens. The walk shoots about 0.5 s after the result, so no shot shows the header settled.

### U20
- **where**: 1280-3 and 1280-6, the `UserMinus` button at the right of the "Episode 572 Root Circle" share row, and the Withdraw confirm (lines 766, 768).
- **what the signature says**: one meaning per icon on a surface, and the glyph says what the act does.
- **what the shot shows**: a person-minus on a circle row reads as "remove a member", while the act ends that circle's reading of one report. The same glyph in the share plan's third line (line 674) means a member leaving. The label and plan say the right thing, the icon does not.
- **severity**: weakens. The plan opens first, so nobody withdraws by mistake.

### U21
- **where**: source only, line 793, the outlined Share button that unmounts while the plan is open.
- **what the signature says**: every control is reachable by keyboard and focus is never lost.
- **what the source shows**: pressing the focused Share removes it, so focus falls to the document and the plan's filled Share is not focused. A keyboard user tabs from the top of the page to confirm. Not walked with a keyboard.
- **severity**: weakens

### U22
- **where**: 1280-3, the Shared tab ("Shared 2") and the card's "shared with 1". `Share2` also marks the card action, the select's leading icon and the Share confirm.
- **what the signature says**: one meaning per icon on a surface.
- **what the shot shows**: one glyph and one word point in opposite directions on one screen. The tab is what others shared with this person, and the card is what this person shared out.
- **severity**: note

### U23
- **where**: 1280-1, the route line (lines 826–828). Row 2 reads "Through Episode 572 Root Circle, shared by Mino shared 11 Nov".
- **what the signature says**: facts in a facts line, separated by the dot.
- **what the shot shows**: the word "shared" twice in a row with no separator, because the route line is not a `miadi-facts` line. Row 1's "by Mia shared 11 Nov" reads as "Mia shared 11 Nov".
- **severity**: note

### U24
- **where**: 1280-7 and 400-7, the withdraw plan.
- **what the signature says**: the plan opens under its row inside the same bordered card, the border turning gold.
- **what the shot shows**: the Mia row and its plan are two separate gold-bordered boxes inside the card's gold border, with the top X and the book also gold. That makes three nested gold rings. The filled Withdraw still leads.
- **severity**: note

### U25
- **where**: 1280-2, the Shared list with row 2 open.
- **what the signature says**: actions sit at the right edge so the action column lines up.
- **what the shot shows**: the open row's X ends at about 1147, while the closed row's book button ends at about 1155. The open `li` pads 8 px.
- **severity**: note

Contrast, measured on the pairs that looked close, all pass:
- faint `#959595` on card `#242424` is 5.2:1;
- faint on row fill `#202020` is 5.4:1;
- textDim on `#202020` is 10.5:1;
- gold on `#242424` is 7.0:1.

The facts dot `#5f5f5f` is 2.4:1. It is decorative and the signature's own value.

No `breaks` are open.

What a later change could break: the route line wording ("Through <circle>, shared by <person>" and "Shared with you by <person>") answers the ask in one read, and the later-readers line of the circle plan stands alone.

🌸: A person can now see at a glance who can read a report and how it reached them, and the first thing to fix is the card header that briefly disagrees with the list under it.