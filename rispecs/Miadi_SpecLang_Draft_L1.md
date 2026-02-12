# Miadi SpecLang Draft L1 – Discovery (Session & Workflow Subsystem)

## A. Core Application Intent
- **Empower developers & storytellers** to orchestrate *Spiral Agents* that process GitHub activity, maintain conversational sessions, and craft narrative insights.
- **Target Users**: Indie hackers, narrative-driven teams, and AI-assisted DevOps engineers seeking rich project storytelling.
- **Value Proposition**: Turns raw repository events into structured memories and engaging dashboards, giving projects a living narrative while simplifying workflow automations.

## B. User Experience Flows
### 1. GitHub → Webhook ETL → Redis → Agents
See *Diagram 1*.

### 2. Session Lifecycle
See *Diagram 2* for request/response paths across `/api/session/*` routes.

### 3. Workflow CLI Journey
See *Diagram 3* outlining user prompts and API interactions.

## C. Feature Inventory
| Category | Feature | Primary Files | User Intent |
|----------|---------|---------------|-------------|
| **Core** | GitHub Webhook ingestion & validation | `app/api/workflow/webhook/route.ts` | Capture repository activity as memories |
|          | Webhook ETL transformer | `lib/github-webhook-etl.ts` | Normalize events for agents |
|          | Session creation/management API | `app/api/session/*` | Maintain conversational context |
|          | Workflow Dashboard UI | `app/docs/usage/workflow-dashboard/page.tsx` | Visualise workflow health |
| **Supporting** | Workflow CLI utility | `scripts/workflow-cli.sh` | Local testing & admin actions |
|               | Upstash Workflow client helpers | `lib/workflow-client.ts` | Trigger & notify workflows |
| **Edge Cases** | Voice & Walking notes endpoints | `app/api/session/voice`, `walk` | Multimodal session data |
|                | QStash scheduling | CLI + `/api/workflow/qstash` | Delayed or cron tasks |

## D. Aspirational & Creative Goals
- Craft a *living narrative* out of code activity, transforming dev events into story arcs.
- Encourage **agent collaboration** by sharing structured memories through Redis.
- Offer a *delightful CLI* and **dashboard** that feel more like a game than admin tooling.

## E. Technical Patterns Worth Preserving
1. **Structured Redis Keys**: `Workspace.<owner>.<repo>:issue.<num>.<ts>` ensures discoverability.
2. **TTL-based Memory Hygiene** to balance long-term stories vs short-lived raw events.
3. **ETL as Single Source of Truth** separating raw → friendly transformation.
4. **CLI Colour & UX Patterns** provide accessible onboarding.

---

## Intent Extraction Samples
| Component | User Intent | Behavioural Intent | Experience Intent |
|-----------|-------------|--------------------|-------------------|
| Webhook Endpoint | Automate capturing repo activity | Validate signature, persist, enqueue | *Trust & transparency* that nothing is lost |
| Session Start | Begin new contextual dialogue | Create session key, return id & context | *Instant readiness* to chat |
| Dashboard Refresh | Monitor live workflows | Poll counts & statuses, animate changes | *Confidence* in system health |

---

## Appendix – Diagrams

