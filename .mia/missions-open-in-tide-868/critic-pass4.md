🧠: Model class: Opus 5.5 (claude-opus-5-5).

No finding is rated `breaks`. The cheap findings come first.

### U50
- **where**: tide-full-arrival-400, the whole body between the bar and the composer. File: `/a/src/Miadi-18/components/tide/pane-inspector.tsx` lines 962–1005.
- **what the signature says**: every state has a glyph, and "working" is `LoaderCircle` spinning.
- **what the shot shows**: the shot was taken 1.5 s after the title appeared, and it is still a black screen under the session name. The body draws nothing while `dialogue` is null and there is no error. "Still reading" and "this session is empty" look the same on the first screen of the arrival Guillaume asked for.
- **severity**: cheap

### U51
- **where**: tide-full-arrival-400, the fourth button in the bar. It shows a circular arrow where tide-pill-400 shows ⋯. File: pane-inspector.tsx lines 862 and 864.
- **what the signature says**: "working" is `LoaderCircle`, and each icon has one meaning on a surface (U16).
- **what the shot shows**: while the pane is being read, the ⋯ menu's button turns into a spinning `RotateCw`. That is the icon for "read the pane again" in the same menu (line 903), so the only sign of loading is an action icon spinning where the menu used to be. At 1280 the source spins two `RotateCw` side by side: the wide button and the menu label.
- **severity**: cheap

### U52
- **where**: tide-full-arrival-400 and tide-pill-400, the gold title "mino-2611010733-wit…". File: pane-inspector.tsx lines 32 and 171.
- **what the signature says**: an identity is cut at its start so the end that identifies it shows (U26).
- **what the shot shows**: on the phone width the title is cut at its end. It shows only the run prefix that every seat of that run shares, so a person cannot tell which seat they arrived in. The full name appears in neither the title nor the bar.
- **severity**: cheap

### U34 (persists in part)
- **where**: missions-1280 and missions-400, the facts under "PHASE 1 —…" and "MIADI FACTORY —…". Files: `/a/src/Miadi-18/app/chronicle/components/MissionRow.tsx` line 29, `/a/src/Miadi-18/app/globals.css` line 215.
- **what the signature says**: a line of facts keeps its shape at 400 px, and a ragged row at 400 px is cheap.
- **what the shot shows**: each separator is the next fact's own `::before`, so when a line breaks the dot moves to the start of the next line. At 1280, "· miadi-chronicle://553" sits alone on a second line. At 400, PHASE 1's facts take five lines, three of them start with "·", and the status itself breaks inside "delivered to a / session)". The facts are taller than the four-line title.
- **severity**: cheap

### U53
- **where**: not in these shots. The cockpit's two ⋯ menus, one tap from the arrival: the copy rows "⧉ pane", "⧉ session", "⧉ attach" with their flash "✓ copied", and "clear the text". Files: `/a/src/Miadi-18/components/tide/copy-chip.tsx` line 67, pane-inspector.tsx line 1163.
- **what the signature says**: a Unicode character used as an icon is a defect (U6), and so is a button whose only content is words. Every screen a person reaches gets walked.
- **what the source shows**: the copy chips draw `⧉` and `✓` as text characters, and "clear the text" is words alone.
- **severity**: cheap

### U54
- **where**: not in these shots. The refused and failed unfold, `/a/src/Miadi-18/components/tide/open-in-tide.tsx` line 254, and the "plan changed" line, line 204.
- **what the signature says**: a warning uses `--mw-south-ink` beside its icon and never the gold of the act (U33). "Failed" is `CircleX` in `#FF7B72`.
- **what the source shows**: `CircleSlash`, `TriangleAlert` and the `RefreshCw` notice all take `p.accent` gold, so a refusal is drawn in the colour of the button that asked for it.
- **severity**: cheap

### U39 (persists in part)
- **where**: MissionRow.tsx line 182, a connector mission with no approval page.
- **what the signature says**: every row in a card uses ROW.
- **what the source shows**: it is still a bare faint id outside ROW. The SwarmClaw half of U39 is fixed.
- **severity**: cheap

### U37 (persists, held)
- **where**: tide-full-arrival-1280, "⎿ 2 tool calls · Bash: …". In the source, the ⋯ menu's "show"/"copy" labels and the "TMUX COMMANDS" label (pane-inspector.tsx lines 69, 94, 126).
- **what the signature says**: text reaches 4.5:1 against every surface it sits on.
- **what the shot shows**: `#6c6c6c` on `#0a0a0a` measures 3.8:1. `#6c6c6c` on the menu's `#141414` measures 3.5:1. `#555` on `#0a0a0a` measures 2.7:1.
- **severity**: cheap

