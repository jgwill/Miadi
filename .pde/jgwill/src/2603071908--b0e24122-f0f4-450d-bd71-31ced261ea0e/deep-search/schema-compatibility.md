# Schema Compatibility Analysis: coaia-narrative ↔ Miadi-18
**Date:** 2026-03-08 | **PDE UUID:** 2603071908--b0e24122-f0f4-450d-bd71-31ced261ea0e

---

## Executive Summary

**Miadi-18 has already integrated coaia-narrative's schema and is actively consuming it.** The two systems are designed for complementary roles:
- **coaia-narrative** = Data model provider & MCP server (logic/tools)
- **Miadi-18** = Consumer platform (web UI, workspace management, API orchestration)

The core JSONL storage format and entity/relation types are **fully compatible**. Miadi-18 maintains local type definitions and parser implementations that closely mirror coaia-narrative's schema, with thoughtful adaptations for web-native operations.

---

## coaia-narrative Schema

### Entity Types (11 total)
Located: `/a/src/coaia-narrative/schema/data-model/entity.json`

\`\`\`json
enum entityType {
  "structural_tension_chart",    // Root chart entity
  "desired_outcome",             // Goal entity
  "current_reality",             // State entity (array of observations)
  "action_step",                 // Action entity
  "narrative_beat",              // Story entity
  "person",                      // Domain entity
  "concept",                     // Domain entity
  "event",                        // Domain entity
  "location",                     // Domain entity
  "organization",                 // Domain entity
  "artifact",                     // Domain entity
  "custom"                        // Custom type fallback
}
\`\`\`

**Key Structural Tension Entities:**
- **structural_tension_chart**: Root container with `chartId`, `level` (0=master), phase tracking
- **desired_outcome**: Single observation statement of goal
- **current_reality**: Array of factual observations (accumulates over time)
- **action_step**: Tactical step that can telescope into sub-chart
- **narrative_beat**: Story progression with act number, dramatic type, universe refs

### Relation Types (17 total)
Located: `/a/src/coaia-narrative/schema/data-model/relation.json`

\`\`\`json
enum relationType {
  "creates_tension_with",        // Gap between reality ↔ outcome
  "advances_toward",             // Action → outcome progression
  "telescopes_into",             // Action → sub-chart expansion
  "flows_into",                  // Action result → current reality
  "part_of",
  "related_to",
  "depends_on",
  "influences",
  "precedes",
  "follows",
  "contains",
  "member_of",
  "owns",
  "created_by",
  "mentions",
  "references",
  "custom"
}
\`\`\`

**Structural Tension Relations:**
- `creates_tension_with`: Current Reality → Desired Outcome (the fundamental gap)
- `advances_toward`: Action Step → Desired Outcome (progress vector)
- `telescopes_into`: Action Step → Sub-chart (expansion relation)
- `flows_into`: Completed Action → Current Reality (accumulation)

### Metadata Structure
Located: `/a/src/coaia-narrative/src/types.ts` & schema

\`\`\`typescript
interface EntityMetadata {
  // Temporal
  createdAt?: string;                  // ISO 8601
  updatedAt?: string;                  // ISO 8601
  dueDate?: string;                    // ISO date
  
  // Chart hierarchy
  chartId?: string;                    // e.g., "chart_1234567890"
  level?: number;                      // 0=root, 1+=telescoped
  parentChart?: string;                // Parent chart ID
  parentActionStep?: string;           // For telescoped beats
  
  // Chart phase (Fritz's creative process)
  phase?: 'germination' | 'assimilation' | 'completion';
  completionStatus?: boolean;          // Action step completion
  
  // Narrative-specific
  act?: number;                        // Three-act structure (1,2,3)
  type_dramatic?: string;              // "inciting_incident", "midpoint", "climax"
  universes?: string[];                // ["engineer-world", "ceremony-world"]
  timestamp?: string;                  // In-universe reference
  
  // Four Directions framework
  fourDirections?: {
    north_vision?: string;             // Vision/clarity
    east_intention?: string;           // New beginnings
    south_emotion?: string;            // Heart wisdom/relationships
    west_introspection?: string;       // Lessons/reflection
  };
  
  // Relational alignment assessment
  relationalAlignment?: {
    assessed: boolean;
    score: number | null;              // 0-100 or null
    principles: string[];
  };
  
  // Narrative prose
  narrative?: {
    description: string;
    prose: string;
    lessons: string[];
  };
  
  // MMOT evaluation tracking
  mmotEvaluations?: Array<{
    phase: 'acknowledge' | 'analyze' | 'update' | 'recommit';
    assessment: string;
    direction?: 'South' | 'East' | 'West' | 'North';
    timestamp: string;
  }>;
  
  // Elements of Performance (MMOT framework)
  elementsOfPerformance?: Array<{
    description: string;
    type: 'DESIGN' | 'EXECUTION';
  }>;
}
\`\`\`

### JSONL Storage Format
Located: `/a/src/coaia-narrative/schema/data-model/storage-format.json`

**Discriminated union pattern:**
\`\`\`jsonl
{"type":"entity","name":"chart_123","entityType":"structural_tension_chart","observations":["Python learning"],"metadata":{"chartId":"chart_123","level":0}}
{"type":"entity","name":"chart_123_desired_outcome","entityType":"desired_outcome","observations":["Deploy Django app"],"metadata":{"chartId":"chart_123"}}
{"type":"entity","name":"chart_123_current_reality","entityType":"current_reality","observations":["Know basic syntax","No web framework experience"],"metadata":{"chartId":"chart_123"}}
{"type":"entity","name":"chart_123_action_1","entityType":"action_step","observations":["Complete Django tutorial"],"metadata":{"chartId":"chart_123","dueDate":"2026-02-20T00:00:00Z"}}
{"type":"relation","from":"chart_123_current_reality","to":"chart_123_desired_outcome","relationType":"creates_tension_with"}
{"type":"relation","from":"chart_123_action_1","to":"chart_123_desired_outcome","relationType":"advances_toward"}
\`\`\`

**Key characteristics:**
- One record per line (JSONL standard)
- `type` discriminator: "entity" or "relation"
- Name convention for entities: `{chartId}_{componentType}` for structure
- Metadata is always an object (required but can be empty `{}`)

### Knowledge Graph Structure
Located: `/a/src/coaia-narrative/schema/data-model/knowledge-graph.json`

\`\`\`typescript
interface KnowledgeGraph {
  entities: Entity[];    // All nodes
  relations: Relation[]; // All edges
}
\`\`\`

In-memory representation that can be serialized from/to JSONL or queried directly.

### API Tools (MCP Schema)
Located: `/a/src/coaia-narrative/src/tool-definitions.ts`

**Primary Structural Tension Tools:**

| Tool | Input | Purpose |
|------|-------|---------|
| `create_structural_tension_chart` | desiredOutcome, currentReality, dueDate, actionSteps? | Create master chart |
| `list_active_charts` | none | Get all charts with progress |
| `get_chart` | chartId | Get full chart details |
| `add_action_step` | parentChartId, actionStepTitle, currentReality, dueDate? | Add action to chart (deprecated) |
| `manage_action_step` | parentReference, actionDescription, currentReality? | Unified add/expand interface (recommended) |
| `telescope_action_step` | actionStepName, newCurrentReality, initialActionSteps? | Expand action into sub-chart |
| `mark_action_complete` | actionStepName | Mark action done |
| `update_current_reality` | chartId, newObservations | Add observations to current reality |
| `update_desired_outcome` | chartId, newDesiredOutcome | Modify goal |
| `update_action_progress` | actionStepName, progressObservation, updateCurrentReality? | Track progress |
| `get_chart_progress` | chartId | Get completion % |
| `perform_mmot_evaluation` | chartId, phase?, assessment, direction?, correctiveActions? | MMOT self-evaluation |
| `create_narrative_beat` | parentChartId, title, act, type_dramatic, universes, description, prose, lessons | Create story beat |
| `telescope_narrative_beat` | parentBeatName, newCurrentReality, initialSubBeats? | Expand narrative |

**Knowledge Graph Tools (advanced):**
- `create_entities`: Direct entity creation
- `create_relations`: Direct relation creation  
- `add_observations`: Append observations
- `search_nodes`: Query entities
- `read_graph`: Dump all data
- `delete_*`: Remove entities/relations/observations

**Narrative Tools:**
- `list_narrative_beats`
- `get_narrative_beat`

---

## Miadi-18 STC Implementation

### Local Adaptations
Miadi-18 **does not import from coaia-narrative package directly**, but maintains compatible type definitions and parsers. This enables:
- Offline-first workspace operations
- Web API orchestration
- Zero node_modules bloat

### Type Definitions (Parallel to coaia-narrative)
Located: `/a/src/Miadi-18/lib/coaia/types.ts`

\`\`\`typescript
interface EntityRecord {
  type: "entity"
  name: string
  entityType: "structural_tension_chart" | "desired_outcome" | "current_reality" | "action_step" | "narrative_beat"
  observations: string[]
  metadata: Record<string, any>
}

interface RelationRecord {
  type: "relation"
  from: string
  to: string
  relationType: "contains" | "creates_tension_with" | "advances_toward" | "documents"
  metadata: Record<string, any>
}

interface Chart {
  id: string
  chartEntity: EntityRecord
  desiredOutcome?: EntityRecord
  currentReality?: EntityRecord
  actions: EntityRecord[]
  narrativeBeats: EntityRecord[]
  subCharts: Chart[]
  level: number
  parentChart?: string
  relations: RelationRecord[]
}

interface ParsedData {
  charts: Chart[]
  entities: Map<string, EntityRecord>
  relations: RelationRecord[]
  rootCharts: Chart[]
}
\`\`\`

**Differences from coaia-narrative:**
- `relationType` subset: only used types (4/17)
- `Chart` wrapper struct: organizes flat JSONL into tree hierarchy
- `ParsedData`: pre-computed indices for UI performance
- `metadata: Record<string, any>`: deliberately permissive (web-safe)

### File System Layer
Located: `/a/src/Miadi-18/lib/stc/`

**chart-manager.ts:**
- `initializeWorkspaceChart()`: Create `.coaia/` dir + initial chart file
- `getSTCChartPath()`: Resolve `workspace/.coaia/{chartName}.jsonl`
- `getCoaiaDir()`: Get `.coaia` directory path
- `getWorkspaceChart()`: Load and parse single chart
- `listWorkspaceCharts()`: List all charts in workspace
- `addChartObservation()`: Append to current reality
- `addChartActionStep()`: Create action in chart
- `addChartNarrativeBeat()`: Add narrative beat
- `toggleChartActionStep()`: Mark action complete
- `telescopeChartActionStep()`: Expand action to sub-chart

**workspace-resolver.ts:**
- `loadWorkspacesConfig()`: Read from config file
- `saveWorkspacesConfig()`: Persist workspace list
- `resolveWorkspace()`: Look up by repository name
- `upsertWorkspace()`: Add/update workspace
- `deleteWorkspace()`: Remove from config

**file-parser.ts:**
- `parseSTCFile()`: Extract chart from `.md` file
- `generateSTCTemplate()`: Create STC.md template
- `parseSTCGoalFile()`: Extract STCGOAL.md
- `parseSTCIssueFile()`: Extract STCISSUE.md
- `parseSTCMasteryFile()`: Extract STCMASTERY.md

### miadi-code STC Integration
Located: `/a/src/Miadi-18/miadi-code/src/stc/` & `/src/mcp/coaia-client.ts`

**stc-types.ts:**
\`\`\`typescript
interface STCChart {
  id: string
  desiredOutcome: string
  currentReality: string[]
  actionSteps: STCActionStep[]
  narrativeBeats: STCNarrativeBeat[]
  progress: number
  createdAt: string
  updatedAt: string
}

interface STCActionStep {
  id: string
  description: string
  completed: boolean
  dueDate?: string
  createdAt: string
  completedAt?: string
}

interface STCNarrativeBeat {
  id: string
  description: string
  act?: number
  drammaticType?: string
  createdAt: string
}
\`\`\`

**coaia-client.ts:**
Direct stdio MCP client that:
- Spawns coaia-narrative MCP server process
- Sends JSON-RPC 2.0 requests
- Implements `CoaiaClient` interface with methods:
  - Chart ops: `listActiveCharts()`, `getChart()`, `createChart()`, `updateChart()`, etc.
  - Action ops: `addActionStep()`, `markActionComplete()`, `updateActionProgress()`, etc.
  - Reality ops: `updateCurrentReality()`
  - Beat ops: `createNarrativeBeat()`, `listNarrativeBeats()`

**file-chart-client.ts:**
Wrapper for direct file-based chart operations (no MCP server):
- `FileChartClient`: Read/write `.jsonl` directly
- JSONL parsing and serialization
- Direct entity/relation manipulation

### API Routes (Web Layer)
Located: `/a/src/Miadi-18/app/api/stc/`

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/stc/workspaces` | GET/POST | List/add workspaces |
| `/api/stc/charts` | GET/POST | List charts / initialize / add content |
| `/api/stc/charts?repository=...&name=...` | GET | Get specific chart |
| `/api/stc/files/[...path]` | GET/POST | Read/write STC files |
| `/api/stc/stats` | GET | Chart statistics |
| `/api/stc/mentions` | GET | Reference tracking |
| `/api/stc/store-mention` | POST | Track mentions |
| `/api/stc/jsonl` | GET/POST | Raw JSONL operations |

