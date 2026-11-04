🧠: Model class: Opus 5.5 (claude-opus-5-5).

### U32
- **where**: every shot, all words and ids. Files: `/a/src/Miadi-18/app/chronicle/lib/theme.ts` (FONT_SANS, FONT_MONO), `/a/src/Miadi-18/app/layout.tsx`, `/a/src/Miadi-18/app/repositories/shared.tsx` (PAGE_STYLE).
- **signature**: words are set in Nunito, and ids, addresses, commands and counts in JetBrains Mono.
- **shot**: nothing in `app/` or `components/` loads either typeface (the layout loads only Inter, and PAGE_STYLE then replaces Inter with `'Nunito', system-ui`), so /missions, the seats and the unfold render in the host's fallback sans and mono.
- **severity**: cheap

### U33
- **where**: missions-1280, missions-400, seat-live-1280, seat-unfold-1280/400. The word "received"/"cited" at the start of each seat, and the ShieldAlert line in the unfold. File: `/a/src/Miadi-18/components/tide/open-in-tide.tsx` lines 185 and 225.
- **signature**: gold marks only what a person acts on or what is open, and gold text that opens nothing is a defect (U18), but the seat-row clause still asks for "how it belongs in gold mono", so the skill contradicts itself.
- **shot**: each seat has two golds, the inert word and the SquareTerminal button, which makes a gold word column on the left beside the gold action column on the right. The open unfold holds five golds (border, History, "received", ShieldAlert, Resume), so the bypass warning is in the colour of the act.
- **severity**: cheap

### U34
- **where**: missions-1280 and missions-400, the mono line under each mission title ("running (launched) began from a draft since … authorized by …95nnhl 0 returns team T3"). File: `/a/src/Miadi-18/app/chronicle/components/MissionRow.tsx` (META).
- **signature**: a row reads at a glance and holds its shape at 400 px.
- **shot**: the facts run together with an 8 px gap and no separator, so "0 returns team T3" reads as one phrase, and "team T3" is the only fact in full white. At 400 px the line breaks into three to five uneven rows: PHASE 1's metadata is taller than its title, and miadi-chronicle://553 sits alone on its own line, as it already does at 1280.
- **severity**: cheap

### U35
- **where**: missions-1280, the "its approval page … 17d0ce6c" row. "its page in SwarmClaw" has the same shape. File: MissionRow.tsx lines 171–183.
- **signature**: every row in a card is ROW: kind or state, then identity, then 34 px actions at the right edge so the action column lines up (U19).
- **shot**: this row puts the ArrowUpRight action in the kind slot on the left and sets its words in gold sans at 12.5 px where its siblings are mono at 11 px. It ends with the faint id where every other row has its button, so the action column breaks on this row.
- **severity**: cheap

### U36
- **where**: seat-unfold-1280 and seat-unfold-400, the gold-outlined History button at the right of the open seat. File: open-in-tide.tsx lines 190–199.
- **signature**: one meaning per icon on a surface, and History means "resume a session that does not run" (U16).
- **shot**: with the plan open, the button keeps the History glyph in gold, yet it now closes the plan. The card shows two controls that look like resume (History and ▶ Resume) next to an X that also closes, and one of the two only closes.
- **severity**: cheap

### U37
- **where**: tide-full-arrival-1280 and tide-pill-1280, the "⎿ 2 tool calls · Bash: …" lines. File: `/a/src/Miadi-18/components/tide/pane-inspector.tsx` line 94 (`.tide-dlg__tools`). Line 83 (`.tide-scrollback__meta`) has the same problem.
- **signature**: text reaches 4.5:1 against the surface it sits on, measured.
- **shot**: `#6c6c6c` on the scrollback's `#0a0a0a` is 3.8:1 at 11 px, on the first screen a person reaches from mission control. The entries line, `#555` on `#0a0a0a` at 2.7:1, is scrolled out of this shot.
- **severity**: cheap

### U38
- **where**: missions-1280, the "its approval page" row, the SwarmClaw link row and the selected "all" filter. Files: MissionRow.tsx lines 171 and 180, `/a/src/Miadi-18/app/missions/page.tsx` line 103.
- **signature**: a pressed control takes `miadi-press` and sets no background inline unless it is the filled confirm.
- **source**: both link rows spread ROW, which sets `background: #202020` inline, so the class's gold hover can never show on them. The selected filter also sets its gold background inline.
- **severity**: cheap

### U39
- **where**: not in these shots: a SwarmClaw mission's sessions, and a connector mission with no approval page. File: MissionRow.tsx lines 138–143 and 177.
- **signature**: every seat is ROW with its state at the left, and the glyph is never absent.
- **source**: a SwarmClaw session is drawn as a bordered chip (gold "how", the id, "· tmux") with no state and no action. A connector mission without an approval page is a bare faint id. Both are row shapes outside ROW.
- **severity**: cheap

### U40
- **where**: the shot set. tide-full-arrival and tide-pill exist at 1280 only.
- **signature**: walk it at 1280 and 400 wide.
- **shot**: there is no 400 px shot of the full-screen arrival Guillaume asked for, or of the missions menu, although the phone takes a different path (the sheet, the fixed `.tide-pop__panel`, the 38 px buttons). The phone arrival has not been judged.
- **severity**: cheap

