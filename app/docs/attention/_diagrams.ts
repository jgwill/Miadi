/** The loop: an agent asks, one transaction serves human and agent doors. */
export const DIAGRAM_ATTENTION_LOOP = `graph TD
    AG["an agent, mid-work"] -->|passages attention add| F["attention.json<br/>in the episode folder<br/>(authoritative)"]

    F -->|project| W["medicine wheel<br/>one node per item"]
    F -->|receipt| R[".mw-attention.json"]

    F --> S["@miadi/inquiry-weave<br/>read + answer transaction"]
    S --> API["/api/chronicle/attention<br/>public GET · authorized POST"]
    S --> MCP["inquiry-weave-mcp<br/>list · get · answer"]
    API --> UI["@miadi/attention-ui<br/>host-driven React component"]
    UI --> M["/chronicle<br/>board + episode room"]
    W --> FW["forgewright<br/>chronicle view"]

    M --> P["the community reads"]
    M --> H["an authorized human answers"]
    MCP --> H
    H -->|one shared transaction| S
    S -->|atomic write| F

    classDef file fill:#fef3c7,stroke:#d97706,stroke-width:2px
    classDef surf fill:#d1fae5,stroke:#059669,stroke-width:2px
    classDef human fill:#e0e7ff,stroke:#4f46e5,stroke-width:2px
    class F,R file
    class M,FW,W,S,API,MCP,UI surf
    class H,P,AG human
`;
