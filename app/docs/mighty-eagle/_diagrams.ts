/** D1 — the deployed herd, GitHub event to herd-mate. */
export const DIAGRAM_HERD_TOPOLOGY = `
flowchart TD
  GH(["GitHub<br/>issue comment · label"])
  NG["ngrok"]
  App["Miadi app :3335<br/>app/api/workflow/webhook"]
  Hooks[".github-hooks/&lt;event&gt;<br/>ETL-transformed payload"]
  Disp{{"mightyeagle_dispatch.sh<br/>dedup · compose · sign"}}
  Route["HMAC-V2 POST<br/>127.0.0.1:14141/webhooks/miadi-github"]
  Eagle["MightyEagle daemon<br/>eury · hermes-gateway.service"]
  Tools["miadi plugin tools<br/>tiered by channel"]
  Ledger[("conductor ledger<br/>/src/_sessiondata/&lt;id&gt;/")]
  Yaupon["Yaupon · Ilex<br/>hermes -z oneshot"]
  GH --> NG --> App --> Hooks --> Disp --> Route --> Eagle
  Eagle --> Tools
  Tools ==> Ledger
  Eagle -- "tailscale ssh :8022" --> Yaupon
  Yaupon ==> Ledger
  classDef surface fill:#fef9e8,stroke:#d4a843,color:#1c1c1c
  classDef domain fill:#eef4fa,stroke:#5a9ec6,color:#1c1c1c
  classDef eagle fill:#2a2a2a,stroke:#d4a843,color:#f9f9f9
  classDef leaf fill:#2a2a2a,stroke:#34d399,color:#f9f9f9
  class GH,NG,App surface
  class Hooks,Route domain
  class Eagle,Disp,Tools eagle
  class Yaupon leaf
  linkStyle 7 stroke:#d4a843,stroke-width:3px
  linkStyle 8 stroke:#34d399,stroke-width:2px
  linkStyle 9 stroke:#34d399,stroke-width:3px
`

/** D2 — the phase arc: what happened, in order. */
export const DIAGRAM_PHASE_ARC = `
flowchart LR
  A["boundary<br/>named"]
  B["pin<br/>adopted"]
  C["daemon<br/>raised"]
  D["ingress<br/>wired"]
  E["tools<br/>tiered"]
  F["delegation<br/>receipted"]
  G["device<br/>joined"]
  H["substrate<br/>named"]
  A --> B --> C --> D --> E --> F --> G --> H
  classDef past fill:#2a2a2a,stroke:#E8E8E8,color:#f9f9f9
  classDef now fill:#2a2a2a,stroke:#d4a843,color:#f9f9f9
  classDef leaf fill:#2a2a2a,stroke:#34d399,color:#f9f9f9
  class A,B past
  class C,D,E,F,H now
  class G leaf
`
