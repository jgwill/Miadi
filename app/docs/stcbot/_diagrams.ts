/**
 * Diagrams for the STC steering docs surface.
 *
 * Transcribed, not composed: every node below names a file that exists in this
 * repository. When a path here stops matching the tree, the drift is visible.
 */

/** The road a mention travels, from a GitHub event to keystrokes in a pane. */
export const DIAGRAM_MENTION_TRAVEL = `flowchart TB
  A["GitHub event<br/>issue opened / assigned / commented"] --> B["app/api/workflow/webhook/route.ts"]
  B --> C["lib/stc-bot-detector.ts<br/>detectMentions()"]
  C -->|"bot name becomes the event type"| D[".github-hooks/stcissue"]
  B -->|"plain event, workspace mapped"| E[".github-hooks/issues"]
  E -->|"rewrites eventType to issues.action"| F[".github-hooks/stc"]
  D --> F
  F --> G["append to STCISSUE.md<br/>and STC.md in the workspace"]
  F --> H["POST /api/stc/store-mention<br/>Redis stc:mention:*"]
  F --> I["POST /api/stc/steer"]
  I --> J["lib/stc/steering.ts<br/>composePrompt + prepareForTmux"]
  J --> K["resolveTmuxPane<br/>pins to the pane running claude"]
  K --> L["tmux send-keys -l, sleep 400ms, Enter"]
  L --> M["the seat reads its steering"]
  J --> N[".stc/dispatches.#lt;host#gt;.jsonl"]`

/** The nine live routes, grouped by what they actually do. */
export const DIAGRAM_ROUTES = `flowchart LR
  subgraph verb["The verb — delivery"]
    S1["POST /api/stc/steer<br/>types into tmux"]
  end
  subgraph noun["The noun — configuration"]
    S2["GET/PUT /api/stc/steering<br/>edits the prompt set"]
    S3["POST /api/stc/steering<br/>preview only, refuses to send"]
  end
  subgraph record["The record"]
    R1["POST /api/stc/store-mention"]
    R2["GET /api/stc/mentions"]
    R3["GET /api/stc/triage"]
    R4["GET /api/stc/stats"]
  end
  subgraph charts["The charts"]
    C1["GET/POST /api/stc/charts"]
    C2["GET /api/stc/jsonl · GET/POST /api/stc/chart-memory"]
  end
  S2 -.->|"shares steeringStatus()"| S1
  S3 -.->|"points the caller at"| S1
  S1 --> D1[".stc/dispatches.#lt;host#gt;.jsonl"]
  R1 --> D2["Redis stc:mention:*"]
  R3 --> D3["Redis stc:triage:*"]
  C1 --> D4[".coaia/*.jsonl in the workspace"]`

/** What a seat owes after it is steered, and which of those obligations are reachable. */
export const DIAGRAM_TRIAGE_LIFECYCLE = `flowchart TB
  A["steering arrives"] --> B["the seat triages"]
  B --> C["scripts/stc-triage-key.sh<br/>writes stc:triage:repo:seat:issue"]
  B --> D[".stc/drafts/<br/>text a human sends"]
  B --> E[".stc/briefs/<br/>work handed to a lane"]
  C --> F["GET /api/stc/triage"]
  F --> G["scripts/stc-outstanding.sh"]
  F --> H["scripts/stc-dispatch-work.sh"]
  F -.->|"no page fetches this"| I["the browser"]
  D -.->|"no route serves this"| I
  E -.->|"no route serves this"| I
  I:::gate
  classDef gate stroke-dasharray: 5 5`
