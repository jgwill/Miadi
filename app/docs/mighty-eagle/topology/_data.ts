import type { CheckItem } from "../_components/verification-checklist"

export interface HomeRow {
  path: string
  role: string
}

/** 01-deployment-topology.spec.md:30-40 */
export const HERMES_HOME_LAYOUT: HomeRow[] = [
  {
    path: "hermes-agent/",
    role: "upstream code checkout (git install method) at the herd pin — see runtime/hermes-agent.miadi-pin",
  },
  { path: "hermes-agent/venv/bin/hermes", role: "the binary; symlinked to ~/.local/bin/hermes" },
  {
    path: "config.yaml",
    role: "mode 600 — model provider, platform toolsets, webhook platform (specs 02, 03)",
  },
  { path: "auth.json", role: "provider OAuth state (device-login flow)" },
  {
    path: "plugins/miadi",
    role: "symlink → <repo>/runtime/hermes-plugins/miadi — the repo stays the source of truth",
  },
  { path: "miadi-github.webhook-secret", role: "64-hex HMAC secret, mode 600, never committed" },
  { path: "miadi-github.dedup", role: "delivery-id dedup ledger (spec 02)" },
  { path: "logs/ (agent.log, gateway.log, errors.log)", role: "runtime observability" },
  { path: "sessions/, cron/, skills/", role: "hermes state" },
]

/** 01-deployment-topology.spec.md:44-62 */
export const INSTALL_STEPS = `# 1 · upstream installer — lands code at ~/.hermes/hermes-agent,
#     binary at ~/.local/bin/hermes
curl -fsSL https://hermes-agent.nousresearch.com/install.sh | bash

# 2 · setup wizard: choose Blank Slate (everything off; each capability is a
#     deliberate opt-in — the herd's stance, not a shortcut).
#     Decline any OpenClaw import.

# 3 · record the landed SHA and match it against the herd pin
git -C ~/.hermes/hermes-agent rev-parse HEAD

# 4 · provider config — see the yaml block below

# 5 · doctor must pass before the service is enabled
hermes doctor`

/** 01-deployment-topology.spec.md:54-60 — verbatim provider config */
export const PROVIDER_CONFIG = `model:
  default: gpt-5.6-sol
  provider: openai-codex
  base_url: https://chatgpt.com/backend-api/codex
  api_mode: codex_responses`

/** 01-deployment-topology.spec.md:69-96 — verbatim from eury */
export const SYSTEMD_UNIT = `[Unit]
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
WantedBy=default.target`

/** 01-deployment-topology.spec.md:110-117 */
export const ROLLBACK_STEPS: Array<{ armed: string; stoodDown: string }> = [
  {
    armed: "systemctl --user enable --now hermes-gateway",
    stoodDown: "systemctl --user disable --now hermes-gateway  (unit file kept)",
  },
  {
    armed: "ln -sfn <repo>/runtime/hermes-plugins/miadi ~/.hermes/plugins/miadi",
    stoodDown: "rm ~/.hermes/plugins/miadi  (repo source kept)",
  },
  {
    armed: "chmod +x .github-hooks/handlers/mightyeagle_dispatch.sh",
    stoodDown: "chmod -x .github-hooks/handlers/mightyeagle_dispatch.sh  (both wirings gate on [ -x ])",
  },
]

/** 01-deployment-topology.spec.md:121-128 */
export const VERIFICATION_ITEMS: CheckItem[] = [
  { id: "active", check: "systemctl --user is-active hermes-gateway", expect: "active" },
  { id: "linger", check: "loginctl show-user <user> --property=Linger", expect: "Linger=yes" },
  {
    id: "health",
    check: "curl -s http://127.0.0.1:14141/health",
    expect: '{"status": "ok", "platform": "webhook"}',
  },
  {
    id: "signed-post",
    check: "signed POST to the route (spec 02 recipe)",
    expect: "HTTP 202 accepted + agent reply in gateway log",
  },
  {
    id: "status-cmd",
    check: "/miadi-status in a hermes session",
    expect: "platform/conductor/MW reachability lines",
  },
  { id: "symlink", check: "ls -l ~/.hermes/plugins/miadi", expect: "symlink into the repo" },
]

export const TOPOLOGY_ISSUE_REFS: Array<[string, string]> = [
  ["jgwill/Miadi#496", "Deployment topology — the tracking issue"],
  ["jgwill/Miadi#493", "ep141 — commit 44817707 (rollback script, pin)"],
  ["jgwill/Miadi#254", "Submodule fork policy — the pin-bump checklist"],
]
