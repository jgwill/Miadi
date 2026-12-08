# Agent kind parity — Specification
<!-- Ref: miadisabelle/mightyeagle#46; jgwill/Miadi#691 -->

**System:** `agent-kind-parity.sysdf.json`: `pane-agent-restore.smdf.json` (PaneAgentRestore, one pane's restore) and `restore-a-codex-pane.sqdf.json` (RestoreACodexPane, the reboot scenario).
**Capability:** none stated yet. `.miadi/capabilities.jsonl` holds `@miadi/tide` and `returning-tide-place`, not the agent restore itself.
**Code:** `runtime/tide-runtime/tide_runtime/launchers.py` (`ResumeRule`, `RESUME_RULES`), `pane_agents.py` (`runs_program`).
**Version:** 1.0, 2026-12-08.

## Core Creative Intent

Every agent a person works with in a pane comes back after a reboot in that pane, in its conversation, with its tools. The kind of agent changes the command typed, never whether it comes back.

## Components

### ResumeRule

How an agent other than Claude Code opens one session again from the command line its binding line recorded.

- **Program word.** The rule finds the word that stands for the program in `argv`: a word whose file name is the program (`/…/bin/codex`, `python3 /…/bin/hermes`), the module after `-m` (`python -m hermes_cli.main`), or a `-c` script whose text imports an entry module (`from hermes_cli.main import main`, hermes-agent's launcher stub of 2026-12). No program word means not a session this rule resumes.
- **Kept and dropped.** The flags that load the model and tools are kept with their values. The flags that choose a conversation, attach a file or run one prompt are dropped. Every positional word is dropped, so an old prompt is never sent again. When the rule names `commands`, the first positional word must be one of them and is kept (`hermes chat`). A first positional word in `not_sessions` means not a session (`codex exec`).
- **Form.** `program *kept session_flag <id>`, or `program subcommand *kept <id>` when the agent opens a session with a subcommand.
- **Bare.** A rule marked bare resumes a line that recorded no `argv` with the program alone.
- **Session of a running command line.** The value of a flag in `opens` (`hermes --resume <id>`, `pi --session <id>`), or the positional after the subcommand (`codex resume <id>`). This is how an agent resumed by hand is seen running before its plugin writes a line.

### The rules

| kind | resume | kept with value | dropped | not a session |
|---|---|---|---|---|
| `codex` | `codex resume <kept> <id>`, bare | `-c/--config`, `--enable`, `--disable`, `--remote`, `--remote-auth-token-env`, `-m/--model`, `--local-provider`, `-p/--profile`, `-s/--sandbox`, `-C/--cd`, `--add-dir`, `-a/--ask-for-approval`; any other flag kept alone | `--last`, `--all`, `--include-non-interactive`, `--worktree` (a new worktree), `--cloud`, `--env <id>` (a new Cloud thread), `-i/--image <file>` | `exec`/`e`, `review`, `login`, `logout`, `mcp`, `mcp-server`, `plugin`, `app-server`, `remote-control`, `completion`, `update`, `doctor`, `sandbox`, `debug`, `apply`/`a`, `queue`, `archive`, `delete`, `unarchive`, `migrate-rollouts`, `migrate-nfs-db`, `cloud`, `exec-server`, `features`, `help`, `agents` |
| `hermes` | `hermes <kept> --resume <id>`; program word also `hermes_cli.main` | as `RESUME_RULES` lists them since spec 15 | the same | a first positional word other than `chat` (`gateway run`) |
| `pi` | `pi <kept> --session <id>` | as `RESUME_RULES` lists them since spec 15 | the same | — |

The codex rule was read from `codex --help` and `codex resume --help` of codex-cli 0.174.0 on eury, 2026-12-08: `resume` takes every option the interactive `codex` takes. A codex release that adds a subcommand needs it in `not_sessions`, or a pane running it would be resumed as a conversation.

### runs_program

Whether a binding line's pid still runs the agent. By process name, by the script an interpreter runs, and, for a rule with entry modules, by the program word of the rule when the rest of the command line is a session the rule resumes. `python -m hermes_cli.main gateway` is the gateway service and does not count as a hermes conversation.

## Data

The pane's agent, as the snapshot holds it: `{kind, state, session_id, name, argv, launch_alias, cwd, pid?}`, `state` in `running | exited | lost | parked` (spec 15). Nothing new is stored.

## Behaviour

`pane-agent-restore.smdf.json`: Recorded → RuleChosen on `RuleFound`, or Skipped on `NoRule`. From RuleChosen: Relaunched on `ResumeRunning`, Noted on `ResumeStopped`, Skipped on `NotASession`.

## Creative Advancement Scenario

**Creative Advancement Scenario**: A Codex conversation comes back after a reboot
**Desired Outcome**: The Codex pane shows the same conversation, in the same folder, with the same model.
**Current Reality**: Codex runs in a tmux pane with the kit's codex observability plugin. The host reboots.
**Natural Progression**: tmux restores the pane and its hook runs `tide agents restore`. The snapshot names the pane's agent: codex, running, its session id and the command line it was started with. The codex rule turns it into `codex resume -m gpt-5.5 <id>`, dropping the old prompt and `--worktree`. Tide types it in the pane.
**Resolution**: The person finds the conversation where it was. `tide agents list` says `running`. Drawn in `restore-a-codex-pane.sqdf.json`, which replays through the machine to Relaunched.

## Verification

- `runtime/tide-runtime/tests/test_launchers.py`, `test_pane_agents.py`, `test_agent_restore.py`, `test_agent_open.py`: codex resume with kept and dropped flags, bare resume, exec and other subcommands refused, codex seen running from `codex resume <id>`, hermes through its stub resumed and seen running, the stub gateway refused. The whole suite: 672 passed, 79 skipped (main: 666 passed).
- Replayed read-only on eury's ledger, the last pane-bound line of each session: codex 9 resume and 2 `exec` refused, hermes 14 resume and 1 probe script refused, pi 4 resume.

## Open

- The briefing a restore gives a session it cut off mid-work (`interrupted.py`) reads Claude Code transcripts only. A codex, hermes or pi session comes back without its last request.
- The codex binding writer leaves `argv` and `pid` empty on the lines of a resume and an end. The bare rule resumes those sessions without the flags of their first launch.
- A codex session resumed by a session name rather than its UUID is seen running under that name.
