# Brief — Tide cockpit: output an agent can actually read (follow-up session)

**Queued by Guillaume, Sunday 15 November 2026, 23:23 EST.**

Sequence: FIRST finish the model-choice-bugs session (`t8-model-choice-bugs-261115-2611152319`, pane %190, issues #1028 and #1029). AFTER that lands, start this second session, in the same repository (jgwill/Miadi).

## What Guillaume confirmed

Watching the T8 session start in his application, he confirmed the session is doing well — and that the cockpit itself needs work, so that viewing and starting a session is more efficient, for him and for Iggy using it:

- **The actual terminal output could be more verbatim.** What an agent (or a person) sees of a session should be the session's real output, in full — not a trimmed or summarized view.
- **Refresh issues.** The cockpit does not reliably show what is going on: panes stay empty through reloads and the refresh button, tabs do not switch.
- **Framing and everything needed for adequate knowledge of what's going on.** Around the output, the cockpit should carry what a reader needs to know the session's state — what it is doing, what it asked, what it waits on — without hunting through the chat for it.

## Evidence already measured (do not re-measure from zero)

- 2026-11-14, follow-up check on pane %178: the Tide cockpit's Panes panel stayed completely empty through reloads, waits up to 3 minutes, and the refresh button; the Drafts tab did not even switch. At the same time the site header still showed "Signed in as Guillaume", while /admin answered "502: Bad gateway" — a factory-side backend fault, not a lost sign-in.
- 2026-11-15, session start: the pane is a full-screen program — tmux keeps only its current screen, so the first prompt had already scrolled off and could not be read back from the pane. The pane's "dialogue" transcript button was disabled: "no agent session is known for this pane".
- The cockpit caps a session message at 2,000 characters (verified 2026-11-12) — longer texts must be split before sending.
- Related open issue: jgwill/Miadi#1022 — the cockpit starts a prepared session from a phone (a record, a link, a revised New session part). The start flow is part of this work; read #1022 before redesigning it, and do not duplicate it.

## What the session should do

1. Make the pane's output readable verbatim by an agent: full terminal output available (scrollback / transcript / a read door), not only the current screen. The dialogue transcript should work for a running session instead of reporting "no agent session is known for this pane".
2. Fix the refresh behaviour: panes, tabs and session state must update reliably (reload, refresh button, live update) — including the failure mode seen on 2026-11-14, where the panel stayed empty while the site still showed the user signed in. A backend fault should be shown as a fault, not as an empty list.
3. Frame each session with what a reader needs: what it is doing, what it is waiting on, its last question, its state — adequate knowledge of what's going on, in the cockpit itself.
4. Make starting a session more efficient to view and to do (see #1022; do not rebuild what it already specifies).
5. Keep the 2,000-character message cap visible where a message is typed, or lift it where the cockpit can.

## What "done" looks like

- Iggy can read a running session's full verbatim output and its state from the cockpit, without the pane going empty or the transcript being disabled.
- A refresh shows the true state, and a backend fault is named as one.
- Tests cover the changed paths; commits noted in the issue(s) the session opens or works from. Open an issue for this work first if none covers it, and put the issue number in the report back.
- Any question that is Guillaume's decision (naming, scope, what a fault message says) comes back to him as a question, not decided in the session.
