🧠: 28 findings on `/research`: 6 `breaks`, 18 `cheap`, 4 `polish`. The UI gate fails until U1 to U6 are fixed. Line numbers refer to `/a/ws/jgwill/Miadi/879-read-research-artifact/app/research/page.tsx` unless another file is named. Findings marked "source" were read in code because no shot shows them.

## Breaks

### U1: Read on a folder shows nothing
- **where**: `wide-folder.png` and `phone-folder.png`, the first folder row "Ep060 vocabulary definition…" (miadi-chronicle://60), lines 412 and 437.
- **what the signature says**: An unfold opens under its row with one line per fact.
- **what the shot shows**: The row turns gold and shows an X, with 22 px of empty space beneath it and no text, file or message. The folder holds one visible file (AGENTS.md), the list needs two, the empty message needs zero, and the page never reads the API's `note`. Ep297 and ep337 hold one visible file too, so they should open blank the same way.
- **severity**: `breaks`

### U2: Read the report lands on a file list
- **where**: `wide-reading.png` and `phone-reading.png`, Contribution Map card, lines 412 to 428.
- **what the signature says**: Nothing about reading, but the button's own label promises "Read the report, 29 min".
- **what the shot shows**: The press shows a hash line and then the start of a 13-row file list, with no line of the report on either screen. By row pitch, the text starts about 200 px below the fold at 1280 and 460 px at 400. The page does not scroll to it, and it then scrolls inside its own 72vh box.
- **severity**: `breaks`

### U3: Stopped records disappear from view
- **where**: `wide-threads.png` and `phone-threads.png`, filter row and thread rows, lines 592, 612 to 616 and 838.
- **what the signature says**: Every state is a glyph, and failed is `CircleX` in `--mw-south-ink`.
- **what the shot shows**: All 81, Waiting 9, Open 32 and Done 35 leave 5 records unaccounted for. Those 5 can only be `stopped`, and they have no filter and no count in any row. A thread holding one stopped and one open record shows green.
- **severity**: `breaks`

### U4: The live glyph marks things that are not running
- **where**: `wide-threads.png` and `phone-threads.png`, the green rings on "Contribution Map: four-review pilot" and "Video 0iKyoMU5jDs", line 58, `/a/ws/jgwill/Miadi/879-read-research-artifact/lib/research.ts` lines 260 and 382.
- **what the signature says**: `CircleDot` in `#6cc28a` means running, live.
- **what the shot shows**: 5 of the first 10 rows carry it, yet a shelf folder and a source record are always `open`, so it appears where nothing runs. "as saved" in `wide-reading.png` reuses the same green.
- **severity**: `breaks`

### U5: A person approves without being able to read the result
- **where**: `wide-decision-open.png`, the `result` line under "Bounded #925…", line 309.
- **what the signature says**: What will happen is shown before it happens, and the most consequential fact gets its own line.
- **what the shot shows**: `result` is raw JSON cut at 700 characters mid-hash (`"git_sha":"b84…`) with no control to see the rest. The page does not render `approval_url` either, so the run's outputs cannot be read from here.
- **severity**: `breaks`

### U6: Two statements of what Approve does disagree
- **where**: `wide-decision-open.png`, the top line of the unfold and the line above the gold Approve, lines 68 and 292.
- **what the signature says**: The confirm shows what will happen, `Play` means start, run or resume, and gold marks what a person acts on.
- **what the shot shows**: A gold `Play` that is not a control sits beside "Approving records the session ending. No pane is closed." The line above the confirm then says "It runs as asked." This wording applies to 6 of the 10 rows in `wide-decisions.png`.
- **severity**: `breaks`

## Cheap

### U7: Most of the shelf is unread slugs
- **where**: `wide-shelf.png` and `phone-folder.png`, "Inquiry folders with no owner recorded 33", tab "Shelf 2", "10,487 words saved", line 685, `/a/ws/jgwill/Miadi/879-read-research-artifact/lib/research.ts` line 432.
- **what the signature says**: A row reads state, identity, actions.
- **what the shot shows**: Each row is a folder icon and a slug, with no state, date, size or opening line. Rows sort by name, so the lowest episode numbers fill the 8 shown. At 400 titles cut to "Ep060 vocabulary definiti…", and the tab count and word total leave out all 33.
- **severity**: `cheap`

### U8: The first card opens on a mission id
- **where**: `wide-shelf.png` and `phone-shelf.png`, Contribution Map paragraph, `/a/ws/jgwill/Miadi/879-read-research-artifact/lib/research-digest.ts` lines 51 to 58.
- **what the signature says**: Ids show their first 8 characters, and the whole id lives in `title`.
- **what the shot shows**: The paragraph carries `runrequest:a89d1522-b36e-4434-8ac8-0d75495803b2` broken over two lines and says "Rendered from contribution-map.json". It says nothing about what the report found.
- **severity**: `cheap`

### U9: The folder action column does not line up
- **where**: `wide-shelf.png` and `phone-folder.png`, lines 691 to 695.
- **what the signature says**: Row actions sit at the right edge so the action column lines up.
- **what the shot shows**: At x≈1139 some rows hold `ArrowUpRight` and others hold `BookOpen`, and the episode number jumps 42 px between rows. The file rows at line 421 keep a spacer and do line up.
- **severity**: `cheap`

### U10: Gold is everywhere, so nothing reads as first
- **where**: `wide-shelf.png`, the heading icon, card actions and folder rows.
- **what the signature says**: One accent per surface, marking what a person acts on or what is open, never decoration.
- **what the shot shows**: The screen holds more than 30 gold marks, including a heading icon that opens nothing. Read has the same weight as Copy.
- **severity**: `cheap`

### U11: The "Inside" outline looks navigable and goes nowhere
- **where**: `wide-shelf.png` and `phone-shelf.png`, "› Creative › Research › Stewardship › Engineering", lines 651 to 656.
- **what the signature says**: One meaning per icon on a surface, and 3:1 for icons.
- **what the shot shows**: `ChevronRight` opens rows elsewhere on the page but is an inert bullet here. `#5f5f5f` on `#242424` measures 2.43:1, and the list shows 4 of 18 sections.
- **severity**: `cheap`

### U12: Counts and glyphs do not reconcile
- **where**: `wide-threads.png`, tabs, filters and gold "1 waiting", lines 613, 838 to 843, 880 and 895 to 899.
- **what the signature says**: One meaning per icon, gold text that opens nothing is a defect, and awaiting a decision is faint.
- **what the shot shows**: `CircleDashed` labels both "Decisions 11" and "Waiting 9", and `ListTree` labels both "Threads 21" and "All 81". Gold "1 waiting" opens a timeline with no route to a decision, and the wait may belong to a circle (`/a/ws/jgwill/Miadi/879-read-research-artifact/lib/research.ts` line 251).
- **severity**: `cheap`

### U13: Decision rows look identical and carry raw titles
- **where**: `wide-decisions.png` and `phone-decisions.png`, `/a/ws/jgwill/Miadi/879-read-research-artifact/lib/research.ts` lines 214 and 223.
- **what the signature says**: The most consequential fact gets its own line, and ids show 8 characters.
- **what the shot shows**: A "Run request" that executes a mission looks like a "Session ending" that records a note, apart from a faint 12 px word. Titles are the agent's text cut mid-word, such as `blocked_by_925` with a whole UUID and "MIADI FACTORY — PHASE 2".
- **severity**: `cheap`

### U14: The decision unfold repeats itself
- **where**: `wide-decision-open.png`, the detail list and chips, lines 54 and 305 to 314.
- **what the signature says**: One row per thing, never a chip line plus a second block repeating the same id, with ids in mono.
- **what the shot shows**: The row title returns as `reason`. Two ids appear whole in sans text and again as chips directly below. `complete_then_exit` is a raw value, and the session chip carries the fallback file glyph.
- **severity**: `cheap`

### U15: The thread unfold repeats itself
- **where**: `wide-thread-open.png`, `phone-thread-open.png` and `wide-threads.png`, line 189.
- **what the signature says**: One row per thing.
- **what the shot shows**: "Video 0iKyoMU5jDs" appears three times as a title and twice as a chip. "Approved, done" appears twice, beside a raw `2026-11-04T21:05:38.771Z` and a review URL that is not a link. `wide-threads.png` also has two rows titled "Video uqqTMx47SbY".
- **severity**: `cheap`

### U16: Reference chips hide which ones open
- **where**: `wide-thread-open.png` and `phone-thread-open.png`, the chip rows, lines 131 to 146.
- **what the signature says**: An address is gold only when it is the link, ids show 8 characters, and touch targets are 34 px or more.
- **what the shot shows**: Links and inert chips share `#d0d0d0`. `miadi-review:2df86bf3-…` misses the regex at line 140, so it opens nothing, shows the whole UUID and clips at the card edge at 400 with no ellipsis. Chips measure about 28 px tall.
- **severity**: `cheap`

### U17: One glyph has two meanings, and one episode is drawn two ways
- **where**: `wide-shelf.png`, the Jacqueline M. Quinless card and folder rows, `wide-thread-open.png` chips, lines 44, 135, 667, 672 and 692.
- **what the signature says**: One meaning per icon on a surface.
- **what the shot shows**: `Waypoints` is on both the miadi-chronicle://1002 link and the button beside it that does something else. `Video` marks both YouTube ids and record `263914f1`. "Ep060" repeats as `60`, while the card writes the full address.
- **severity**: `cheap`

### U18: Fact lines and filters are ragged at 400
- **where**: `phone-decisions.png`, `phone-threads.png` and the phone header, the `.miadi-facts` lines.
- **what the signature says**: A faint middle dot sits between facts.
- **what the shot shows**: Wrapped lines start with an orphan dot, as in "· read 4 Nov · 22:36 UTC". "Done 35" sits alone on a second line, and decision rows run four lines tall, so 6 fit per screen.
- **severity**: `cheap`

### U19: The phone label column squeezes the decision text
- **where**: `phone-decision-open.png`, the detail list, line 305.
- **what the signature says**: A change meets the 400 px measure.
- **what the shot shows**: Labels leave about 195 px for values, so `reason` runs a few words per line. The shot ends inside `reason`, with the confirm still off-screen.
- **severity**: `cheap`

### U20: The file list leads with the wrong things
- **where**: `wide-reading.png`, lines 417 to 421, `/a/ws/jgwill/Miadi/879-read-research-artifact/packages/connector/src/research-shelf.ts` line 62.
- **what the signature says**: An address is cut at its start so its identifying end shows, and ids show 8 characters.
- **what the shot shows**: AGENTS.md comes first and the `frozen/` rows show whole UUIDs. In source, the end cut at 400 would hide `.v17.json` versus `.v17.md`, and `.py`, `.html`, `.mp3` and `.pdf` rows get an empty action slot with no reason.
- **severity**: `cheap`

### U21: A card state has no glyph, and a plural is wrong
- **where**: `wide-shelf.png`, "not in an episode yet" and "1 sections", also in `wide-folder.png` and `phone-folder.png`, lines 662 and 669.
- **what the signature says**: The glyph is never absent.
- **what the shot shows**: The state is words alone, and the Jacqueline M. Quinless card reads "1 sections".
- **severity**: `cheap`

### U22: Consequential acts run on one press (source)
- **where**: No shot, lines 480 to 490 and 524.
- **what the signature says**: A consequential act unfolds its plan first, the confirm is filled gold with one verb, and working is a spinning `LoaderCircle`.
- **what the source shows**: "Link to this episode" copies a private folder into whatever number was typed and never shows that episode's title. "Run it again" runs an approved mission on one press. Neither is a filled confirm, and their loaders do not spin.
- **severity**: `cheap`

### U23: Press and focus styling is missing (source)
- **where**: No shot, lines 352, 721, 794 and 821.
- **what the signature says**: Every pressed control takes `miadi-press`, and focus is outlined.
- **what the source shows**: Both gold confirms and the "Save a report by hand" summary omit the class. The search input sets `outline: none` with no replacement.
- **severity**: `cheap`

### U24: Screen readers lose the thread state (source)
- **where**: No shot, lines 200 and 608.
- **what the signature says**: A state is never absent.
- **what the source shows**: The row's `aria-label` replaces its content and the glyph is `aria-hidden`. A screen reader hears "Open: Video uqqTMx47SbY" twice, with no state, count or date.
- **severity**: `cheap`

## Polish

### U25: Facts lose contrast on the hover wash
- **where**: `wide-decision-open.png`, `wide-thread-open.png` and `phone-decision-open.png`, the facts on the opened row.
- **what the signature says**: 4.5:1 against every surface.
- **what the shot shows**: `#959595` on the wash composite `#393428` measures 4.13:1.
- **severity**: `polish`

### U26: Research starts low on the phone
- **where**: `phone-shelf.png`, everything above the first card.
- **what the signature says**: Nothing about this.
- **what the shot shows**: The first card starts at about y=325 of 860, and the same sentence repeats on every tab.
- **severity**: `polish`

### U27: Keyboard patterns and reduced motion are incomplete (source)
- **where**: No shot, lines 327, 714, 891 and 933.
- **what the signature says**: All motion is off under `prefers-reduced-motion`.
- **what the source shows**: Smooth scrolling and `animate-spin` ignore that setting. The tabs have no `tabpanel`, and neither tabs nor radios handle arrow keys.
- **severity**: `polish`

### U28: Small facts add noise
- **where**: `wide-shelf.png` and `wide-reading.png`, header and card meta line, lines 640 and 727.
- **what the signature says**: A line of facts in faint mono, with a middle dot between facts.
- **what the shot shows**: "report private" is identical on both cards, "read 4 Nov · 22:35 UTC" does not say what was read, and spacing after the dot in "as saved 5fa329e5 ·" is uneven. In source, opening the right-hand card would leave an empty half beside the left one.
- **severity**: `polish`

## Not judged
- **No shot:** the rendered report text, the link-to-episode panel, "Save a report by hand", search results and the signed-out state. The rendered report matters most, because reading is what this page is for.
- **Not counted:** whatever the `N` dev badge covers, since it is not part of the page.

## What must hold
The tab bar, the gold-border unfold and the 400 px width with no horizontal overflow in these shots should survive the fixes.

## Is the shelf interesting?
No. It is a tidy index, not a shelf a person would browse.

It does improve on the before state, which opened on an approval queue with the reports reduced to a count. With real data, though, a person now meets two grey cards and then rows of slugs.

- **The cards:** only the Jacqueline M. Quinless card says what its report is about. No card shows who delivered the report, what it answers or what awaits on it, even though Contribution Map has a pending decision and a 6-record thread. `via` and `refs` are computed and never shown.
- **The richest material:** it sits behind the slugs and is left out of every count. Examples:
  - miadi-chronicle://300 holds `field-alignment.md` and `SOURCE-LEDGER.md`.
  - miadi-chronicle://332 holds `faculty-targeting.md`.
  - miadi-chronicle://323 is the inquiry named "an empty answer is not an empty world".
  - miadi-chronicle://298 holds narration audio the reader cannot open.
- **The look:** nothing visually separates a 29-minute report from a folder that holds only AGENTS.md.

The most important fix for interest is U7, and the most important fixes for trust are U1 and U2, because pressing Read must show the thing being read.

🌸: Once these are fixed, a person who presses Read sees the report, and a stopped record stays visible to the person who has to act on it.