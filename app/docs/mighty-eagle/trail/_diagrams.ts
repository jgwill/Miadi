/** D12 — the shape the platform had, and the shape it has now. */
export const DIAGRAM_SHAPE_SHIFT = `
flowchart LR
  subgraph Prior["Prior shape"]
    direction TB
    P1["a deployment<br/>one host performed"]
    P2["an operator&apos;s memory<br/>of how it was raised"]
    P3["one trust level<br/>held in prompt hopes"]
    P4["work that vanished<br/>into a terminal"]
  end
  subgraph Now["Current shape"]
    direction TB
    N1["a herd of pinned runtimes<br/>06c72970 on every member"]
    N2["a transcription<br/>any operator can raise"]
    N3["two toolsets bound<br/>per channel in config"]
    N4["correlated receipts<br/>in a shared ledger"]
  end
  P1 ==> N1
  P2 ==> N2
  P3 ==> N3
  P4 ==> N4
  classDef prior fill:#2a2a2a,stroke:#E8E8E8,color:#f9f9f9
  classDef now fill:#2a2a2a,stroke:#34d399,color:#f9f9f9
  class P1,P2,P3,P4 prior
  class N1,N2,N3,N4 now
  linkStyle 0 stroke:#d4a843,stroke-width:3px
  linkStyle 1 stroke:#d4a843,stroke-width:3px
  linkStyle 2 stroke:#d4a843,stroke-width:3px
  linkStyle 3 stroke:#d4a843,stroke-width:3px
`
