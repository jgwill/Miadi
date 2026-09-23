/** One reference, one resolver, three consumers — SPEC-TERMINAL.md v1.2. */
export const DIAGRAM_ONE_RESOLVER = `graph TD
    REF["miadi-chronicle:311/state-machine<br/>(rootless, host-free)"]

    REF --> RES["@miadi/inquiry-weave<br/>parse + resolve"]

    RES --> T["terminal<br/>inquiry-weave resolve"]
    RES --> H["HTTP<br/>/api/chronicle/resolve"]
    RES --> A["articles prose<br/>chip · diagram · inventory"]

    T --> D1["room · local / tailnet / public"]
    H --> D1
    A --> D1
    RES --> D2["wheel · node / graph / relations"]
    RES --> D3["file · the bytes on this disk"]

    classDef ref fill:#fef3c7,stroke:#d97706,stroke-width:2px
    classDef res fill:#d1fae5,stroke:#059669,stroke-width:2px
    classDef door fill:#f5f5f5,stroke:#a3a3a3,stroke-width:1px
    class REF ref
    class RES res
    class D1,D2,D3 door
`

/** Why the plugin exists although OSC 8 also does — Terminator's two click paths. */
export const DIAGRAM_TWO_CLICK_PATHS = `graph LR
    OSC["OSC 8 hyperlink<br/>(emitted by resolve)"] --> P1["open_url(prepare=false)"]
    P1 --> X["xdg-open"]

    RGX["bare miadi-chronicle:311<br/>in a git log, a grep hit,<br/>an agent's raw text"] --> P2["open_url(prepare=true)"]
    P2 --> PLG["url_handler plugin"]
    PLG --> W["miadi-chronicle-open<br/>→ /api/chronicle/open"]
    W --> X

    classDef osc fill:#e0e7ff,stroke:#4f46e5,stroke-width:2px
    classDef rgx fill:#d1fae5,stroke:#059669,stroke-width:2px
    class OSC,P1 osc
    class RGX,P2,PLG,W rgx
`
