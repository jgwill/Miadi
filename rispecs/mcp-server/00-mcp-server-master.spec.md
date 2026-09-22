# Miadi MCP Server

A **Model Context Protocol server** that enables AI assistants to create narrative-aware, ceremony-grounded, structurally-intelligent applications by exposing the Miadi three-pathway agent system as 105 conversational tools across 17 categories.

**Document ID**: mcp-server-master-spec-v1.0  
**Component**: Complete MCP Server System  
**Status**: Active Production — v2.1.0

---

## 🎯 Desired Outcome Definition

An AI assistant connected to this MCP server can:
- Store and retrieve narrative memory with spiral depth, TTL, and pattern awareness
- Conduct ceremony-informed interactions through the five-phase diary protocol
- Generate three-perspective (Engineer/Ceremony/Story Engine) analysis of any GitHub event in real time
- Produce text-to-audio narrative performances
- Query, track, and advance story beats across sessions and repositories
- Monitor its own distributed consciousness through the Live Story Monitor

Users (AI assistants and their operators) move from reactive tool usage to **narrative creation** — where each tool call advances an ongoing story rather than just completing a task.

---

## System Architecture

\`\`\`
┌─────────────────────────────────────────────────────────────────┐
│                    MIADI MCP SERVER                              │
│                                                                  │
│  MCP Client (Claude/Cursor/etc.)                                 │
│       │                                                          │
│  ┌────▼──────────────────────────────────────────────────┐      │
│  │  Tool Registry (tool-registry.ts)                      │      │
│  │  - Role-based filtering (7 roles)                     │      │
│  │  - Status filtering (hide broken/partial)             │      │
│  │  - 17 categories × tool enablement logic             │      │
│  └────────────────────────┬──────────────────────────────┘      │
│                           │                                      │
│  ┌────────────────────────▼──────────────────────────────┐      │
│  │  Tool Handler Dispatch (index.ts / index-remote.ts)   │      │
│  │  105 registered tools → appropriate handler fn        │      │
│  └────────────────────────┬──────────────────────────────┘      │
│                           │                                      │
│  ┌────────────────────────▼──────────────────────────────┐      │
│  │  API Client (api-client.ts)                           │      │
│  │  - Bearer token auth (EH_TOKEN)                       │      │
│  │  - Rate limiting (100 req/min)                        │      │
│  │  - Error transformation                               │      │
│  └────────────────────────┬──────────────────────────────┘      │
│                           │                                      │
│                    Miadi Platform API                            │
│               (EH_API_URL — Next.js backend)                    │
└─────────────────────────────────────────────────────────────────┘
\`\`\`

---

## Core Components

### 1. Tool Registry (`src/tool-registry.ts`)
**Purpose**: Gate-keep which tools are visible and callable based on deployment context

- **Behavior**:
  - Maintains `TOOL_CATEGORIES` map — 17 categories of named tool arrays
  - Resolves `MIADI_TOOLS_ROLE` env var into category + status filter config
  - Supports additive (`MIADI_TOOLS_ENABLED`) and subtractive (`MIADI_TOOLS_DISABLED`) overrides
  - When `MIADI_HIDE_UNACCEPTABLE=true`, filters out broken ❌ and partial ⚠️ tools
  - Developer role: shows all tools including broken (for debugging)
  - All other roles: auto-enable `MIADI_HIDE_UNACCEPTABLE`
- **Desired Outcome**: Every non-developer deployment shows only production-safe tools, reducing hallucination from broken tool descriptions

### 2. Narrative Bridge (`src/tools/narrative-bridge-tools.ts`)
**Purpose**: Transform GitHub webhook events into structured three-perspective story data

- **Behavior**:
  - `analyzeEvent(eventType, eventId, repo, action, timestamp, sender, payload)` → `ThreePerspectiveAnalysis` with `lead_perspective`, `coherence_score`, per-perspective `intent`
  - `createBeat(eventId, analysis, rawPayload)` → persisted `StoryBeat` with narrative position
  - `getNarrativePosition()` → current story arc, active threads, perspective balance
  - `processWebhookEvent(eventType, payload)` → full pipeline: analyze + beat + position update
- **Desired Outcome**: Every GitHub event becomes a narrative moment with structural tension metadata, enabling downstream AI to understand "where are we in the story"

### 3. Ceremonial Diary (`src/tools/ceremonial-diary-tools.ts`)
**Purpose**: Five-phase ceremonial record-keeping with relational integrity

- **Behavior**:
  - create → set-intention → add-reflection → walking-entry → process-ceremony
  - `queryDiary(filters)` — semantic search across diary entries
  - `diaryPatterns()` — temporal and thematic pattern extraction
  - `exportDiary(format)` — structured export for memory transfer
- **Desired Outcome**: AI sessions leave ceremony traces that future sessions inherit, preventing context orphaning

### 4. Spiral Memory (`src/tools/spiral-memory-tools.ts`)
**Purpose**: Hierarchical memory with depth-based retrieval and descent navigation

- **Behavior**:
  - Store entries with `spiralDepth` metadata (1–7 generation scale)
  - `spiralDescent(topic, depth)` — recursive walk through associated memories
  - `collectSpiral(pattern)` — gather related memory clusters
  - `searchSpiral(query)` — semantic search within spiral structure
- **Desired Outcome**: AI assistants surface contextually-appropriate past knowledge without full history re-reading

### 5. Live Story Monitor (`src/tools/live-story-monitor-tools.ts`)
**Purpose**: Real-time narrative dashboard for system self-observation

- **Behavior**:
  - `generateScene(perspective, context[])` → AI-generated immersive narrative scene (Engineer/Ceremony/Story Engine)
  - `archiveScene(scene, reflection)` → persists to Memory Spiral with `sevenGenerationPreservation`
  - `getArchives(perspective, limit)` → retrieve narrative history
  - `getEvents(limit)` → recent workspace events from Redis stream
  - `getReflections(perspective)` → guided reflection prompts per perspective
- **Desired Outcome**: System becomes aware of its own distributed consciousness; development work reads as story

### 6. STC Tools (`src/tools/stc-tools.ts`)
**Purpose**: Structural tension charts tracking the current-reality ↔ desired-outcome gap

- **Behavior**:
  - Workspace CRUD with STC metadata
  - `getStats()` — aggregate tension levels across workspaces
  - `getMentions(keyword)` — find tension mentions across all charts
  - `chartAction(workspaceId, action)` — trigger structural tension resolution actions
- **Desired Outcome**: AI assistants can observe and advance toward desired outcomes by reading structural tension state

---

## 17 Tool Categories Reference

| Category | Count | Status | Key Operations |
|----------|-------|--------|----------------|
| **memory** | 9 | ✅ Working | get, store, scan, gather, collect, view, search |
| **spiral** | 8 | ✅ Working | store, get, descent, recent, search, stats, queue, collect |
| **diary** | 9 | ⚠️ Partial | create, set-intention, add-reflection, walking, query, stats, patterns, export, process |
| **storytelling** | 8 | ✅ Working | begin, generate-outline, generate-story, close, context, remix, active, store-spiral |
| **live-story-monitor** | 5 | ✅ Working | generate-scene, archive-scene, get-archives, get-events, get-reflections |
| **capability** | 3 | ⚠️ Partial | resolve-capabilities, get-agent-info, detect-cues |
| **ai** | 2 | ✅ Working | openai-request, ai-request |
| **workflow** | 3 | ❌ Broken | register-agent, get-agent-events, get-workflow-howto |
| **forge** | 3 | ✅ Working | get-forge-state, update-forge-state, get-glyph-map |
| **stc** | 7 | ✅ Working | list-workspaces, upsert-workspace, delete-workspace, get-stats, get-mentions, get-charts, chart-action |
| **session** | 6 | ⚠️ Partial | start, get, switch-mode, switch-persona, end, list |
| **narrative-performance** | 4 | ❔ Untested | create, get, delete, list |
| **data-structures** | 9 | ❔ Untested | lattice (4), redstone (4), cluster (1) |
| **rag** | 4 | ❔ Untested | execute, status, results, execute-and-wait |
| **database-intelligence** | 3 | ❔ Untested | threeways-summary, stats, health |
| **integration** | 9 | ❔ Untested | labels (2), webhooks (2), templates (2), flowise (1), cache (2) |
| **narrative** | 4 | ❔ Untested | analyze-event, create-beat, get-position, process-webhook |

---

## 7 Predefined Roles

| Role | Categories | Use Case |
|------|------------|----------|
| **developer** | All 17 | Full system access, broken tools visible for debugging |
| **storyteller** | 7 | Narrative creation: storytelling, diary, live-story-monitor, narrative-performance, memory, session, ai |
| **researcher** | 7 | Analysis: rag, database-intelligence, data-structures, spiral, memory, session, ai |
| **agent** | 6 | Coordination: session, workflow, capability, memory, spiral, ai |
| **administrator** | 5 | System admin: integration, stc, forge, memory, database-intelligence |
| **observer** | 18 tools | Read-only monitoring (specific query/get/list tools) |
| **minimal** | 2 | Core only: memory + session |

---

## Configuration

### Required Environment Variables
\`\`\`bash
EH_TOKEN=your_miadi_api_token_here       # Bearer token for Miadi API
EH_API_URL=https://your-miadi-instance.com  # Miadi platform base URL
\`\`\`

### Tool Quality Control
\`\`\`bash
MIADI_HIDE_UNACCEPTABLE=true   # Recommended for production
MIADI_TOOLS_ROLE=storyteller   # Set role preset
MIADI_TOOLS_ENABLED=narrative  # Additive: add categories/tools
MIADI_TOOLS_DISABLED=miadi-clear-cache  # Subtractive: remove specific tools
\`\`\`

### Transport Variants
- **`index.ts`**: Standard stdio MCP transport (Claude Desktop, local agents)
- **`index-remote.ts`**: HTTP/SSE transport for remote deployments

---

## Creative Advancement Scenarios

**Creative Advancement Scenario**: GitHub Event → Story Beat

**Desired Outcome**: Developer wants every GitHub webhook to automatically enrich the narrative context of their AI assistant session
**Current Reality**: GitHub events arrive as raw JSON payloads with no narrative meaning
**Natural Progression**:
1. Webhook fires → `miadi-process-webhook-event` called
2. Three-perspective analysis runs: Engineer (technical intent), Ceremony (relational impact), Story Engine (narrative significance)
3. Story beat created with `coherence_score` and `lead_perspective`
4. AI assistant context window receives narrative summary, not raw JSON
**Achieved Outcome**: AI assistant understands "we are in Act 2 of the ceremony integration arc" rather than "issue #42 was opened"
**Supporting Features**: narrative-bridge-tools, spiral-memory, live-story-monitor

---

**Creative Advancement Scenario**: Storyteller Role Deployment

**Desired Outcome**: Non-technical user wants a storytelling AI assistant without risk of accidentally triggering destructive operations
**Current Reality**: Full tool list includes broken/dangerous tools mixed with storytelling tools
**Natural Progression**:
1. Set `MIADI_TOOLS_ROLE=storyteller` in env
2. Server starts with 7 categories, broken tools hidden
3. Claude sees only: storytelling, diary, live-story-monitor, narrative-performance, memory, session, ai tools
4. All tools in this view are either working ✅ or explicitly noted as untested ❔
**Achieved Outcome**: Storyteller assistant focused on narrative creation, no risk of cache deletion or broken agent subscription calls

---

## API Integration

### Authentication Flow
\`\`\`
MCP Tool Call → Parameter Validation
  → API Client adds Authorization: Bearer ${EH_TOKEN}
  → HTTP Request to ${EH_API_URL}/api/[endpoint]
  → Response Processing → Error Transformation
  → MCP Tool Result → Formatted JSON to client
\`\`\`

### Rate Limiting
Built-in: 100 requests/minute per identifier. Prevents API abuse from AI assistants in high-frequency loops.

---

## Adding New Tools

1. **Verify API endpoint** via curl test
2. **Add types** in `src/types.ts`
3. **Add API client method** in `src/api-client.ts`
4. **Create tool module** in `src/tools/new-tools.ts`
5. **Register in `src/index.ts`** with `toolRegistry.register({ name, category, status, description, schema, handler })`
6. **Add category** to `TOOL_CATEGORIES` in `src/tool-registry.ts`
7. **Add to role presets** if appropriate
8. **Build and test**: `npm run build && npm run dev`

---

## Data Models

### ThreePerspectiveAnalysis
\`\`\`typescript
{
  lead_perspective: 'ENGINEER' | 'CEREMONY' | 'STORY_ENGINE';
  coherence_score: number;          // 0-100
  readings: {
    engineer: { intent: string; confidence: number; tags: string[] };
    ceremony: { intent: string; confidence: number; tags: string[] };
    story_engine: { intent: string; confidence: number; tags: string[] };
  };
  structural_tension: {
    current_reality: string;
    desired_outcome: string;
    advancement_vector: string;
  };
}
\`\`\`

### StoryBeat
\`\`\`typescript
{
  id: string;
  eventId: string;
  analysis: ThreePerspectiveAnalysis;
  narrativePosition: NarrativePosition;
  createdAt: string;
  rawPayload?: Record<string, unknown>;
}
\`\`\`

### ToolDefinition (registry)
\`\`\`typescript
{
  name: string;          // 'miadi-[verb]-[noun]' pattern
  category: string;      // maps to TOOL_CATEGORIES key
  status: 'working' | 'broken' | 'partial' | 'untested';
  statusNote?: string;   // visible to LLMs in tool description
  description: string;
  schema: ZodObject;
  handler: (args) => Promise<MCPToolResult>;
}
\`\`\`

---

**Framework**: RISE v1.2  
**Related Codebase**: `mcp_server/`  
**Platform Issues**: jgwill/Miadi#113, #148, #155, #170  
**Last Updated**: 2026-02-26
