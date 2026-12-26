# Session Hooks Interpretation: Relational Position

> Companion to `session-hooks-interpretation.spec.md`. It records where this specification
> sits: what it came from, what it relies on, what relies on it, what walks beside it, and
> who holds its open questions. The same relations are drawn as actors in
> `session-hooks-interpretation.sysdf.json`.

## Came from

| relative | where | what it gave |
|---|---|---|
| Guillaume's follow-up of 2026-11-23 | session `c5fd34e5` on eury, tmux `eury-t9-followup-t8-miette-261123A-2611231236` | the question "was it gaia or eury, which seat", and the request for this spec |
| The fork of Jerry's seat | `3452b03e` (gmusic@eury), parent `f24e5523` (gmusic@eury), steered by `f08783a7` (mia@eury) | the scenario every finding is measured on |
| Episode 576 (miadi-chronicle://576), Episode 564 (miadi-chronicle://564), Episode 57 (miadi-chronicle://057), Episode 257 (miadi-chronicle://257) | the chronicle | the work those seats did, which the interpreter did not link to them |

## Relies on

| relative | where | what for |
|---|---|---|
| the binding writer | `claude/miadi-session-observability/hooks/claude_hooks/terminal_binding.sh` (jgwill/miadi-orchestration-kit) | S1: the account on every record; `source` and `argv` for forks |
| the seat messenger | `claude/miadi-session-observability/scripts/agent-talk.mjs` (jgwill/miadi-orchestration-kit) | S4: the steer prefix, and a recorded steer if Q1 says so |
| the binding line | `/a/src/_sessiondata/data/terminal_bindings.jsonl` | names, accounts, forks, declared episodes |
| the hook capture | `/src/_sessiondata/<session id>/` | prompts, Stop and progressive replies, tool calls |
| the address grammar | `rispecs/terminal-session-addressing/`, jgwill/Miadi#968 | the `miadi-tmux://` address the interpreter prints |

## Relied on by

| relative | what for |
|---|---|
| the lookup guard | `claude/miadi-session-observability/hooks/session_lookup_guard.sh` sends readers to `join`, `digest` and `search`; they must answer with names and accounts |
| the inventory keeper | `miadi-witness:inventory-keeper` writes `~/workspace/.mino/session-inventory/` from `join` and `digest` |
| the session-continuity and session-fork skills | they name forks and seats by tmux name |
| `tide agents list` (`ironsilk/tide`) | Q3: which accounts' panes it shows |
| the connector's session tools | jgwill/Miadi#994, jgwill/Miadi#1027 |

## Walks beside

| relative | where | relation |
|---|---|---|
| jgwill/Miadi#771 | hooks-interpreter, prompt to files to mission | the same reader, earlier chapters |
| jgwill/Miadi#993 | a session's record across repositories, missions and episodes | S6 extends the episode side |
| jgwill/Miadi#1062 | how and why sessions ended | S7's `ended-mid-turn` |
| jgwill/Miadi#994 | one door for searching sessions | S5, S10 |
| jgwill/Miadi#607 | the event stream and the pane universe | relations between sessions as events |

## Who holds the open questions

| question | holder |
|---|---|
| Q1 steer recorded at send time or parsed | the kit's session-observability plugin and the interpreter, together |
| Q2 the hook records the Unix user | the kit's session-observability plugin |
| Q3 other accounts in `tide agents list` | tide |
| Q4 sharing part of a transcript across accounts | the account's owner (for gmusic, Jerry) |
