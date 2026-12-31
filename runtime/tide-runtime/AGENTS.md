# tide-runtime (ironsilk)

Python package for domain/workspace context management. Published to PyPI as `ironsilk`. CLI entry point: `tide`. Import path: `tide_runtime` (migration debt — not yet changed).

## How to Work Here

Naming is in flux — use the table below as the source of truth. `tide` is the only console entry point in this package. `MIADI_HOME` and `~/.miadi/navigator` are the canonical state-root targets.

## Naming Migration Debt Table

| Identifier | Status | Use instead |
|-----------|--------|-------------|
| `ironsilk` | Current PyPI name | (keep until renamed) |
| `tide` CLI | ✅ Current | canonical entry point |
| `tide_runtime` (import) | ⚠️ Debt | future: `ironsilk`/new name |
| `MIADI_HOME` | ✅ Current | preferred state-root env var |
| `~/.miadi/navigator` | ✅ Current | default state root |
| `.miadi/tide.yaml` | ✅ Current | workspace config filename |

## Key Modules

- `cli.py` — `tide` CLI entrypoint
- `daemon.py` — Background context collector service
- `context_engine.py` — Terminal activity snapshot builder
- `terminal_registry.py` — tmux pane → domain mapping
- `session_store.py` — Named persistent session resumption
- `approval_queue.py` — Proposed terminal actions gating
- `zellij_bridge.py` — Zellij event ingestion bridge
- `pane_agents.py` — which agent runs, or ran, in each tmux pane (jgwill/Miadi#691)
- `launchers.py` — the shell aliases that launch claude, inferred from an agent's argv
- `agent_restore.py` — `tide agents restore`: bring agents back after a tmux restore, the sessions a person steered last first (jgwill/Miadi#1183)
- `steering.py` — when a person last steered each session: Claude Code's prompt history and the capture's `steering.jsonl`, the restore's own briefings set aside
- `duties.py` — `tide agents duty`: standing duties (the mail watch), bound by exact session id, back before every other session at a restore
- `recovery.py` — `tide agents recovery list|open`: the sessions a restore kept down (no message for `--cold-days`, pane note state `parked`) and the exited ones, brought back on demand (jgwill/Miadi#1183)
- `pane_drafts.py` — `tide drafts`: the unsent line at each shell prompt, kept and typed back after a restore
- `draft_judge.py` — `tide drafts judge` and `judge-timer`: the factory asks Jev whether now is the moment for a draft flagged judged, runs it at the bar or says why not; the daemon's timer is off until turned on (jgwill/Miadi#1025)
- `subscriptions.py` — `tide usage`: the Claude Code and Codex subscriptions this account is signed in with, the use of each window and its reset, asked of the programs without a model turn. The daemon looks every quarter hour, every five minutes above 70% on the five-hour window, and after a reset (jgwill/Miadi#850)
- `usage_notices.py` — `tide usage notify --to <session>`: per-account watches, once per mark and window, reset and stale-reading notices delivered through the session-message queue (jgwill/Miadi#850)
- `session_message.py` — `tide message <miadi-tmux://account@host:session> --file -`: one agent's session writes to another's, in any local account, or over SSH in an account of another host that `MIADI_TIDE_SSH_ACCOUNTS` names and `MIADI_TIDE_SSH_OBSERVE` does not (jgwill/Miadi#1267). The recipient's inbox (`claude/miadi-session-observability` in the kit) hands it to the model at its next step, in the same turn, as a colleague's message and never a person's word. An idle seat is woken with one line. A session with no inbox is typed to once it is free, its first line naming the sender. The job ends `read` on the hook's receipt. The command answers why a message waits, and a wait that ends by itself is never told again: the sender hears of a late read quietly, and is woken only when the other session is out of reach. Tide's own news is typed as the waking line itself. `tide schedule add` stays a prompt typed as saved (jgwill/Miadi#942)
- `limit_watch.py` — `tide usage continue on|off|status [--session NAME]`: a live seat the usage limit stopped is told once to go on after the reset, when Claude Code did not do it by itself (jgwill/Miadi#850)
- `clock.py` — the clock of delayed resolution: a delay's event and its circle shortly before its date, run by the daemon (`tide clock list|tick`, config `<state root>/clock.yml`, jgwill/Miadi#824)

## Build & Install

```bash
cd runtime/tide-runtime
pip install -e .          # Dev install
make test                 # Run tests
python bump.py            # Version bump
```

Publishing to PyPI on gaia: build as yourself, upload as jgi. mia's PyPI token is refused for
`ironsilk` (403). The commands and the checks are in `RELEASE.md`, "Publishing from gaia".

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Creating a second CLI alias | `tide` only |
| Hardcoding alternate state roots | Use `MIADI_HOME` or `~/.miadi/navigator` default |