### U9 (persists)
- **where**: missions-1280, missions-400, tide-pill-1280, the mission titles ("mino-2611010733-presession-b8a84839-…", "MIADI FACTORY — SINGLE APPROVAL-GATED … DO NOT begin execu…").
- **signature**: a mission's identity can be read at a glance.
- **shot**: the titles are still raw prompt names and all-caps prompt fragments. This is held as a data question for Guillaume.
- **severity**: cheap

### U10 (persists)
- **where**: missions-1280 and missions-400, the site nav.
- **signature**: dark ground first, and one meaning per icon on a surface.
- **shot**: a light bar sits above the dark page, and at 400 px it shows two Search icons and one faded icon. This is held as another surface.
- **severity**: cheap

### U41
- **where**: missions-1280, the four source filters ("all 57", "miadi-run 33"). File: page.tsx lines 97–108.
- **signature**: a count sits with its word, as in the pill (`Target` + `2`).
- **shot**: the count sits above the word's baseline like a superscript, and at 1280 each 375 px box keeps its content at the left with the rest of the box empty.
- **severity**: polish

### U42
- **where**: seat-unfold-400, "connector-261031-|0ab6e153" and "/workspace/repos/jgwill/miadi-|orchestration-kit/claude/miadi-|chronicle-episode-kit". Also tide-pill-1280, the note "mino-|2611010733-…".
- **signature**: a command shows one box per word, so nothing breaks at a hyphen (U20).
- **shot**: the flags now stay whole, but the path and the tmux name still break at their own hyphens, so "miadi-" at a line end reads as if the name were hyphenated across lines.
- **severity**: polish

### U43
- **where**: missions-400, "command …143-4fab-83e4-c88f30d859e8.v2". File: `/a/src/Miadi-18/app/chronicle/components/Reference.tsx` line 80.
- **signature**: an address is cut at its start so its identifying end shows (U26).
- **shot**: the same cut applied to a command hides its verb "miadi-run show", so the row shows "command" followed by part of an id.
- **severity**: polish

### U44
- **where**: tide-full-arrival-1280, bottom left: the "Enter" switch, then ↑ ↓ ↵. File: pane-inspector.tsx lines 1108–1120.
- **signature**: a setting is a switch, and CornerDownLeft is only the Enter key (U16).
- **shot**: the switch's only visible word is the name of the key two buttons to its right, so what it sets is written only in its title.
- **severity**: polish

### U45
- **where**: tide-pill-1280, the menu under ◎ 1. File: `/a/src/Miadi-18/components/tide/mission-badge.tsx` lines 60–71.
- **signature**: ArrowUpRight is "open elsewhere", and on /missions it opens a new tab.
- **shot**: "mission control, this session" carries ArrowUpRight but navigates in the same tab. The item's state line wraps and leaves "received" alone, with "·" and "," both used as separators in one line.
- **severity**: polish

### U46
- **where**: tide-full-arrival-1280, the bar: gold title, gold-outlined Minimize2, and the "T3 · Witness" and "◎ 1" pills. File: pane-inspector.tsx lines 40 and 44.
- **signature**: one accent per surface, and a colour outside the table triggers a gate warning.
- **shot**: on arrival in full screen the bar has two golds (title and the pressed toggle). The set pills use `#a9c4d8` on `#8fb0c814` with a `#8fb0c866` border, a blue that is neither a token nor a direction.
- **severity**: polish

### U47
- **where**: open-in-tide.tsx, SEAT_CSS lines 65–77.
- **signature**: every pressed control takes `className="miadi-press"` (U31), and this file is the reference build the skill tells authors to copy.
- **source**: the seat buttons use their own `.mseat-btn` copy of the hover, press, focus and reduced-motion rules, so a change to `.miadi-press` will not reach them, and anyone copying the reference build copies the duplicate too.
- **severity**: polish

### U48
- **where**: missions-1280 and missions-400, first mission: "authorized by …95nnhl". File: MissionRow.tsx line 86.
- **signature**: identity reads as a name, with the id shown faint.
- **shot**: one mission names its authorizer by the end of a node id while the missions below it say "Guillaume", so a person cannot tell who authorized it.
- **severity**: polish

### U49
- **where**: not in these shots: the room's Missions card, the "· done:" and "· next:" notes. File: MissionRow.tsx lines 156–157.
- **signature**: text reaches 4.5:1 against every surface.
- **source**: PALETTE.muted `#8a8a8a` on the card's `#242424` measures 4.496:1, just under the floor.
- **severity**: polish

I did not re-judge U13 and U15 because the brief did not include their text.

What a later change could break: seat and reference buttons share one right-edge 34 px column at 1280 and 400, and the bypass warning has its own ShieldAlert line directly above Resume.

🌸: If these are fixed, Guillaume can read each mission's state and its one action at a glance, on his phone as well as his desk, without having to be the one who points out what looks cheap.