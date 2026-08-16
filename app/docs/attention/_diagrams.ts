/** The loop: an agent asks, the file holds, two surfaces render, a human answers. */
export const DIAGRAM_ATTENTION_LOOP = `graph TD
    AG["an agent, mid-work"] -->|passages attention add| F["attention.json<br/>in the episode folder<br/>(authoritative)"]

    F -->|project| W["medicine wheel<br/>one node per item"]
    F -->|receipt| R[".mw-attention.json"]

    F --> M["/chronicle<br/>board + episode room"]
    W --> FW["forgewright<br/>chronicle view"]

    M --> H["the human answers"]
    H -->|passages attention answer| F

    classDef file fill:#fef3c7,stroke:#d97706,stroke-width:2px
    classDef surf fill:#d1fae5,stroke:#059669,stroke-width:2px
    classDef human fill:#e0e7ff,stroke:#4f46e5,stroke-width:2px
    class F,R file
    class M,FW,W surf
    class H,AG human
`
