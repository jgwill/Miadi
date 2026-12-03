# Returning Tide — Master RISE Spec (stub)
<!-- Ref: jgwill/Miadi#1183; jgwill/Miadi#691; Episode 586 -->

**Version:** 0.1 (stub)
**Status:** Intention held. Nothing built.
**Issue:** jgwill/Miadi#1183
**Episode:** miadi-chronicle://586 (`2026-12-03-episode-586-returning-tide-the-factory-wakes-where-attention-last-rested`)
**Parent:** `rispecs/tide-runtime/15-agent-continuity.spec.md`
**Date:** 2026-12-03

---

## Core Creative Intent

A person turns the workstation back on and the sessions they were working in are the first ones
back, ready for their next message, in the order they last steered them. The other agents return
behind those, without delaying them. Guillaume, 2026-12-03:

> it’s gonna need to be able to look at what were the sessions that we worked on recently and due the restoration backward on which session was actually steered and Used so that we have the sessions restored and ready to work pretty quick.

## Current Reality (measured 2026-12-03 on gaia)

Sources: `journalctl --list-boots`, `~/.miadi/navigator/restore/hook-261203-085005.log`,
`~/.miadi/navigator/restore/agents-261203-085019.jsonl`.

| moment (EST) | what happened |
|---|---|
| 08:44:48 | boot |
| 08:50:05 | tmux-resurrect finished; its hook started `tide agents restore` |
| 08:50:21 to 09:06:59 | 68 drafts typed back, before any agent was relaunched (16 min 38 s) |
| 09:06:59 to 09:14:48 | 47 agents relaunched, 10 s apart |
| 09:14:48 | the session active last (`t8-cockpit-multi-comptes-minuit-2612030059`) relaunched, 30 min after boot |

The order is the snapshot's `updated_at` for each pane's agent (`agent_restore.py` line 283):
the most recently active that fit above the memory floor, started oldest first, so the last one
started is the one active last. Activity counts an agent working alone the same as a session a
person steered.

Signals of a person's steering exist, and the restore reads none of them:

| signal | where | says |
|---|---|---|
| prompt history | `~/.claude/history.jsonl` (`timestamp`, `project`, `sessionId`) | a person typed into this Claude session at this time |
| `prompt.submit` | `@miadi/hooks-core` events, sessiondata JSONL | a prompt reached a session, for every agent kind hooks-core adapts |
| binding line | `<sessiondata>/data/terminal_bindings.jsonl` | which session ran in which pane, its name and team |
| cockpit send | `app/api/tide/steer`, `@miadi/tide` `send` / `sendKeys` | a person answered a pane from the web or a phone |
| session reading | `@miadi/hooks-interpreter` (`sessions.ts`, `digest.ts`) | what a session was doing, its mission, what it waits on |

## Desired Outcome

- The first sessions back are the ones a person steered most recently, newest first, and each is
  at its prompt and resumed before the rest of the restore begins.
- The rest return behind them, as today.
- A session's unsent draft returns with its session, not before every relaunch.
- Every step of the restore log says why the session came back when it did: its rank, the time
  of its last steer, the signal that said so.
- `tide agents restore --dry-run --force` shows the order before anything happens.

## Structural Tension

The restore already brings every agent back, but in the order of machine activity, so the session
a person was working in can come back last. The person's own steering is recorded in at least four
places and none of them orders the return.

## Parts (to be specified in Episode 586)

| part | what it will hold | likely owner |
|---|---|---|
| Steering ledger | one read of "when did a person last steer this session", joined from the signals above, by session id | ironsilk, reading what hooks-core and the cockpit write |
| Return order | the first wave (which sessions, how many, how fast) and the order of the rest | ironsilk `agent_restore.py` |
| Drafts with their session | a draft typed when its own session returns | ironsilk `pane_drafts.py`, jgwill/Miadi#1156 |
| Reasons in the log | rank, last steer and its source on each step | ironsilk restore log, `@miadi/tide-contract` if the cockpit shows it |
| Seeing the return | the cockpit shows which sessions are back and which are coming | `app/tide`, `@miadi/tide` |

## Creative Advancement Scenario

**Creative Advancement Scenario**: Morning after a reboot
**Desired Outcome**: The session Guillaume answered last night at midnight is the first one ready.
**Current Reality**: 47 agents ran before the reboot. He steered three of them in the last evening.
**Natural Progression**: tmux restores. The restore reads the steering ledger, relaunches those
three first, newest first, types their drafts back, then returns the rest 10 s apart.
**Resolution**: Within a few minutes of tmux restoring, the three sessions are at their prompts.
The log says each came first because of its last steer, and from which signal.

## Open (for Episode 586)

- Which signals count as a person's steer, and which do not: an agent's own turns, a scheduled
  prompt (jgwill/Miadi#1181), another agent's `tide operator send`, a fork's first prompt.
- Whose attention orders the return when two accounts share one host (jgwill/Miadi#1163, #1171).
- The size of the first wave, and what "ready to work" is measured by.
- Whether the ledger lives in tide's state root or in sessiondata beside the binding line.