### U9 (persists, held)
- **where**: missions-1280, missions-400, tide-pill-1280/400, the mission titles.
- **what the signature says**: a mission's identity reads at a glance.
- **what the shot shows**: the titles are still raw prompt names and all-caps prompt fragments. At 1280 the menu cuts the title mid-UUID and drops "· v2".
- **severity**: cheap

### U10 (persists, held)
- **where**: missions-1280 and missions-400, the site nav.
- **what the signature says**: the ground is dark first, and each icon has one meaning.
- **what the shot shows**: a light bar sits above the dark page. At 400 it shows two Search icons and one faded icon.
- **severity**: cheap

### U46 (persists, held)
- **where**: tide-full-arrival-1280/400, tide-pill-1280/400.
- **what the signature says**: one accent per surface, and gold text that opens nothing is a defect (U18).
- **what the shot shows**: arrival shows three golds: the title, which opens nothing, the pressed Minimize2, and the pressed Enter switch at the bottom. The pills are `#a9c4d8`, a colour outside the table.
- **severity**: polish

### U55
- **where**: tide-full-arrival-400 and tide-pill-400, the "T3" and "◎ 1" pills. File: pane-inspector.tsx lines 43, 178–179.
- **what the signature says**: the pill is an icon and a count in a bar, and the bar's spacing and shapes stay even.
- **what the shot shows**: `.tide-inspector__tap` raises the pills to 38 px while `border-radius: 999px` keeps them round. "T3" becomes an upright 32 × 37 px oval between 38 px square buttons.
- **severity**: polish

### U45 (persists in part)
- **where**: tide-pill-1280 and tide-pill-400, the line "running · miadi-run ·" with "received" alone below it. File: `/a/src/Miadi-18/components/tide/mission-badge.tsx` line 64.
- **what the signature says**: each item in the menu leads with its glyph and reads as one line.
- **what the shot shows**: the item reuses `.tide-team__name`, whose `max-width: 26ch` (pane-inspector.tsx line 46) wraps the state line at 26 characters, even in the 344 px phone menu.
- **severity**: polish

### U56
- **where**: missions-1280, the seat rows next to the prompt, trace and approval rows of the same mission.
- **what the signature says**: every row has one shape, so its columns line up (U19).
- **what the shot shows**: the seat's word starts 5 px left of the reference's word (a 9 px dot against a 14 px icon). "received" is textDim `#d0d0d0` while "prompt", "trace" and "approval" are faint `#959595`, so the second column changes tone and position from row to row in one card.
- **severity**: polish

### U57
- **where**: tide-full-arrival-400, the composer: "Message mino-2611010733-" with the next line cut through its middle. File: pane-inspector.tsx lines 197 and 799.
- **what the signature says**: no text is clipped at 400 px.
- **what the shot shows**: the long placeholder is chosen by `(pointer: fine)`, not by width. A narrow window with a mouse gets it in a one-line 44 px box at 16 px, and the second line is cut.
- **severity**: polish

### U40 (persists in part)
- **where**: `/a/src/Miadi-18/.mia/missions-open-in-tide-868/walk-icons.mjs` line 11.
- **what the signature says**: walk at 400 px every screen a person reaches.
- **what the shot shows**: the 400 context has no `hasTouch` or `isMobile`, so `(pointer: fine)` matches and the 400 shots show a narrow desktop window. The phone's own branches are still unshot: the "Message…" placeholder and Enter not sending.
- **severity**: polish

### U41, U42, U44, U48, U49 (persist, held)
- **where**: U41 the filters on missions-1280 ("57" set above "all", content pushed to the left). U42 seat-unfold-400 and tide-pill-400 ("connector-261031-|0ab6e153", "miadi-|orchestration-kit", "mino-2611010733-|witness"). U44 tide-full-arrival, where the only visible word on the Enter switch is the key's name. U48 missions-1280 and 400, "authorized by …95nnhl". U49 MissionRow.tsx lines 158–159, `#8a8a8a` on `#242424` at 4.496:1.
- **what the signature says** and **what the shot shows**: unchanged from pass 3.
- **severity**: polish

I did not re-judge U13 and U15, because the brief did not include their text.

Two things are right, and a later change could break either: the unfold reads one fact per line, with the bypass on its own red ShieldAlert line and ChevronUp to close it, and seat and reference rows share one 34 px action column at both widths.

🌸: With these fixed, Guillaume arriving from mission control on his phone sees which seat he is in and that it is loading, instead of a black screen under half a name.