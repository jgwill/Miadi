/** D5 — one GitHub event, ack-then-process, two receipts. */
export const DIAGRAM_INGRESS_SEQUENCE = `
sequenceDiagram
  autonumber
  participant GH as GitHub
  participant App as Miadi app :3335
  participant Hook as .github-hooks
  participant D as mightyeagle_dispatch.sh
  participant GW as hermes webhook route
  participant A as MightyEagle agent
  GH->>App: webhook delivery
  App->>Hook: ETL-transformed payload + WEBHOOK_* env
  Hook->>D: background ( … ) & · gated on [ -x ]
  D->>D: dedup on WEBHOOK_EVENT_ID
  D->>GW: HMAC-V2 signed POST {prompt}
  GW-->>D: 202 {"status":"accepted","delivery_id":…}
  Note over D,GW: ack-then-process — the caller never waits on reasoning
  GW->>A: run async
  D->>D: receipt to both logs
  A->>A: reply in gateway log
`

/** D6 — the dispatcher's decision flow and its six terminal outcomes. */
export const DIAGRAM_DISPATCH_DECISION = `
flowchart TD
  Start(["payload on stdin<br/>WEBHOOK_* in env"])
  Dedup{"delivery id<br/>already in ledger?"}
  Skip["dedup_skip"]
  Secret{"secret file<br/>readable?"}
  NoSecret["no_secret"]
  Post["HMAC-V2 signed POST<br/>curl -m 5"]
  Code{"202 or 200?"}
  OK["gateway_accepted"]
  Failed["gateway_failed"]
  Bin{"hermes binary<br/>resolvable?"}
  Fallback["detached oneshot<br/>hermes --toolsets miadi-readonly -z"]
  Done["oneshot_fallback_done"]
  Dropped["dropped_no_binary"]
  Start --> Dedup
  Dedup -- yes --> Skip
  Dedup -- no --> Secret
  Secret -- no --> NoSecret --> Bin
  Secret -- yes --> Post --> Code
  Code -- yes --> OK
  Code -- no --> Failed --> Bin
  Bin -- yes --> Fallback --> Done
  Bin -- no --> Dropped
  classDef ok fill:#2a2a2a,stroke:#34d399,color:#f9f9f9
  classDef warn fill:#2a2a2a,stroke:#d4a843,color:#f9f9f9
  classDef stop fill:#2a2a2a,stroke:#DC143C,color:#f9f9f9
  classDef plain fill:#eef4fa,stroke:#5a9ec6,color:#1c1c1c
  class OK,Done ok
  class Failed,NoSecret,Skip warn
  class Dropped stop
  class Post,Fallback,Start plain
`
