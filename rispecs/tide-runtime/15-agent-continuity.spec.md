# R15 — Agent Continuity RISE Spec
<!-- Ref: jgwill/Miadi#691; jgwill/gaia#89; jgwill/binscripts#158; jgwill/miadi-orchestration-kit#56 -->

**Version:** 1.0
**Status:** Implemented: ffdcfa90 (in tag v0.9.35), per-kind resume c0f5a943 (0.9.36)
**Parent:** `rispecs/tide-runtime/00-tide-runtime-master.spec.md`
**Companions:** `02-context-engine.spec.md` (snapshots), `06-daemon-lifecycle.spec.md` (pid check),
`03-session-store.spec.md` (named sessions)
**Practice:** skill `miadi-session-observability:session-continuity` (jgwill/miadi-orchestration-kit)
**Date:** 2026-09-29

---

## Core Creative Intent

A person reboots the workstation and, when it comes back, every agent conversation is where it
was: the same pane, the same folder, the same session, the same tools. William's words:
"I should not even know that the computer rebooted."

## Current Reality (reverse-engineered, 2026-09-28)

As the `session-continuity` skill records it: gaia crashed on Sunday 2026-09-27 at 19:31:47
and booted nine times on Monday. tmux came back with 67 empty shells from a save 30 hours old.
29 agents had been running, and nothing said which agent conversation had run in which pane.

## Desired Outcome

After any tmux restore, each pane that held an agent holds it again: running agents relaunched
with `--resume` under their original launch alias, exited agents one Enter away, and a record of
what was done.

## Structure

Four parts, each owned by one repository.

| part | keeps | owner |
|---|---|---|
| binding line | session id, `session:window.pane`, pane id, argv, launch alias, name history, team | `miadi-session-observability` plugin hook → `<sessiondata>/data/terminal_bindings.jsonl` |
| tmux save and restore | layout, folders, visible screens, every 15 minutes | jgwill/gaia `14-tmux-resurrect.sh` and its hooks |
| pane agents in snapshots | the agent in each pane, every daemon cycle | ironsilk `pane_agents.py`, `context_engine.py` |
| agent restore | the relaunch after a restore | ironsilk `agent_restore.py`, `launchers.py`, `tide agents restore` |

`<sessiondata>` is `CLAUDE_SESSIONDATA_ROOT`, else `MIADI_SESSION_DIR`, `MIADI_SESSIONDATA_ROOT`,
`SESSION_DATA_ROOT`, else `/src/_sessiondata`.

## Components

### PaneAgentResolver
Names the agent that runs, or ran, in one tmux pane.
- **Behavior:** Walks the pane's process tree (depth 6) for the nearest process with
  `~/.claude/sessions/<pid>.json`; that process is a running `claude` agent. Otherwise reads the
  last binding line for the pane's `session:window.pane` written since the running tmux server
  started. A `session.end` line means `exited`, any other line means `lost`. A `lost` agent whose
  recorded pid is still in the pane and still runs the agent's program is `running`: this is how
  `hermes` and `pi` are seen.
- **Data:** `{kind, state, session_id, name, argv, launch_alias, cwd, pid?, updated_at}` with
  `state` in `running | exited | lost`. Stored as the terminal's `agent` in each snapshot
  (`models.py`), `null` when the pane holds no agent.
- **Constraint:** Panes are addressed by `session:window.pane`, never by `%N`, because tmux
  renumbers pane ids at every server start.

### LauncherInference
Recovers the command a person typed, so a resume keeps the same tools and MCP configs.
- **Behavior:** Reads the login shell's aliases and function templates, and matches an agent's
  argv against them to find its launch alias. Strips the resume flags already present.
