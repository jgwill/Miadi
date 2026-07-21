/** D7 — three channels, two toolsets, eight tools. The webhook edge reaches only the read-only set. */
export const DIAGRAM_TIER_BINDING = `
flowchart LR
  CLI["cli"]
  TG["telegram"]
  WH["webhook<br/>outsider-authored text"]
  RO{{"miadi-readonly"}}
  FULL{{"miadi"}}
  T1["miadi_board_status"]
  T2["miadi_events_tail"]
  T3["miadi_api_read"]
  T4["miadi_event_append"]
  T5["miadi_api"]
  T6["miadi_episode_register"]
  T7["miadi_ilex_task"]
  T8["miadi_herdr_route"]
  CLI --> RO
  CLI --> FULL
  TG --> RO
  TG --> FULL
  WH --> RO
  RO --> T1
  RO --> T2
  RO --> T3
  FULL --> T4
  FULL --> T5
  FULL --> T6
  FULL --> T7
  FULL --> T8
  classDef trusted fill:#fef9e8,stroke:#d4a843,color:#1c1c1c
  classDef outsider fill:#2a2a2a,stroke:#DC143C,color:#f9f9f9
  classDef ro fill:#2a2a2a,stroke:#34d399,color:#f9f9f9
  classDef full fill:#2a2a2a,stroke:#d4a843,color:#f9f9f9
  classDef tool fill:#eef4fa,stroke:#5a9ec6,color:#1c1c1c
  class CLI,TG trusted
  class WH outsider
  class RO ro
  class FULL full
  class T1,T2,T3,T4,T5,T6,T7,T8 tool
  linkStyle 4 stroke:#DC143C,stroke-width:3px
`
