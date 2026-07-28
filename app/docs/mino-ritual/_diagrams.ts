/**
 * Diagrams for /docs/mino-ritual. Hand-authored mermaid, kept beside the page.
 *
 * The circle is drawn as a cycle rather than a pipeline on purpose: the day
 * returns to where it began, and the day file written at NORTH is the same file
 * the next morning's EAST reads first.
 */

export const DIAGRAM_RITUAL_CIRCLE = `flowchart LR
  subgraph EAST["🌅 EAST — Open"]
    E1["read docs/days/&lt;newest&gt;"] --> E2["read the branch it names"]
    E2 --> E3["report where we start"]
  end

  subgraph SOUTH["🔥 SOUTH — Carry over"]
    S1["fetch . yesterday:main"] --> S2["push origin main"]
    S2 --> S3["cut + push today's branch"]
  end

  subgraph WEST["🌊 WEST — Work"]
    W1["mention typed into the pane"] --> W2["do that seat's work"]
    W2 --> W3["stc-triage-key.sh → stc:triage:*"]
    W3 --> W4{"touched app/ lib/ config/ ?"}
    W4 -- yes --> W5["pnpm build · restart · curl the route"]
    W4 -- no --> W6["carry on"]
  end

  subgraph NORTH["❄️ NORTH — Close"]
    N1["write docs/days/&lt;today&gt;.md"] --> N2["commit · push · git ls-tree"]
    N2 --> N3["diary to ~/workspace/.mino/"]
    N3 --> N4["artifact layer, newest at top"]
  end

  E3 -.->|"human reads it back"| S1
  S3 --> W1
  W5 --> N1
  W6 --> N1
  N4 -.->|"tomorrow morning"| E1

  classDef east fill:#fdf4e0,stroke:#b4871f,color:#5a430f
  classDef south fill:#fbeceb,stroke:#a8443a,color:#5c2420
  classDef west fill:#eef1f4,stroke:#3b4450,color:#242a31
  classDef north fill:#eef3f4,stroke:#6e858c,color:#33454a
  classDef gate fill:#fff8e6,stroke:#d99a1f,color:#5a430f

  class E1,E2,E3 east
  class S1,S2,S3 south
  class W1,W2,W3,W5,W6 west
  class N1,N2,N3,N4 north
  class W4 gate
`