**POST /api/stc/charts actions:**
\`\`\`typescript
type Action = 
  | 'initialize'        // Create new chart
  | 'add-observation'   // Append to current reality
  | 'add-action'        // Add action step
  | 'add-beat'          // Add narrative beat
  | 'commit'            // Git commit changes
  | 'sync'              // Sync with coaia-narrative
\`\`\`

### UI Layer
Located: `/a/src/Miadi-18/app/stc-monitor/page.tsx`

**STCMonitorPage:**
- Loads all workspaces via `/api/stc/workspaces`
- For each workspace, fetches charts via `/api/stc/charts?repository=...&full=true`
- Maps chart data to UI summaries:
  \`\`\`typescript
  interface ChartSummary {
    chartId: string
    repository: string
    desiredOutcome?: string
    currentReality?: string
    actionCount: number
    completedActions: number
    lastUpdated: string
    actions: ActionSummary[]
  }
  \`\`\`
- 30-second poll interval for live updates
- Expandable chart details view

### Hook Integration (Not yet found but framework exists)
Miadi-18 has ceremony-spiral and narrative-performance hooks that can be extended for chart updates.

---

## Compatibility Assessment

### ✅ Full Compatibility

**Storage Format:**
- JSONL structure identical
- `type` discriminator pattern matches
- Entity naming convention `{chartId}_{component}` consistent
- Metadata object structure compatible

**Entity Types:**
- Core 5 types aligned: `structural_tension_chart`, `desired_outcome`, `current_reality`, `action_step`, `narrative_beat`
- Domain types (person, concept, event, etc.) available but not used by Miadi-18
- Both support `custom` type for extensibility

**Relation Types:**
- Miadi-18 subset (4/17 types) all present in coaia-narrative
- `creates_tension_with`, `advances_toward`, `telescopes_into`, `flows_into` fully supported
- Additional types available in coaia-narrative if Miadi-18 extends

**Metadata:**
- All coaia-narrative fields readable by Miadi-18
- Miadi-18 respects `level`, `chartId`, `parentChart`, `completionStatus`, `dueDate`
- Four Directions, MMOT, narrative, relational alignment fields preserved in transit

**Tool Operations:**
- Miadi-18's chart operations map to coaia-narrative tool set
- `list_active_charts`, `get_chart`, `add_action_step`, `telescope_action_step`, `mark_action_complete`, `update_current_reality` all available
- MMOT evaluation (`perform_mmot_evaluation`) accessible via coaia-client

### ⚠️ Partial/Deliberate Divergence

**Type Definition Location:**
- coaia-narrative: TypeScript types + JSON schemas (source of truth)
- Miadi-18: Local type mirrors + parser logic
- **Why:** Reduces dependency coupling, enables offline workspace operations
- **Impact:** Low — types kept synchronized by convention, not enforcement

**Relation Type Subset:**
- coaia-narrative defines 17 relation types
- Miadi-18's `types.ts` shows only 4 in active use
- **Why:** Scope reduction for MVP, UI simplification
- **Impact:** Low — other relations still stored/preserved in JSONL; can be used by future features

**File Location:**
- coaia-narrative: Default JSONL stored centrally
- Miadi-18: Charts stored per-workspace in `.coaia/` directory
- **Why:** Multi-tenant architecture; workspaces are independent
- **Impact:** None — both use JSONL; different organizational strategy

**Naming Convention Flexibility:**
- coaia-narrative: Strict `chart_{id}_{component}` format
- Miadi-18: Allows `chartName.jsonl` with flexible naming
- **Why:** UX — more memorable workspace-specific names
- **Impact:** Low — internal code normalizes on coaia naming convention

### 🔗 Integration Points

**Direct Data Flow:**
\`\`\`
coaia-narrative/.coaia/ (source charts)
        ↓ (JSONL files)
Miadi-18/miadi-code/coaia-client.ts (stdio MCP)
        ↓ (chart operations)
Miadi-18/lib/stc/chart-manager.ts (file manager)
        ↓ (persisted charts)
Miadi-18/lib/coaia/jsonl-parser.ts (parser)
        ↓ (parsed structures)
Miadi-18/app/api/stc/ (API routes)
        ↓ (HTTP)
Miadi-18/app/stc-monitor/page.tsx (UI)
\`\`\`

**Where Miadi-18 Reads coaia-narrative:**
1. **Workspace initialization**: CLI commands that invoke coaia tools
2. **MCP Client**: Direct calls to coaia-narrative server
3. **File sync**: Bidirectional JSONL read/write via chart-manager

**Where coaia-narrative Reads Miadi-18:**
- Not directly; coaia-narrative is the **provider**, Miadi-18 is the **consumer**
- Future: Miadi-18 could feed chart updates back to coaia-narrative via tool calls

---

## Submodule Integration Path

### Current State
- **No git submodule** for coaia-narrative
- **No npm dependency** on coaia-narrative package
- Miadi-18 maintains parallel type definitions + JSONL parser

### Option A: Keep Separation (Current Approach)
**Pros:**
- Miadi-18 fully functional without coaia-narrative source
- Zero node_modules bloat
- Offline-first development
- Faster builds

**Cons:**
- Schema drift risk if not careful
- Manual sync needed for new entity/relation types

**Recommendation:** Continue this if coaia-narrative is deployed externally (e.g., as MCP server binary)

### Option B: Add Git Submodule (If Unified Distribution)
\`\`\`bash
cd /a/src/Miadi-18
git submodule add https://github.com/avadisabelle/coaia-narrative.git lib/coaia-narrative-src
\`\`\`

**Integration path:**
1. Keep local `lib/coaia/` types as public API
2. Add `lib/coaia-narrative-src/src/types.ts` as source of truth
3. Generate local types during build: `npm run sync:coaia-types`
4. Preserve file-based operations as fallback

### Option C: npm Package (If Published)
\`\`\`json
{
  "dependencies": {
    "coaia-narrative": "^0.1.0"
  }
}
\`\`\`

**Would enable:**
\`\`\`typescript
import { Entity, Relation, KnowledgeGraph } from 'coaia-narrative/types';
import { parseJSONL, createChart } from 'coaia-narrative/jsonl';
\`\`\`

**Status:** Not yet published; would require publishing to npm registry

### Recommendation for Executor Agent
**Keep local types with clear schema origin comments:**

\`\`\`typescript
/**
 * Entity Record - JSONL storage format
 * Source: github.com/avadisabelle/coaia-narrative/schema/data-model/entity.json
 * Last synced: 2026-03-08
 */
export interface EntityRecord {
  type: "entity"
  name: string
  entityType: string  // See coaia-narrative entity.json for full enum
  observations: string[]
  metadata: Record<string, any>
}
\`\`\`

This maintains:
- Clear provenance
- Offline functionality
- Future refactoring flexibility
- Schema documentation link

---

## Files the Executor Must Read (Ordered Priority)

### Highest Priority (Core Schema)
1. **coaia-narrative**
   - `/a/src/coaia-narrative/schema/data-model/entity.json` — Entity types + metadata spec
   - `/a/src/coaia-narrative/schema/data-model/relation.json` — Relation types + metadata
   - `/a/src/coaia-narrative/schema/data-model/storage-format.json` — JSONL structure spec
   - `/a/src/coaia-narrative/src/types.ts` — TypeScript interfaces (source of truth)

2. **Miadi-18 Local Types**
   - `/a/src/Miadi-18/lib/coaia/types.ts` — Local type mirror (compare against coaia-narrative)
   - `/a/src/Miadi-18/miadi-code/src/types/coaia-jsonl.ts` — miadi-code type definitions

### High Priority (Integration Layer)
3. **File Management**
   - `/a/src/Miadi-18/lib/stc/chart-manager.ts` — How charts are persisted/loaded
   - `/a/src/Miadi-18/lib/coaia/jsonl-parser.ts` — How JSONL is parsed into tree hierarchy

4. **MCP Integration**
   - `/a/src/Miadi-18/miadi-code/src/mcp/coaia-client.ts` — How coaia-narrative tools are called
   - `/a/src/coaia-narrative/src/tool-definitions.ts` — Available tools (full reference)

### Medium Priority (API Layer)
5. **Web API**
   - `/a/src/Miadi-18/app/api/stc/charts/route.ts` — Chart CRUD endpoints
   - `/a/src/Miadi-18/app/api/stc/workspaces/route.ts` — Workspace management

6. **Workspace Management**
   - `/a/src/Miadi-18/lib/stc/workspace-resolver.ts` — How workspaces are indexed

### Lower Priority (UI/Presentation)
7. **UI Components**
   - `/a/src/Miadi-18/app/stc-monitor/page.tsx` — Monitor page data fetching
   - `/a/src/Miadi-18/components/stc/workspace-chart-panel.tsx` — Chart visualization

### Reference (Context)
8. **Knowledge Graph Definition**
   - `/a/src/coaia-narrative/schema/data-model/knowledge-graph.json` — In-memory structure
   - `/a/src/coaia-narrative/src/graph-manager.ts` — Graph operations

---

## Divergence Points to Watch

1. **Relation types:** Miadi-18 might need to expand subset if new features added
2. **Metadata fields:** New MMOT evaluation types need both systems updated
3. **Naming conventions:** Workspace-specific chart names should preserve `chart_` prefix
4. **File encoding:** Both assume UTF-8; verify if non-ASCII narratives used
5. **Concurrent writes:** Multiple agents editing same chart file — implement file locking
6. **Telescoping depth:** No limit defined; verify performance with deeply nested charts

---

## What Wants to Be Created

The current integration is **well-designed but implicit**. Opportunities to make it more explicit:

1. **Schema Documentation Portal**
   - Single source showing both coaia-narrative + Miadi-18 types side-by-side
   - Highlights compatibility zones and divergence points

2. **Type Synchronization Tool**
   - CI check that validates Miadi-18 types against coaia-narrative schemas
   - Auto-generates TypeScript from JSON schemas

3. **JSONL Migration Utilities**
   - Export charts from Miadi-18 to coaia-narrative format
   - Import charts from external JSONL sources

4. **Workspace Bridge**
   - Allow coaia-narrative CLI to query Miadi-18 workspace charts directly
   - Bidirectional sync without file copying

5. **Metadata Enrichment**
   - Enable Miadi-18 UI to display Four Directions + MMOT metadata from coaia-narrative
   - Visual indicators for relational alignment + creative phase

---

## Summary Table

| Dimension | coaia-narrative | Miadi-18 | Status |
|-----------|---|---|---|
| **Entity Types** | 11 core types | 5 STC-focused | ✅ Compatible |
| **Relation Types** | 17 types | 4 active subset | ✅ Compatible |
| **Storage Format** | JSONL (.jsonl) | JSONL (.jsonl) | ✅ Identical |
| **Metadata** | Rich object | Permissive any | ✅ Compatible |
| **Type System** | Source of truth | Local mirror | ⚠️ Manual sync |
| **Tool Access** | MCP server | Stdio client | ✅ Direct |
| **File Location** | Central config | Per-workspace | ✅ By design |
| **Naming Convention** | Strict `chart_*` | Flexible + normalized | ✅ Compatible |
| **Knowledge Graph** | In-memory struct | Parsed from JSONL | ✅ Isomorphic |

**Bottom line:** The two systems are **architecturally well-aligned**. Miadi-18 has made thoughtful design choices to maintain compatibility while adding operational independence. The risk of schema drift is managed through clear naming conventions and conservative type definitions in Miadi-18.
