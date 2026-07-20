/** D11 — packages grouped by seam, with edges into the herd components standing on them. */
export const DIAGRAM_SUBSTRATE_SEAMS = `
flowchart LR
  subgraph Event["Event substrate"]
    HC["@miadi/hermes-conductor<br/>0.1.1"]
    HK["@miadi/hooks-core<br/>0.5.0"]
  end
  subgraph Ingress["Ingress"]
    HG["@miadi/hooks-gateway<br/>0.1.0 · not deployed"]
    A2A["@miadi/a2a-contracts<br/>0.1.1 · forward"]
    STC["@miadi/stcbots<br/>1.0.0"]
  end
  subgraph Reg["Registration"]
    IW["@miadi/inquiry-weave<br/>0.3.0"]
    PA["passages<br/>js 0.1.4"]
    EM["@miadi/episodic-memory-schema<br/>0.2.0"]
  end
  subgraph Nav["Navigator"]
    TI["@miadi/tide + tide-contract<br/>0.2.1"]
    PI["@miadi/plan-insight<br/>0.3.1"]
  end
  Plugin{{"miadi plugin<br/>board · events · api · register"}}
  Deleg{{"receipted delegation<br/>ilex_oneshot · miadi_ilex_task"}}
  Route{{"miadi_herdr_route"}}
  MW[("medicine-wheel<br/>service")]
  HC ==> Plugin
  HC ==> Deleg
  HK --> Plugin
  IW --> MW
  PA --> MW
  PI --> MW
  Plugin --> MW
  TI -. "convergence target" .-> Route
  classDef event fill:#2a2a2a,stroke:#34d399,color:#f9f9f9
  classDef fwd fill:#2a2a2a,stroke:#E8E8E8,color:#f9f9f9
  classDef reg fill:#eef4fa,stroke:#5a9ec6,color:#1c1c1c
  classDef herd fill:#2a2a2a,stroke:#d4a843,color:#f9f9f9
  class HC,HK event
  class HG,A2A,STC fwd
  class IW,PA,EM,TI,PI reg
  class Plugin,Deleg,Route herd
`
