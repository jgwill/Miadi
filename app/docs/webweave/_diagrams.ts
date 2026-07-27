/**
 * D1 — where the facade sits, and what it deliberately leaves alone.
 *
 * One diagram carries both questions on purpose: the family (Python
 * implementation, its MCP, the TypeScript facade, the consumers) and the
 * status (solid emerald = proven today, dotted amber = deliberately absent).
 */
export const DIAGRAM_WEBWEAVE_PLACEMENT = `
flowchart TD
  PY["miadi-webweave 0.7.0<br/>Python · drives a real Chrome over CDP"]
  MCP["miadi-webweave-mcp 0.3.0<br/>35 webweave_* tools"]
  TS["@miadi/webweave 0.1.0<br/>TypeScript facade"]
  OK["session resolution<br/>4 exports · 8 tests · no browser"]
  APP["Miadi surfaces<br/>app/ · @miadi/* packages"]
  NO["read · write<br/>deliberately absent"]
  FIX{{"note-id → URL<br/>an unwritten lookup"}}
  PY --> MCP
  PY --> TS
  TS ==> OK
  OK ==> APP
  TS -. "not wrapped" .-> NO
  NO -. "waits on" .-> FIX
  FIX -. "belongs here" .-> PY
  MCP -. "same lookup" .-> FIX
  classDef impl fill:#eef4fa,stroke:#5a9ec6,color:#1c1c1c
  classDef facade fill:#2a2a2a,stroke:#d4a843,color:#f9f9f9
  classDef works fill:#2a2a2a,stroke:#34d399,color:#f9f9f9
  classDef absent fill:#fef9e8,stroke:#d4a843,color:#1c1c1c
  class PY,MCP impl
  class TS facade
  class OK,APP works
  class NO,FIX absent
  linkStyle 2,3 stroke:#34d399,stroke-width:3px
  linkStyle 4,5,6,7 stroke:#d4a843,stroke-width:2px
`
