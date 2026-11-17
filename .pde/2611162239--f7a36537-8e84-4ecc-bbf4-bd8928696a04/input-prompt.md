# T8 session prompt — Tide cockpit UI: progress at the bottom, navigable history

**Session:** t8-tide-cockpit-ui-261116 (Guillaume's direction, 2026-11-16)

Guillaume's words: "On top of the screen we see the progress, but we can't navigate the actual history of the agent. It would be important to be capable of navigating, and that progress would be on the bottom."

Observed in the live cockpit (pane %195, read-only): the "Session state" region (state, "doing", start time) sits above the black transcript box. No progress bar exists; the Panes-list gauge numbers and the pane-count bar are not progress and stay as they are. While Working the frame shows no "waits on" and no "last question". History is reachable only by scrolling once content overflows: no search, no turn list, no jump, no back to top/bottom. The only FIND box searches the Panes list. In collapsed mode a tool-call group shows only its first tool's name. "View and copy" has dialogue/screen and a "tool inputs and results" toggle; "open the session as text" is the only full-history route, a snapshot in a new tab.

Builds on jgwill/Miadi#1031 (verbatim output, transcript retried at start, refresh that names a fault, frame above the conversation, 32,000-char cap; Guillaume approved Q1 fault wording, Q2 frame names "waits on", "last question", "last asked", "why", "Answered, waits for you", Q3 keep 32,000).

## Three changes
1. Progress goes to the bottom of the pane, near the message area.
2. The agent's history becomes navigable inside the pane: turn list, jump to a turn or a time, search within the transcript, back to top/bottom.
3. The frame says what the agent waits on: check the Q2 fields; wire them in if they were meant to be there, or say where that information lives.

## Keep
Fault-naming refresh, verbatim output, transcript retried at start, the 32,000 cap, the Panes gauge numbers, the pane-count bar.

## Small enhancements for Iggy (take the small safe ones, say which were left)
1. Tool-call group line shows every tool name, still collapsed.
2. Follow the latest while a session works, or offer jump-to-bottom.
3. The session's first message is visible in the pane (this morning the prefilled first prompt never appeared).
4. Turn times in the collapsed view.

## How to verify
Open a long session cold and reach an early turn by navigation alone. While a session works, progress is visible at the bottom. The frame shows what the agent waits for, or why it cannot.

## How to work
Tests first. Stop and ask on a name or behaviour beyond the brief. Report per change: files, commits, verification, what is open. Open an issue if the workflow needs one. Do not touch other sessions' work.