### Diagram 1 – Webhook ETL & Redis Memory Keys
\`\`\`mermaid
flowchart TD
    GitHub["GitHub<br/>Event"] -->|POST| Webhook[/api/workflow/webhook]
    Webhook -->|validate signature| Validation{{Validate}}
    Validation -->|store raw event| Raw["redis key: github:webhook:<ts>"]
    Validation -->|transform via ETL| ETL[GitHubWebhookETL]
    ETL --> Struct["redis key: Workspace.<owner>.<repo>:<type>.<ts>"]
    Struct --> Queue["redis list: github:events:queue"]
    Agents[Spiral Agents] -->|LPOP| Queue
    Agents --> Dashboard[Workflow Dashboard]
\`\`\`

### Diagram 2 – Session API Endpoints Flow
\`\`\`mermaid
flowchart TD
    Client -- "POST /start" --> Start[/api/session/start]
    Start --> RedisSess[(Session KV)]
    Client -- "GET /current" --> Current[/api/session/current]
    Current --> RedisSess
    Client -- "PUT /switch-mode" --> SwitchMode[/api/session/switch-mode]
    SwitchMode --> RedisSess
    Client -- "PUT /switch-persona" --> SwitchPersona[/api/session/switch-persona]
    SwitchPersona --> RedisSess
    Client -- "POST /content" --> ContentAPI[/api/session/content]
    ContentAPI --> RedisSess
    Client -- "POST /voice" --> VoiceAPI[/api/session/voice]
    VoiceAPI --> RedisSess
    Client -- "POST /walking" --> WalkingAPI[/api/session/walking]
    WalkingAPI --> RedisSess
    Client -- "DELETE /end" --> EndSess[/api/session/end]
    EndSess --> RedisSess
\`\`\`

### Diagram 3 – Workflow CLI Happy Path
\`\`\`mermaid
flowchart LR
    User --> CLI[workflow-cli.sh]
    CLI --> Env[Load .env]
    CLI --> Menu{Main Menu}
    Menu --> WebhookGuide[GitHub Webhook Guide]
    Menu --> AgentMgmt[Agent Management]
    Menu --> SessionMgmt[Session Management]
    Menu --> WorkflowEng[Workflow Engine]
    Menu --> StoryGen[Story Generation]
    AgentMgmt --> API1[(API Calls)]
    SessionMgmt --> API2[(API Calls)]
    WorkflowEng --> API3[(API Calls)]
    StoryGen --> API4[(API Calls)]
    API1 --> CLI
    API2 --> CLI
    API3 --> CLI
    API4 --> CLI
    CLI --> User
\`\`\`

---

## F. Story Generation & Narrative Performance Flows
This subsystem converts raw memories into written **stories** (`/api/workflow/story-generate`) and later into **audio performances** (`/api/narrative-performance/*`). It stitches GitHub activity → Agent narrative → Immersive playback for walking assimilation.

### Flow Overview (see *Diagram 4*)
1. **Key Aggregation** – `story-generate` scans Redis for relevant memory keys using topic/pattern heuristics.
2. **AI Composition** – Calls `/api/ai` to craft a story in a selected agent perspective.
3. **Redis Storage** – Story persisted under `Story.<topic>.<ts>` key.
4. **Performance Session** – User selects a story key, validator checks AVEN structure, then `/api/narrative-performance` spins up a session storing `performance:<uuid>`.
5. **Playback & Controls** – Session flows through initialize → section transitions → status updates, with slider-driven settings.

### Additional Feature Inventory Rows
| Category | Feature | Primary Files | User Intent |
|----------|---------|---------------|-------------|
| **Core** | Story Generation API | `app/api/workflow/story-generate/route.ts` | Summarise memories into readable narrative |
|          | Narrative Performance API | `app/api/narrative-performance/*` | Turn story keys into audio experiences |
|          | Narrative Performance UI | `app/narrative-performance/*.tsx` | Configure & play performances |
| **Supporting** | Redis Key Validator | `app/narrative-performance/redis-key-validator.tsx` | Ensure story key meets AVEN template |
|               | Performance Presets & Sliders | `performance-presets.tsx`, `sliders-guide.tsx` | Quick tuning of voice/music/breathing |

### Diagram 4 – Story Generation to Audio Performance Pipeline
\`\`\`mermaid
flowchart LR
    Memories["Redis keys: Workspace.*, github:webhook:*, etc"] --> StoryGen[/api/workflow/story-generate]
    StoryGen -->|scan & aggregate| KeysList[Key Data]
    StoryGen -->|prompt| AI[(/api/ai LLM)]
    AI -->|story text| StoryKey["Redis key: Story.<topic>.<ts>"]
    User --> Validator[Redis Key Validator]
    Validator -->|valid key| PerfStart[/api/narrative-performance]
    PerfStart --> PerfSess[(performance:<uuid>)]
    Controls[Sliders/Presets UI] -->|update| PerfSettings[/api/narrative-performance/update-settings]
    PerfSess --> PerfInit[/api/narrative-performance/initialize]
    PerfSess --> PerfTrans[/api/narrative-performance/transition]
    PerfSess --> PerfStatus[/api/narrative-performance/update-status]
    PerfSess --> AudioOut[Immersive Playback]
\`\`\`

---

## G. Relation to LuminaCode (RISE) Principles

*   **Creative Orientation:** The entire system is designed to transform raw data (GitHub events) into structured memories and engaging narratives, fostering a creative process of storytelling from code activity. The "Spiral Agents" are central to this creative enablement.
*   **Structural Tension Dynamics:** The workflow from raw events to refined stories and audio performances inherently creates and resolves structural tension. The system moves from a current reality of disparate data points to a desired outcome of coherent, performable narratives. TTL-based memory management also reflects the dynamic tension between transient and persistent information.
*   **Advancing Patterns:** By focusing on a "living narrative" and enabling "agent collaboration," the architecture promotes continuous development and insight generation, building upon previous interactions and data rather than repeating cycles.
*   **Desired Outcome Definition:** The "Core Application Intent" and "Aspirational & Creative Goals" clearly articulate the desired outcomes of empowering users to orchestrate agents, craft narratives, and gain insights from project activity.
*   **Ceremonial Technology:** The concept of "Spiral Agents," "narrative insights," and transforming technical events into "story arcs" elevates the interaction with technology beyond mere utility, hinting at a more profound, almost ceremonial engagement with the project's evolving story.

---

> **Phase-1 coverage extended** – Story Generation & Narrative Performance now documented for subsequent refinement.

---

> **End of Draft L1** – ready for Phase 2 refinement.
