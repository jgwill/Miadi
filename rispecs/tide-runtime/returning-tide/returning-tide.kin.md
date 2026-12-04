# Returning Tide — Relational Position

> Companion to `SPEC.md`. It records what this capability came from, what it relies on, what
> relies on it, what walks beside it, and who holds its open decisions.

## Came from

| relative | where | what it gave |
|---|---|---|
| the reboot of 2026-12-03 | `~/.miadi/navigator/restore/hook-261203-085005.log` on gaia | the measured order and its 30 minutes |
| Guillaume's request, 2026-12-03 | jgwill/Miadi#1183 | the intention: restore backward from the sessions steered and used |
| Agent continuity | `../15-agent-continuity.spec.md`, jgwill/Miadi#691 | the restore this orders |

## Relies on

| relative | where | what for |
|---|---|---|
| tide runtime (`ironsilk`, `tide` CLI) | `runtime/tide-runtime/tide_runtime/agent_restore.py`, `steering.py`, `pane_agents.py`, `pane_drafts.py` | the restore, the last steer of each session, the agent in each pane, the drafts |
| the steering line | jgwill/miadi-orchestration-kit `claude/miadi-session-observability/hooks/claude_hooks/steering_ledger.sh`, plugin 0.1.61, kit#180 | `<sessiondata>/data/steering.jsonl`: one line per prompt, never its words. A change to its fields starts there. |
| `@miadi/hooks-core` | `packages/hooks-core` | `prompt.submit` across agent kinds (Phase 2) |
| `@miadi/hooks-interpreter` | `packages/hooks-interpreter` | reading a session: mission, state, what it waits on (`digest`, `activity`) |
| the binding line | `<sessiondata>/data/terminal_bindings.jsonl` | session id to pane |
| Claude Code prompt history | `~/.claude/history.jsonl` | when a prompt was typed into which session; it also holds the restore's briefings, which `steering.py` sets aside |

## Relied on by

| relative | what for |
|---|---|
| the tmux post-restore hook (jgwill/gaia#89) | runs `tide agents restore` |
| the `session-continuity` skill (jgwill/miadi-orchestration-kit) | the practice after a reboot |

## Walks beside

| relative | where | relation |
|---|---|---|
| `@miadi/tide`, `@miadi/tide-contract`, `/tide` cockpit | `packages/tide`, `packages/tide-contract`, `app/tide` | the cockpit's sends are steering, and the cockpit can show the return |
| restore drafts | jgwill/Miadi#1156 | its desired state is implemented on this branch: the newest draft per pane, the older ones dismissed, none waited on. It closes with the release that carries it. |
| session-return bootstrap map | jgwill/Miadi#858 | recovery of the whole factory |
| Session continuity | miadi-chronicle://579 | the practice told from a session that lived it |
| the Codex plan of 2026-11-30 | Codex session `261130-Tide-Design-interactive-session-restore`, rollout `~/.codex/sessions/2026/11/30/rollout-2026-11-30T13-44-37-01a22dc5-f456-72d2-8ce5-c5524de3d0a2.jsonl` on gaia | standing duties, the 60-minute briefing threshold, parked sessions and the Recovery view: `SPEC.md` § Phase 2 |

## Holds a decision

| decision | who holds it |
|---|---|
| what counts as a person's steer; the first wave's size | Guillaume, in Episode 586 (miadi-chronicle://586), circle miadi-circle://circle:1796308435299:cepahh |
| who answers for the `mail-watch` duty, and which other sessions become duties | Guillaume (`tide agents duty add`, `--accountable`) |
| shipping a new restore order to gaia | Guillaume, through the `miadi-tide` delivery (`RELEASE.md`) |
| a ruling on one session's place (restore, suspend, pin, close) | an administrator of the host in the Sessions cockpit, written in `~/.miadi/decisions/returning-tide-place.jsonl` beside the run; who is an administrator is D16 of `01-sessions-cockpit.spec.md`, held by Guillaume |
| the bars of `returning-tide-place.dmdf.json` | Guillaume, from twenty rulings, with his name in the bar |

## The decision model's other copy

`jgwill/gaia` `weaverbird/` runs the same `returning-tide-place.dmdf.json` with its runner (`run.mjs`) and keeps the practice in its `README.md`. A change to the model is made here first and carried there, same sha256.
