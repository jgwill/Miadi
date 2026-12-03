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
| tide runtime (`ironsilk`, `tide` CLI) | `runtime/tide-runtime/tide_runtime/agent_restore.py`, `pane_agents.py`, `pane_drafts.py` | the restore, the agent in each pane, the drafts |
| `@miadi/hooks-core` | `packages/hooks-core` | `prompt.submit` across agent kinds |
| `@miadi/hooks-interpreter` | `packages/hooks-interpreter` | reading a session: mission, state, what it waits on |
| the binding line | `<sessiondata>/data/terminal_bindings.jsonl` | session id to pane |
| Claude Code prompt history | `~/.claude/history.jsonl` | when a person typed into which session |

## Relied on by

| relative | what for |
|---|---|
| the tmux post-restore hook (jgwill/gaia#89) | runs `tide agents restore` |
| the `session-continuity` skill (jgwill/miadi-orchestration-kit) | the practice after a reboot |

## Walks beside

| relative | where | relation |
|---|---|---|
| `@miadi/tide`, `@miadi/tide-contract`, `/tide` cockpit | `packages/tide`, `packages/tide-contract`, `app/tide` | the cockpit's sends are steering, and the cockpit can show the return |
| restore drafts | jgwill/Miadi#1156 | the draft phase this reorders |
| session-return bootstrap map | jgwill/Miadi#858 | recovery of the whole factory |
| Session continuity | miadi-chronicle://579 | the practice told from a session that lived it |

## Holds a decision

| decision | who holds it |
|---|---|
| what counts as a person's steer; the first wave's size | Guillaume, in Episode 586 (miadi-chronicle://586), circle miadi-circle://circle:1796308435299:cepahh |
| shipping a new restore order to gaia | Guillaume, through the `miadi-tide` delivery (`RELEASE.md`) |
