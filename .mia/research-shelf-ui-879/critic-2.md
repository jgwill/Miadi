🧠: 31 findings on `/research` for jgwill/Miadi#879: 3 `breaks`, 23 `cheap`, 5 `polish`. U1 to U5 no longer break, U6 drops to `cheap`, and the UI gate still fails on three new findings, U29 to U31. All 25 shots were present, and I read each once while the walk was regenerating them. Line numbers refer to `/a/ws/jgwill/Miadi/879-read-research-artifact/app/research/page.tsx` unless another file is named. "Source" marks what was read in code or data because no shot shows it.

## Breaks

### U29: The reader says "as saved" and "uncommitted changes" about one file
- **where**: `wide-reading.png`, `phone-reading.png`, the facts line above the report, lines 494 to 498, `/a/ws/jgwill/Miadi/879-read-research-artifact/packages/connector/src/research-shelf.ts` line 115.
- **what the signature says**: A warning is `--mw-south-ink` beside its icon, and every state is a glyph.
- **what the shot shows**: `contribution-map.md · as saved · b957fbc0 · uncommitted changes` reads as a contradiction, because the red words come from a `git status` of the whole folder and nothing says which file changed.
- **severity**: `breaks`

### U30: A check shield marks a file nothing was compared against
- **where**: `wide-folder-thin.png`, `phone-folder-thin.png`, `AGENTS.md · 88fde96a`, line 494, `/a/ws/jgwill/Miadi/879-read-research-artifact/packages/connector/src/research-shelf.ts` line 173.
- **what the signature says**: One meaning per icon on a surface.
- **what the shot shows**: `ShieldCheck` means "matches what was saved" on a report and "no saved hash to compare" here, and this file also shows no commit. Source: this applies to every file except a report's own saved file.
- **severity**: `breaks`

