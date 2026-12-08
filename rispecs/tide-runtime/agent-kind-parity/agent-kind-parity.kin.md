# Agent kind parity — Relational Position

> Companion to `agent-kind-parity.spec.md`. *Relationship* as in `llms-relationality.md`.

## Came from

| relative | where | what it gave |
|---|---|---|
| William's request, 2026-12-08 | ceremony miadi-ceremony://07a125b4-ad86-449d-8a3f-7dd4ea8005de of miadi-chronicle://019, circle miadi-circle://circle:1796728845772:83a5np | the intention |
| Agent continuity | `../15-agent-continuity.spec.md`, jgwill/Miadi#691 | the restore and its first rules (claude, hermes, pi) |

## Relies on

| relative | where | what for |
|---|---|---|
| the binding line | `<sessiondata>/data/terminal_bindings.jsonl` | kind, session id, pane, pid, argv |
| the codex, hermes-agent and pi capture plugins | jgwill/miadi-orchestration-kit `codex/`, `hermes-agent/`, `pi/` `miadi-session-observability` | they write the binding lines. A change to their fields starts there |
| each agent's own resume | `codex resume <id>` (codex-cli 0.174.0), `hermes --resume <id>`, `pi --session <id>` | the command typed back |

## Relied on by

| relative | what for |
|---|---|
| the tmux post-restore hook (jgwill/gaia#89) | runs `tide agents restore` |
| the `session-continuity` skill of each harness's plugin | the practice after a reboot |
| `miadi-tide` (apt), jgwill/miadi-orchestration-kit `packages/miadi/deb` | carries the tide release to hosts, and its README lists the kinds |

## Walks beside

| relative | relation |
|---|---|
| `../returning-tide/` | orders the same restore by the person's attention. It does not park a codex, hermes or pi session that has no message on record (`park_cold`) |

## Holds a decision

| decision | who holds it |
|---|---|
| which codex subcommands are sessions | this spec, from `codex --help`; re-read at each codex release that adds a subcommand |
| shipping it to a host | the `miadi-tide` delivery, once jgwill/Miadi receives it from this fork |