- **Resume rules by kind:** `claude` and `hermes` take `--resume <id>`. `pi` takes
  `--session <id>`. Each rule lists the flags it keeps with their values, the flags it drops,
  and, for `pi`, drops `--api-key` (redacted in the binding line) and `--name` (a later `/name`
  must survive). The rules were read from each agent's `--help` on gaia on 2026-09-28.
  `codex` takes `codex resume <id>`, and hermes started through its launcher stub is found by its
  entry module, since 2026-12-08: `agent-kind-parity/agent-kind-parity.spec.md`.
- **Output:** an argv, or an empty argv with the reason tide cannot resume this agent.

### AgentRestore (`tide agents restore`)
- **Behavior:**
  1. Reads the running tmux server's socket and start time.
  2. Unless `--force`: refuses a server older than `--max-server-age` (600 s) and takes the one
     restore allowed per server start with an exclusive marker
     `<state root>/restore/agents-<server start>.done`. A second call answers "already restored".
  3. Reads the newest snapshot with panes taken before the server started, within the 7 days
     the store keeps. Empty snapshots are skipped: after a reboot the daemon starts before tmux.
  4. Plans one step per agent session: `relaunch` for `running`, `type` for `exited` and `lost`,
     `skip` when no resume argv exists or the pane now runs something other than a shell. A pane
     the tmux save missed is recreated in the agent's folder: a window, or the session when it
     is missing.
  5. Executes typed steps first, then relaunches, most recently active first, `--pace` seconds
     apart (10). Past `--memory-floor-gb` of available memory (16 GiB) a relaunch becomes a
     typed command.
  6. Appends every step to `<state root>/restore/agents-<yymmdd-HHMMSS>.jsonl`.
- **Dry run:** `tide agents restore --dry-run --force` prints the plan as JSON lines and
  touches nothing.
- **Constraint:** An exited agent is never relaunched by itself. Its command is typed without
  Enter, and a person, or an agent with a person's go, presses Enter.

### AgentList (`tide agents list`)
- **Behavior:** One line per pane of the running tmux server with its agent, state, session id
  and name. `--json` prints one object per pane.

### DaemonPidCheck
- **Behavior:** A pid file names a live daemon only when `/proc/<pid>/status` has `Tgid` equal
  to the pid and its command line is the tide daemon. A stale pid can be a thread id that
  `kill(pid, 0)` accepts (`daemon.py`; ffdcfa90). On gaia the user unit has an `ExecStartPre`
  that clears a stale pid file, and mia has `Linger=yes` (checked 2026-09-29).

## Creative Advancement Scenarios

**Creative Advancement Scenario**: Reboot during a working day
**Desired Outcome**: Every agent is back in its pane.
**Current Reality**: Agents run across several tmux sessions; the host reboots.
**Natural Progression**: The first tmux command restores the last save. Its post-restore hook
runs `tide agents restore`, which reads the snapshot from before the server started and
relaunches them 10 s apart.
**Resolution**: Each pane shows its conversation resumed. `tide agents list` says `running` for
each, and the restore log lists every step.

**Creative Advancement Scenario**: Crash loop
**Desired Outcome**: The agents from before the first crash come back, not an empty set.
**Current Reality**: The host rebooted several times. tmux may have restored once already.
**Natural Progression**: The operator finds the first crash with `journalctl --list-boots`,
copies tide's last snapshot before it, and runs `tide agents restore --force`.
**Resolution**: The agents of that snapshot are back. Sessions created after the last tmux save
are listed for the person to decide on.

## Verification

- `runtime/tide-runtime/tests/`: pane agents, launchers and restore planning are unit-tested;
  the suite passes (342 tests on 2026-09-29).
- The commit messages of ffdcfa90 and c0f5a943 record the end-to-end checks on a private tmux
  server: a claude agent launched with an alias that adds tools, and hermes and pi, each came back
  in its pane on the same session. Never test against the live tmux server.

## Open

- `@miadi/tide-contract` 0.3.2 (npm, 2026-09-29) describes `TerminalContext.agent`. The cockpit
  does not show which agent a pane holds yet (spec 16, Open).
- A restore that finds sessions created after the last tmux save does not create them; that
  decision stays with the person.