### U31: The Quinless card hides the report's literature review
- **where**: `wide-shelf.png`, `phone-shelf-full.png`, "Inside Executive summary", "3,914 words · 17 min · 1 section", `/a/ws/jgwill/Miadi/879-read-research-artifact/lib/research-digest.ts` line 46.
- **what the signature says**: Nothing about this, but the digest's own header says everything is computed from the file.
- **what the shot shows**: The card reads as a one-section summary. Source: in the copy in Episode 1002 (miadi-chronicle://1002), a stray fence at line 59 of `/srv/miadi/episodes/miadi-chronicle/2026-10-29-episode-1002-jacqueline-m-quinless-decolonizing-data-relational-research-inquiry/inquiry/jacqueline-m-quinless-literature-influence-and-research-netw-261029-0e57d336-261b-4c26-9d3a-09e740937a3d/report.md` pairs with line 155. That removes `## Academic literature review` and its text from the headings, words and minutes.
- **severity**: `breaks`

## Cheap

### U6: The Decisions foot line still contradicts the confirm
- **where**: `wide-decisions.png`, the line under the list, line 1116.
- **what the signature says**: The confirm shows what will happen.
- **what the shot shows**: The foot says a decision "runs the request once", while 6 of the 11 rows only record a session ending, and Decline and Send back say "Nothing runs". The line beside the confirm is now correct, so a person is corrected before acting.
- **severity**: `cheap`

### U5: A long result falls back to raw JSON (source)
- **where**: No shot, lines 271 to 296, `/a/ws/jgwill/Miadi/879-read-research-artifact/lib/research.ts` line 148.
- **what the signature says**: What will happen is shown before it happens.
- **what the source shows**: A result over 4,000 characters is cut, fails to parse and renders as cut JSON. "Its approval page" is now a way out.
- **severity**: `cheap`

### U32: Read on a folder with several documents opens a list
- **where**: `wide-folder.png`, `phone-folder.png`, "@GitHub review the data structure…", line 485, `/a/ws/jgwill/Miadi/879-read-research-artifact/packages/connector/src/research-shelf.ts` line 126, `/a/ws/jgwill/Miadi/879-read-research-artifact/lib/research.ts` line 255.
- **what the signature says**: Nothing about this.
- **what the shot shows**: The card quotes one document, the press shows three file rows and no text, and no row is marked as the one quoted.
- **severity**: `cheap`

### U33: Folder facts count one document as if it were the folder
- **where**: `wide-shelf-full.png`, "20 files · 276 words", "5 files · 93 words", header "48,445 words", `/a/ws/jgwill/Miadi/879-read-research-artifact/lib/research.ts` lines 255 to 259.
- **what the signature says**: Nothing about this.
- **what the shot shows**: The words are the main document's only. Source: the 93-word folder in Episode 353 (miadi-chronicle://353) also holds `PREDICTION.md`, `GROUNDING.md` and `REFLECTION.md`.
- **severity**: `cheap`

### U34: Folder titles are raw prompts
- **where**: `wide-shelf.png`, `wide-folders-all.png`, "@GitHub review the data structure…", "@Academic @GitHub @Slack @Notion I want to explore…", "pi --session-id 3e9eeece", `/a/ws/jgwill/Miadi/879-read-research-artifact/lib/research-digest.ts` line 63.
- **what the signature says**: Nothing about this.
- **what the shot shows**: The first folder a person meets opens on an @-mention instruction, and a chat fragment or a command line stands where a name should be.
- **severity**: `cheap`

### U8: Openings describe the file, not what it found
- **where**: `wide-shelf.png`, `wide-folders-all.png`, `/a/ws/jgwill/Miadi/879-read-research-artifact/lib/research-digest.ts` lines 51 to 59.
- **what the signature says**: Ids show their first 8 characters.
- **what the shot shows**: The mission id is gone, but Contribution Map now opens on how to read its table. Folders open on "Parent vessel: /srv/miadi/…", "Inquiry vessel · woven to…" and "Author role: Scout…".
- **severity**: `cheap`

### U35: The first card leads with a raw value
- **where**: `wide-shelf.png`, `phone-shelf.png`, `claude-code-factory-run`, line 729.
- **what the signature says**: A line of facts is faint mono, with no rule for raw ids.
- **what the shot shows**: The first words on the page's first card are a slug, while the next card says "an agent, through the connector".
- **severity**: `cheap`

### U36: A report card and its thread disagree about state
- **where**: `wide-shelf.png` against `wide-threads.png`, lines 713 and 851 to 855, `/a/ws/jgwill/Miadi/879-read-research-artifact/lib/research.ts` line 399.
- **what the signature says**: Every state is a glyph.
- **what the shot shows**: The card says "1 decision waiting" and nothing about stopped records. The same thread's row says "3 stopped" in red and nothing about waiting.
- **severity**: `cheap`

### U37: "1 decision waiting" lands on the whole list
- **where**: `wide-shelf.png` to `wide-decisions.png`, lines 783 and 1103.
- **what the signature says**: Nothing about this.
- **what the shot shows**: Its label promises "Go to its 1 decision", but the press opens 11 closed rows with none marked. That the right row is first today comes only from its date.
- **severity**: `cheap`

### U12: Filter counts and the list count different things
- **where**: `wide-threads-stopped.png`, `phone-threads-stopped.png`, "Stopped 5" above 2 rows, lines 1022 and 1126.
- **what the signature says**: A line of facts is plain and readable, with no rule on units.
- **what the shot shows**: The filters count records and the list shows threads, with no visible word saying so. The duplicate icons from the first pass are gone.
- **severity**: `cheap`

### U38: A declined request draws as a failure (source)
- **where**: `wide-threads-stopped.png`, line 61, `/a/ws/jgwill/Miadi/879-read-research-artifact/packages/connector/src/request-state.ts` lines 187 and 217, `/a/ws/jgwill/Miadi/879-read-research-artifact/lib/research.ts` line 317.
- **what the signature says**: Failed is `CircleX` in `--mw-south-ink`, and cancelled is `Ban` in faint.
- **what the source shows**: A person's own decline, a failed run and a withdrawn handoff all get the red `CircleX`.
- **severity**: `cheap`

### U39: Decision rows have no state glyph
- **where**: `wide-decisions.png`, `phone-decisions.png`, the left icon, line 365.
- **what the signature says**: Awaiting a decision is `CircleDashed`, and the glyph is never absent.
- **what the shot shows**: The state slot holds a kind icon, and the source turns it into `CircleCheck` once decided, so one slot carries two meanings.
- **severity**: `cheap`

### U13: Decision titles are cut agent text, and the rows that start work come last
- **where**: `wide-decisions.png`, `phone-decisions.png`, `/a/ws/jgwill/Miadi/879-read-research-artifact/lib/research.ts` lines 286 and 487.
- **what the signature says**: The most consequential fact gets its own line.
- **what the shot shows**: Titles stop at "every dec…", "(heal…" and `blocked_by_925`. The four rows that start work sit last, below six that record a note, and only a gold icon separates them.
- **severity**: `cheap`

### U15: The thread unfold still repeats itself
- **where**: `wide-thread-open.png`, `phone-thread-open.png`, `wide-threads.png`, line 666.
- **what the signature says**: One row per thing.
- **what the shot shows**: The same chips (`263914f1`, `uqqTMx47SbY`, `2df86bf3`, `Miadi#925`, `Miadi#926`) recur record after record, and two "Video uqqTMx47SbY" rows have identical facts.
- **severity**: `cheap`

### U18: Fact lines wrap to an orphan dot at 400
- **where**: `phone-shelf.png`, `phone-decisions.png`, `phone-reading.png`, `phone-thread-open.png`, `/a/ws/jgwill/Miadi/879-read-research-artifact/app/globals.css` line 215.
- **what the signature says**: A faint middle dot sits between facts.
- **what the shot shows**: Wrapped lines start with a dot, as in "· 4 Nov" and "· an agent, through the connector". This adds a line to 5 of the 7 decision rows fully in view.
- **severity**: `cheap`

### U20: A text file is refused as not text, with the reason out of reach
- **where**: `wide-reading-files.png`, `phone-reading-files.png`, `tools/validate.py`, line 513, `/a/ws/jgwill/Miadi/879-read-research-artifact/packages/connector/src/episode-files.ts` lines 18 to 24.
- **what the signature says**: Refused is `CircleSlash`.
- **what the shot shows**: The glyph is now correct. Source: its only explanation is a hover `title` saying "Only text files open here", which a phone cannot show and which is untrue of a `.py` file.
- **severity**: `cheap`

### U22: The link plan does not name the episode and opens away from its row
- **where**: `wide-link-plan.png`, line 587.
- **what the signature says**: A plan opens under its row, and what will happen is shown before it happens.
- **what the shot shows**: The confirm now unfolds first, but it shows a number and asks the person to check it themselves. It also sits below the unrelated new-episode form rather than under the Link control.
- **severity**: `cheap`

### U40: Extra episodes cannot be reached
- **where**: `wide-shelf-full.png`, `wide-folder-thin.png`, "+1" and "+2", line 738.
- **what the signature says**: One row per thing, with actions at the right.
- **what the shot shows**: The count opens nothing, and the two chips stack, which makes those cards taller than their neighbours.
- **severity**: `cheap`

### U41: The section heading contradicts a card under it
- **where**: `wide-shelf.png`, "Inquiry folders, woven into episodes" and "not in an episode yet", lines 732 and 881.
- **what the signature says**: Nothing about this.
- **what the shot shows**: One of the first eight folders says the opposite of its heading.
- **severity**: `cheap`

### U42: The links a person checks before approving are small bare text
- **where**: `wide-decision-open.png`, `phone-decision-open.png`, "Reviewed implementation and synthetic/test evidence", lines 241, 285 and 670.
- **what the signature says**: An outbound row is wholly the link and takes `miadi-press`, with touch targets of 34 px or more.
- **what the shot shows**: These are about 20 px tall, have no press style, and at 400 the arrow drifts right and the hash drops to the next line.
- **severity**: `cheap`

### U43: Read is only a 34 px icon at the bottom of the card
- **where**: `wide-shelf.png`, `phone-shelf.png`, lines 771 and 792.
- **what the signature says**: Every action is an icon.
- **what the shot shows**: The icon is correct, but pressing the title does nothing. At 400, Read on Contribution Map sits at y≈699 of 860, below four other pressable rows.
- **severity**: `cheap`

### U44: Report tables are cut with no cue on the phone
- **where**: `phone-reading.png`, `wide-reading.png`, line 520.
- **what the signature says**: 400 px wide, no horizontal overflow.
- **what the shot shows**: At 400 the table cuts at "VID" and "http" with nothing showing it scrolls sideways. At 1280 review addresses wrap while about 257 px stays empty to the right of the column.
- **severity**: `cheap`

### U45: Thirty-three identical cards have no shape
- **where**: `wide-folders-all.png`, `phone-folders-all.png`, lines 885 to 886.
- **what the signature says**: Nothing about this.
- **what the shot shows**: A 7,768-word folder and a 93-word one have the same weight. Five folders carrying miadi-chronicle://311 are not grouped, and the phone list runs 6,930 px.
- **severity**: `cheap`

## Polish

### U10: Gold reads as texture on the full grid
- **where**: `wide-folders-all.png`, lines 736 and 828.
- **what the signature says**: One accent per surface, marking what a person acts on.
- **what the shot shows**: Copy and Link are now quiet, but every card still carries a gold address and a gold Read.
- **severity**: `polish`

### U28: Opening a card leaves half a row empty
- **where**: `wide-link-plan.png`, the Jacqueline M. Quinless card, lines 766 and 867.
- **what the signature says**: Nothing about this.
- **what the shot shows**: The remaining report card sits alone with an empty right half.
- **severity**: `polish`

### U27: Keyboard and expanded states are incomplete (source)
- **where**: No shot, lines 212, 405 to 419 and 501.
- **what the signature says**: A control that opens part of its row carries `aria-expanded`.
- **what the source shows**: "13 files" and "Show all" omit it, the "Show less" chevron does not turn, and the decision radios have no arrow keys.
- **severity**: `polish`

### U46: The Decisions tab is cramped at 400
- **where**: `phone-shelf.png`, "Decisions 11", line 1092.
- **what the signature says**: A change meets the 400 px measure.
- **what the shot shows**: About 3 to 5 px separates the content from the tab's border.
- **severity**: `polish`

### U47: "Approve" appears twice in a row
- **where**: `wide-decision-open.png`, lines 405 to 432.
- **what the signature says**: One meaning per icon on a surface.
- **what the shot shows**: The chosen radio and the filled confirm carry the same word and `Check`, 60 px apart.
- **severity**: `polish`

## Earlier breaks

| code | still breaks? | what the shots show now |
|---|---|---|
| U1 | No | `wide-folder-thin.png` opens Ep297's `AGENTS.md` and its text. |
| U2 | No | Read lands on the report's first line at both widths, with the file list folded behind "13 files". |
| U3 | No | 9 + 32 + 35 + 5 = 81, and Stopped has a filter, a red glyph and a red count. |
| U4 | No | Open is now a plain `Circle`, and "as saved" is no longer green. |
| U5 | No | The result shows as summary, tests, output links and blockers. See the `cheap` U5 above for results over 4,000 characters. |
| U6 | No | The line beside the confirm is now correct. See the `cheap` U6 above for the foot line. |

## Not judged
- **Rendered Quinless report:** this is the first thing to shoot. Source, unverified on screen: by CommonMark, lines 59 to 155 of that file should render as one code block, and lines 5, 73, 79 and 157 carry a literal `##` inside their text.
- **No shot:** search results, "Save a report by hand", the signed-out state, the phone link plan, and the phone confirm, which is off-screen in `phone-decision-open.png`.

## What must hold
Report cards on `#242424` over folders on `#1c1c1c`, one gold Read per card, red blockers above the confirm, and Read landing on the first line.

## Is the shelf interesting now?
Yes to look through, not yet to be drawn in. A person now sees 35 named things with dates, openings and a working read, which is a real shelf rather than an index of slugs.

Three things hold it back:
- **The strongest titles are hidden:** "Reachable is not the same word as done" (miadi-chronicle://324), "What must a platform say about itself so a stranger can use it" (miadi-chronicle://312) and "The seven research fields the film spans" (miadi-chronicle://300) sit behind "Show all 33". The top of the grid opens on @-mention prompts (U34, U8).
- **Nothing stands out:** every folder has the same shape, with no grouping by episode and no size difference a person can see at a glance (U33, U45).
- **The trust line undercuts the reading:** the first thing shown when reading is a contradiction or an unearned check (U29, U30), and the second report's card understates what it holds (U31).

Fix U29, U30 and U31 first because they fail the gate, then U34 and U8, which most affect whether a person wants to open something.

🌸: With U29 to U31 fixed, a person opening a report can tell what was checked, what was not, and how much the report holds.