# Marks from the terminal: what to revise

Observed 2026-10-21 while Guillaume and Mia marked the last reply of
`mino-261020-witness-scratchpad` (`%148`): Guillaume from `miadi-chronicle`
0.12.3 in pane 2 of `ann-mino-261020-witness-scratchpad-2610210540` and from
`/tide`, Mia from a second `miadi-chronicle` signed with her person token
(`ann-mia-marks-2610210600`). Four marks, all `author_basis: signed`, on
`~/.local/state/plannotator-tmux-review/web/20261021-094738-36505d/261021-054738--148/reply.md`.
Nothing delivered yet.

| code | surface | what we saw | revision |
|---|---|---|---|
| U1 | chronicle-tui | A mark covers a whole block. Block 2 is one List of three bullets, so a mark meant for the `teams/README.md` line quotes all three. `/tide` has "use selected words"; the TUI has nothing like it. | Pick a line or words inside a block, or make each list item its own block. |
| U2 | annotate quote | The quote joins the bullets into one line (`- … - … - …`). | Keep the block's line breaks in the quote. |
| U3 | chronicle-tui, `/tide` | The sessions list and the `/tide` header name `%148` `bash`; the marks window names it `claude`. The first two read tmux's pane command, which is the shell Claude runs under. | Name the agent the way the marks window does. |
| U4 | chronicle-tui | The mark input is one line and Enter sends it, so two points became two marks. | Accept a line break (Shift+Enter or a paste), as a ceremony turn does. |
| U5 | `/tide` | The conversation view gives no sign that a reply has marks; they show only after the annotation (pen) button. | A small red dot on that button when the reply carries marks. |
| U6 | chronicle-tui | Marks on block 4 show `block ?` though the route returns `block: 4`. `loadMarks` (`packages/chronicle-tui/src/marks.ts:95`) drops `block`, and `marks.ts:153` finds the block by the quote's first 80 characters; the stored quote has its backticks removed (`into miadisabelle/…`), the block text keeps them (``into `miadisabelle/…``). | Use the `block` the route returns. |
| U7 | `/api/tide/annotate/export` | The review a delivery pastes names no author: "Annotation 1 … 4" read as one voice, though the marks route returns `author_name` for each. The agent cannot tell Guillaume's marks from Mia's. Guillaume saw the same in `/tide`'s review panel: "it's not obvious who actually passed the mark" (shots 06, 07). | Put the author beside each annotation in the export (`## Annotation 4 (lines 9–10) · Mia`), so the agent knows whose word each mark is. |
| U8 | chronicle-tui | Pane 2's marks window kept "2 marks" after Guillaume (`/tide`) and Mia (second TUI) added three more; only `D` showed 5. | Read the marks again while the window is open, as the circles view does every 10 s. |
| U9 | delivery into Claude Code | The delivered review lands in `%148` as `[Pasted text #3 +22 lines]`: the person at that pane sees no word of it before pressing Enter. | Say in the TUI and `/tide` that Claude Code folds the paste, and how to read it there ("paste again to expand"). |
| U10 | chronicle-tui | Deliver pasted the review and did not send it. Guillaume expects a delivery to press Enter. The route already does it with `submit: true` for a reader holding `tide_submit` (`app/api/tide/annotate/deliver/route.ts:67`), and `/tide` offers "press Enter after paste", checked (shot 04). The TUI always sends `submit: false` (`packages/chronicle-tui/src/marks.ts:134`), and its README still calls Enter "not built yet". | Deliver with Enter for a reader who holds `tide_submit`, as `/tide` does; keep the guard refusals (`COMPOSING`, `BUSY`). |
| U11 | chronicle-tui | The delivery preview showed Annotation 1 of 5; the other four were out of view (shot 05). | Show every annotation before `y`, scrolling when the window is shorter. |
| U12 | `/tide` | Reloading `/tide?mux=tmux&session=mino-261020-witness-scratchpad&pane=%25148` did not come back full screen. | Carry full screen in the URL, so a reload keeps it and the view can be bookmarked. |
| U13 | `/tide` | The annotation view shows the notes beside each block and, under them, the review that will be sent (callout 2, shot 06): the same discussion twice on one page. | Hide the review by default; one control shows "the marks that will be sent to the agent". |
| U14 | factory | The marks live in plannotator-tui's data dir, `~/.plannotator/clients/plannotator-tui/annotations/mia/…/annotations.json`, keyed by the OS user `mia` (not the Miadi person), and each delivered review in `~/.local/state/plannotator-tmux-review/<stamp>--148/review.md`. Both come with the factory: the `miadi-tide` deb (0.1.8 on gaia) installs `plannotator-tmux-review` and `plannotator-tui`, built from `runtime/plannotator-tui`, and its README names both folders. They sit in one OS user's home on the app's host, outside the Miadi data roots: `scripts/ops/miadi-data-backup.sh` names neither, the chronicle cannot see them, and no circle holds them (Q4). | Keep marks with the Miadi data the factory already owns, so a host installed from the deb backs them up, shows them in the episode or circle they belong to, and names the person rather than the OS user. |

Delivered 2026-10-21 09:17 EDT from pane 2 as Guillaume: 5 marks (4 Guillaume, 1 Mia). The TUI did not press Enter; Mia pressed it in `%148` through tmux at 09:20 EDT, on Guillaume's word that a delivery sends.

## Guillaume's question

