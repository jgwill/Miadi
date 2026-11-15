# What I expected, what the critic found, what changed

jgwill/Miadi#1023, lane C, 2026-11-15. My expectations are `critic-expectation.md` (committed in 88bcccc5, before the pass). The first pass is `critic-1.md`, as returned. `E` codes are mine, `U` codes are the critic's.

## Which half each piece came from

| what | who saw it | what was done |
|---|---|---|
| E1, three accents on the reader's page | both (U6) | The chips that open are drawn in the page's gold. The package's own colours stay everywhere else. |
| E2, the eye means three things | mine, partly the critic's (U8 names the same eye on a person and on the page row) | The page row has a link's icon. The eye is a person the draft is shown to, and the Show confirm. |
| E3, the page row carries an action about people | both (U8) | Showing has its own row. The page row has Copy and the icon of a link that opens elsewhere. |
| E4, a request row reads as one run of words | mine alone | The state is a word before the name, in the faint ink. |
| E5, the author's unfold is long at 400 px | mine alone | Not changed. |
| E6, the reader's page does not name its author | mine alone | Not changed: Episode 548 (W5) keeps the name out unless the author chose it. |
| E7, the walk's reader and author are one person | both (U13, last sentence) | Not changeable tonight. Said in the mark. |
| U1, Approve starts nothing and the reader is told an answer is being written | the critic alone | An approval prepares the session of the agent that answers, the approved question carries it, the plan says the author starts it, and the reader's page says the answer is not written yet. |
| U2, the Show plan's count cannot be matched to the chips | the critic alone | The plan counts the chips above it: every one except paths, repositories and issues. |
| U3, the mark reads "1 judged" | the critic alone | The mark sits with the state, at the left. The walk measures its distance from the schedule's word. |
| U4, the reader's one act is the dimmest thing | the critic alone | The question is one pressable row with gold on it. |
| U5, an answer older than the draft has no glyph | the critic alone | A line with the "changed since shown" glyph, and "Ask again" says "as it is now" only then. |
| U7, no container and two closes | the critic alone | A row and its plan share one border that turns gold, and each plan has one close. |
| U9, one icon, several meanings | the critic alone | Gavel decides, MessageSquareText is the wording, Lock is what stays with the author, CircleSlash is declined, RotateCw reloads. |
| U10, Stop showing runs on one press | the critic alone | It unfolds what happens first. I had weighed it and chosen one press: the critic was right. |
| U11, U12, U14 to U17 | the critic alone | Chips hold two lines, the sign-in row is one line and comes back to the draft, rows keep their age at 400 px, the author's wording carries its version, the select has a focus outline, the notice names where the link is. |
| U13, the walk misses the first screen | the critic alone | The first screen, the 400 px plan, the gold mark at 400 px, declined, stale, approved and nobody are walked. |

## What I take from it

I had written "None is started from here" on the card myself and read it as a fact to state. The critic read the same line as the place where the feature stopped. Thirteen of its seventeen findings were on screens I had walked and believed done.

## The re-check

`critic-2.md`, on the sonnet class, as returned. It confirmed U1 and U2 resolved and left no finding rated `breaks`. Two stayed partly open and are left so: U13 (the reader's page for a withdrawn draft and the error lines are not walked) and U16 (after Show, the notice is far from the copy control).

It found four more, none of which I had expected:

| what | what was done |
|---|---|
| N1, the row "its agent" said "Not started" as fixed text | The author's read of a draft's readers carries the prepared session as its record stands (waiting, started under its name, withdrawn), and the row says that. A route test starts the record and reads the row's facts again. |
| N2, a fact broke inside itself at 400 px | A line of facts breaks between facts. The walk counts facts on two lines: 0. |
| N3, the age column moved between rows | A row with no action keeps the action column's width. The walk compares the right edge of every age. |
| N4, a toggle's name did not carry the words on it | Both rows are named by their visible words, then by what a press does. |

N1 is the same kind of defect as U1, one step further: a state I asserted in words instead of reading it. Both were found by the reader of the shots, not by their author.

## The last re-check, and where I stopped

`critic-3.md`, on the sonnet class, as returned: N1 to N4 resolved, no finding rated `breaks`, and three new ones. I stopped there, after three passes (397,182 tokens of critic in all), and left them named:

| what | what it needs |
|---|---|
| M1 (`cheap`), the agent's session name is cut at its end at 400 px, so the minute that tells a started session from a prepared one is lost, and `title` holds a sentence, not the name | `components/tide/drafts-card.tsx`, the link in the block `r.state === "approved" && r.agent`: cut the name at its start (`direction: rtl` with left-to-right marks, as the signature's address rule) and put the whole name in `title`. |
| M2 (`cheap`), `CircleCheck` beside "Started." while the same glyph means "answered" on the row below | The same block: another glyph for a session that was started and has not answered. |
| M3 (`polish`), a wrapped line of facts starts with its middle dot | `.draft-reader__facts > span` and `.tide-draft__facts--whole > span`: the dot comes from `.miadi-facts > * + *::before` in `app/globals.css`, which is shared by other pages, so the fix is a local rule that puts the dot after a fact instead of before the next. |

The UI gate passed on the files as they are (`ui-gate-20261115081446-e2d6e6`, 3 files with additions, 37 fresh shots). Jev's three looks (a state as words 0.56, an action without an icon 0.56 and 0.48) are answered by the three reports: none found a control without an icon or a state without a glyph on these surfaces.
