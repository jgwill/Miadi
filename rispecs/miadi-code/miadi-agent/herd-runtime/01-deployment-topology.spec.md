# Herd Runtime 01 — MightyEagle Daemon Deployment Topology

**Framework**: RISE v1.2
**Status**: Adopted (on-host facts transcribed verbatim from eury, 2026-07-18)
**Scope**: Installing, verifying, standing down, and re-arming a MightyEagle-class hermes-agent daemon on a host
**Tracking**: `jgwill/Miadi#496`
**Episode provenance**: `jgwill/Miadi#493` (ep141) — commit `44817707` (rollback script, pin); deployment facts captured live from eury
**Parent**: `../SPEC.md` · sibling specs `02`–`06` in this family

---

## Desired Outcome

An operator (human or agent) reading only this spec installs a hermes-agent
daemon at the herd pin on any Linux host, verifies it end-to-end, and holds a
one-command off-switch that preserves re-arm capacity. The daemon's shape
travels as prose; no shell archaeology required.

## Current Reality

Live on eury as user `mia` since ep141. Everything below is transcribed from
that deployment, not designed on paper.

---

## HERMES_HOME Layout

`HERMES_HOME=/home/<user>/.hermes` — state, config, and code in one root:

| Path | Role |
|---|---|
| `hermes-agent/` | upstream code checkout (git install method) at the herd pin — see `runtime/hermes-agent.miadi-pin` |
| `hermes-agent/venv/bin/hermes` | the binary; symlinked to `~/.local/bin/hermes` |
| `config.yaml` | mode 600 — model provider, platform toolsets, webhook platform (spec `02`, `03`) |
| `auth.json` | provider OAuth state (device-login flow) |
| `plugins/miadi` | **symlink** → `<repo>/runtime/hermes-plugins/miadi` — repo stays the source of truth |
| `miadi-github.webhook-secret` | 64-hex HMAC secret, mode 600, never committed |
| `miadi-github.dedup` | delivery-id dedup ledger (spec `02`) |
| `logs/` (`agent.log`, `gateway.log`, `errors.log`) | runtime observability |
| `sessions/`, `cron/`, `skills/` | hermes state |

## Install

1. Upstream installer: `curl -fsSL https://hermes-agent.nousresearch.com/install.sh | bash`
   — lands code at `~/.hermes/hermes-agent`, binary at `~/.local/bin/hermes`.
2. Setup wizard: choose **Blank Slate** (everything off; each capability is a
   deliberate opt-in — this is the herd's stance, not a shortcut). Decline any
   OpenClaw import.
3. Record the landed SHA (`git -C ~/.hermes/hermes-agent rev-parse HEAD`) —
   it must match the herd pin, or become the new pin through the fork-policy
   pin-bump checklist (`rispecs/hermes-agent-runtime/01-submodule-fork-policy.spec.md`).
4. Provider: ep141 landed `openai-codex` via device login. Verbatim config:

```yaml
model:
  default: gpt-5.6-sol
  provider: openai-codex
  base_url: https://chatgpt.com/backend-api/codex
  api_mode: codex_responses
```

5. `hermes doctor` must pass before the service is enabled.

## Service — systemd user unit

`~/.config/systemd/user/hermes-gateway.service`, installed by
`hermes gateway install` (which also enables linger). Verbatim from eury:

```ini
[Unit]
Description=Hermes Agent Gateway - Messaging Platform Integration
After=network-online.target
Wants=network-online.target
StartLimitIntervalSec=0

[Service]
Type=simple
ExecStart=/home/mia/.hermes/hermes-agent/venv/bin/python -m hermes_cli.main gateway run
WorkingDirectory=/home/mia/.hermes
Environment="VIRTUAL_ENV=/home/mia/.hermes/hermes-agent/venv"
Environment="HERMES_HOME=/home/mia/.hermes"
Restart=always
RestartSec=5
RestartForceExitStatus=75
RestartPreventExitStatus=78
KillMode=mixed
KillSignal=SIGTERM
ExecReload=/bin/kill -USR1 $MAINPID
ExecStopPost=-/home/mia/.hermes/hermes-agent/venv/bin/python -m gateway.cgroup_cleanup
TimeoutStopSec=90
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=default.target
```

(The live unit also carries a host-specific `Environment="PATH=…"` line —
reproduce it from the installing host's PATH; do not copy eury's.)

- `Restart=always` + `RestartSec=5`: the daemon self-heals (ep141 amendment A6).
- `loginctl enable-linger <user>`: the daemon survives logout/reboot.
- Two daemons coexist on one host isolated by `HERMES_HOME` and distinct
  bot tokens/ports (eury runs gmusic's gateway alongside MightyEagle's).

## Off-Switch — rollback contract

`scripts/mightyeagle_rollback.sh` — one command stands the daemon down while
preserving everything needed to return:

1. `systemctl --user disable --now hermes-gateway` (unit file kept)
2. remove the `~/.hermes/plugins/miadi` symlink (repo source kept)
3. `chmod -x .github-hooks/handlers/mightyeagle_dispatch.sh` — both webhook
   wirings gate on `[ -x ]`, so dispatch silences without touching git history

`--rearm` reverses all three. Nothing deletes state, code, or config: the
off-switch preserves re-arm capacity by design.

## Verification Checklist

| Check | Expect |
|---|---|
| `systemctl --user is-active hermes-gateway` | `active` |
| `loginctl show-user <user> --property=Linger` | `Linger=yes` |
| `curl -s http://127.0.0.1:14141/health` | `{"status": "ok", "platform": "webhook"}` |
| signed POST to the route (spec `02` recipe) | HTTP 202 `accepted` + agent reply in gateway log |
| `/miadi-status` in a hermes session | platform/conductor/MW reachability lines |
| `ls -l ~/.hermes/plugins/miadi` | symlink into the repo |

## What This Enables

A herd host is a recipe, not a snowflake: install → pin-verify → doctor →
unit → verify → (if ever needed) stand down and re-arm. The structural
tension between "a daemon that lives in one operator's memory" and "a daemon
any operator can raise" resolves through this transcription.

## Provenance

ep141 commits `44817707` (rollback, pin), `92ddab25`/`658b8f7e` (plugin the
symlink deploys); on-host facts captured 2026-07-18 from eury (`hermes
version`: v0.18.2 · upstream `06c72970` · install method git).