**Q4** (shot 03): "Does that go into a Talking Circle when I am marking and discussing like that?"
Today, no. The marks are written to plannotator-tui's data dir in the OS user's home (U14); neither the mark route nor `packages/tide/src/annotate.ts` writes a ceremony or a circle turn. Guillaume (2026-10-21): this should be fully integrated in the Miadi Factory, not tied to an older way of working. U14 carries it.

## Screenshots

| shot | what it shows |
|---|---|
| `shots/01-tide-conversation-no-sign-of-marks.png` | `/tide` conversation view. Callout 1 points at the annotation (pen) button: nothing says the reply has marks (U5). |
| `shots/02-tide-annotate-block-2-notes.png` | `/tide` annotation view. Callouts 2 and 3: Guillaume's two notes beside block 2, each quoting only the block's first words (U1). |
| `shots/03-tide-annotate-q4-talking-circle.png` | Guillaume writing his block 4 note, with callout 4 asking Q4. |
| `shots/04-tide-annotate-two-authors.png` | Block 4 with Guillaume's note and Mia's, each named; "deliver 4 → %148" with "press Enter after paste" checked (U7, U10). |
| `shots/05-tui-deliver-preview.png` | The TUI's delivery preview: "pressing Enter is a separate act, not done here", one annotation of five in view (U10, U11). |
| `shots/06-tide-annotate-review-panel.png` | `/tide` annotation view. Callout 1: the notes beside the blocks. Callout 2: the review panel under them, shown by default (U13). |
| `shots/07-tide-review-annotation-without-author.png` | Callout 3: Annotation 4 in the review is Mia's, and nothing in it says so (U7). |

## Done

- **U14** (2026-10-21, jgwill/miadi-orchestration-kit#96): `miadi-config` 0.2.4 and `miadi-tide` 0.1.9 put each user's replies and marks in `$MIADI_DATA_DIR/tide/reviews/<user>/` and `annotations/<user>/`, inside the folders the daily backup carries; installed on gaia. The app unit sets the same two folders for `mia`. Mia's 94 marks on replies were copied with their paths and keys rewritten, each location checked against `plannotator-tui`; 6 marks on files outside the review folder are kept as they were. `~/.local/state/plannotator-tmux-review/` and `~/.plannotator/` are still in place.

## Q4 investigated: a round of marks and the talking circle (2026-10-28)

### How a marked session is tied to an episode today

- **F1** The marked reply's vessel (`source.json`) names the pane, the tmux session, the agent's pid, its folder and host. It names no agent session id and no episode. The session id can be found: the vessel's `agent_pid` is the binding line's `pid` (`%148`: pid 4026636, session `463bd806-…`).
- **F2** The binding line (`/src/_sessiondata/data/terminal_bindings.jsonl`, written by the kit's `claude/miadi-session-observability/hooks/claude_hooks/terminal_binding.sh`) gives a session an episode from `--add-dir`, then its folder, then `MIADI_CHRONICLE_PROD_EPISODE`, labelled `declared`. That variable is exported in every shell: 1,555 of 1,885 episode values are `declared` Episode 103, both sessions of this test among them. The app's episode sessions door drops `declared` (`app/chronicle/lib/episodeSessions.ts`), so Episode 103 lists 0 sessions. Other readers of the line have to do the same.
- **F3** Only `cwd` (322 lines) and `add-dir` (8) name an episode a session worked in. A seat session such as the witness scratchpad runs in its seat folder (`/a/src/_sessiondata/abd7ba82-…`) and touches several episodes, so it has none.
- **F4** A mission started by miadi-run carries its episode (`mission.json` `episode.ref`, copied into the binding line's `mission`).
- **F5** The session inventory (`~/workspace/.mino/session-inventory/`) has 217 records: 61 name an episode, 9 a circle, 11 a ceremony. Both sessions of this test have a record with no episode, and `463bd806`'s still carries its earlier tmux name.
- **F6** chronicle-tui guesses a session's episode from its pane's folder or a number in its name (`packages/chronicle-tui/src/sessions.ts:91`), and it knows the episode in focus when `m` is pressed.
- **F7** Each delivery is one line in the vessel's `deliveries.jsonl` (who, pane, Enter or not, count). Each episode has a main circle and a main ceremony held by the Factory (`GET /api/chronicle/episodes/{ref}/circle`, jgwill/Miadi#867), and a ceremony takes diary entries (`phase`, `entryType`, `content`, `tags`) from a seated person (`POST /api/ceremony/{id}/diary`).

### Proposed: a round lands in its episode's circle when it is closed

Marking and delivering stay outside the circle. The circle receives the round once, when it is closed.

- **A1** At fetch, the vessel records the agent session id (its `agent_pid` on the binding line) and an episode with its source, first found among: the session's mission, the line's `add-dir` or `cwd`, its inventory record, the episode in focus in chronicle-tui or `/tide`. Never `declared`.
- **A2** The rounds on one session's replies are one discussion: each vessel names the round before it.
- **A3** Closing is an act of its own, offered after a delivery in chronicle-tui and `/tide`. It shows what will be written, and `y` writes one diary entry in the episode's main ceremony: who marked and how many marks each, the session, whether Enter was pressed, and the round's address as a chip.
- **A4** A round with no episode asks for one when it is closed, and the person's choice is written back to the vessel.

Open: **D1** who writes the entry (the Factory seat, or the person closing it, seated); **D2** whether closing is its own act or happens on a delivery with Enter; **D3** the round's address (a reference-ui scheme). **R1** the binding line's `declared` label reads as the session's own episode; renaming it in the hook changes what `episodeSessions.ts` filters.
