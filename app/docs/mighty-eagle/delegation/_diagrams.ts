/** D8 — one delegation, three receipt appends, one correlationId. */
export const DIAGRAM_DELEGATION_SEQUENCE = `
sequenceDiagram
  autonumber
  participant E as MightyEagle daemon
  participant T as miadi_ilex_task
  participant S as ilex_oneshot.sh
  participant L as conductor ledger
  participant Y as Yaupon · Ilex
  E->>T: prompt, session_id (default ep141)
  T->>S: resolved via os.path.realpath(__file__)
  S->>L: append builder_started_task<br/>agent_id yaupon · correlationId ilex-&lt;epoch&gt;-&lt;pid&gt;
  S->>Y: ssh -p 8022 BatchMode=yes ConnectTimeout=10<br/>"hermes -z &lt;quoted prompt&gt;"
  alt answered
    Y-->>S: answer on stdout
    S->>L: append builder_completed_task<br/>detail.result_tail (last 400 chars)
    S-->>T: full answer
    T-->>E: {exit_code, answer (tail 1500), session_id}
  else all retries exhausted
    Note over S,Y: retry backoff 5s → 10s → 20s
    S->>L: append builder_failed_task<br/>detail.last_error (last 300 chars)
    Note over S,L: "the phone may be asleep;<br/>a missed call is a receipt, not a silence"
  end
`

/** D9 — the herdr landing strip. */
export const DIAGRAM_HERDR_ROUTE = `
flowchart TD
  Start(["miadi_herdr_route<br/>prompt · tab_label · workspace"])
  WS{"workspace<br/>resolvable?"}
  Env["MIADI_HERDR_WORKSPACE<br/>else focused workspace from<br/>herdr workspace list"]
  Tab["herdr tab create<br/>--workspace &lt;ws&gt; --label &lt;tab_label&gt; --no-focus"]
  Parse["parse result.tab.tab_id<br/>+ result.root_pane.pane_id"]
  Run["herdr pane run &lt;pane_id&gt;<br/>claude '&lt;escaped prompt&gt;'"]
  OK["{routed, workspace_id,<br/>tab_id, pane_id, label}"]
  Err["{&quot;error&quot;: …}<br/>herdr absent · workspace unresolvable<br/>· create/run failure"]
  Start --> WS
  WS -- yes --> Env --> Tab --> Parse --> Run --> OK
  WS -- no --> Err
  Tab -. failure .-> Err
  Run -. failure .-> Err
  classDef ok fill:#2a2a2a,stroke:#34d399,color:#f9f9f9
  classDef stop fill:#2a2a2a,stroke:#DC143C,color:#f9f9f9
  classDef plain fill:#eef4fa,stroke:#5a9ec6,color:#1c1c1c
  class OK ok
  class Err stop
  class Start,Env,Tab,Parse,Run plain
`
