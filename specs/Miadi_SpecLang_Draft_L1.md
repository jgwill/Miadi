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
```mermaid
flowchart TD
    GitHub["GitHub<br/>Event"] -->|POST| Webhook[/api/workflow/webhook]
    Webhook -->|validate signature| Validation{{Validate}}
    Validation -->|store raw event| Raw["redis key: github:webhook:<ts>"]
    Validation -->|transform via ETL| ETL[GitHubWebhookETL]
    ETL --> Struct["redis key: Workspace.<owner>.<repo>:<type>.<ts>"]
    Struct --> Queue["redis list: github:events:queue"]
    Agents[Spiral Agents] -->|LPOP| Queue
    Agents --> Dashboard[Workflow Dashboard]
```

### Diagram 2 – Session API Endpoints Flow
```mermaid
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
```

### Diagram 3 – Workflow CLI Happy Path
```mermaid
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
```

---

> **End of Draft L1** – ready for Phase 2 refinement. 