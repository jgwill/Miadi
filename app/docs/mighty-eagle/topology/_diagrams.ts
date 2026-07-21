/** D3 — the HERMES_HOME tree, with the plugin symlink pointing back into the repo. */
export const DIAGRAM_HERMES_HOME = `
flowchart TD
  Home["~/.hermes<br/>HERMES_HOME"]
  Code["hermes-agent/<br/>upstream checkout at the herd pin"]
  Bin["hermes-agent/venv/bin/hermes<br/>→ ~/.local/bin/hermes"]
  Cfg["config.yaml<br/>mode 600 · provider · toolsets · webhook"]
  Auth["auth.json<br/>provider OAuth state"]
  Plug["plugins/miadi<br/>symlink"]
  Repo[("&lt;repo&gt;/runtime/hermes-plugins/miadi<br/>the source of truth")]
  Secret["miadi-github.webhook-secret<br/>64-hex · mode 600 · never committed"]
  Dedup["miadi-github.dedup<br/>delivery-id ledger"]
  Logs["logs/<br/>agent.log · gateway.log · errors.log"]
  State["sessions/ · cron/ · skills/"]
  Home --> Code --> Bin
  Home --> Cfg
  Home --> Auth
  Home --> Plug
  Plug -. "symlink" .-> Repo
  Home --> Secret
  Home --> Dedup
  Home --> Logs
  Home --> State
  classDef root fill:#2a2a2a,stroke:#d4a843,color:#f9f9f9
  classDef sensitive fill:#2a2a2a,stroke:#DC143C,color:#f9f9f9
  classDef repo fill:#eef4fa,stroke:#5a9ec6,color:#1c1c1c
  classDef plain fill:#fef9e8,stroke:#d4a843,color:#1c1c1c
  class Home root
  class Cfg,Secret,Auth sensitive
  class Repo repo
  class Code,Bin,Plug,Dedup,Logs,State plain
`

/** D4 — the rollback contract as two legitimate states. */
export const DIAGRAM_ROLLBACK_STATES = `
stateDiagram-v2
  direction LR
  [*] --> armed
  armed --> stood_down: systemctl --user disable --now hermes-gateway<br/>rm ~/.hermes/plugins/miadi<br/>chmod -x mightyeagle_dispatch.sh
  stood_down --> armed: --rearm<br/>relink plugin · chmod +x · enable --now
  note right of stood_down
    unit file kept
    repo source kept
    git history untouched
  end note
`
