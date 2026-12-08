# 01 · Reverse-engineer: what the restore did with each kind

Read on eury on 2026-12-08 from the code at `64e68be1` (upstream jgwill/Miadi `c0002644` received) and from `/src/_sessiondata/data/terminal_bindings.jsonl`. The specs were read as claims and checked against these two.

## The path a pane's agent takes

1. `pane_agents.PaneAgentResolver` names the agent of each pane: the Claude Code process registered in `~/.claude/sessions/<pid>.json`, else the pane's last binding line since the tmux server started, else a command line that names its session (`agent_from_command_line`), else the pane's `@miadi-resume` note.
2. A binding line's `pid` that still runs the agent's program in the pane makes it `running` (`runs_program`). Otherwise `session.end` gives `exited`, any other line `lost`.
3. `agent_restore.plan` asks `launchers.resume_argv` for a command. For a kind other than `claude` that is `RESUME_RULES[kind].resume(argv, session_id)`. An empty command makes the step a `skip` with the reason.

## What the ledger holds, by kind

| kind | lines | what the code did with them |
|---|---|---|
| codex | 21 start, 15 rename, 32 observed, 64 end | `skip: no resume rule for codex`. `RESUME_RULES` had no `codex` entry. The `miadi-tide` README says so: "others: no resume rule, so a restore skips them (Codex is one)" |
| codex | the `session.start` of a resume, and 5 pane-bound `session.end` lines | no `argv` and no `pid`: a rule that needs the program's word in `argv` would refuse them |
| codex | `codex exec …` lines from agents running Codex headless | must not come back as an interactive session |
| hermes | `python3 …/bin/hermes chat …` | resumed by the hermes rule |
| hermes | `python3 -I -c "<script>" gateway run` (2026-12-05, hermes-agent's launcher stub) | no word is `hermes`. The rule found no program, and `runs_program` could not see a stub-launched chat as running. The script imports `hermes_cli.main` |
| pi | `node …/bin/pi --thinking xhigh -e …` | resumed by the pi rule with `--session <id>` |

## What people love in it

A pane comes back in its own place with its own tools: the flags that load the model, the extensions and the skills are kept, and an old prompt is never sent again. That quality is what the new kind keeps.
