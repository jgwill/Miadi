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
| U7 | `/api/tide/annotate/export` | The review a delivery pastes names no author: "Annotation 1 … 4" read as one voice, though the marks route returns `author_name` for each. The agent cannot tell Guillaume's marks from Mia's. | Put the author beside each annotation in the export. |
| U8 | chronicle-tui | Pane 2's marks window kept "2 marks" after Guillaume (`/tide`) and Mia (second TUI) added three more; only `D` showed 5. | Read the marks again while the window is open, as the circles view does every 10 s. |
| U9 | delivery into Claude Code | The delivered review lands in `%148` as `[Pasted text #3 +22 lines]`: the person at that pane sees no word of it before pressing Enter. | Say in the TUI and `/tide` that Claude Code folds the paste, and how to read it there ("paste again to expand"). |

Delivered 2026-10-21 09:17 EDT from pane 2 as Guillaume: 5 marks (4 Guillaume, 1 Mia), Enter not pressed.
