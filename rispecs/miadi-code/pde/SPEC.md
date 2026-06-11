# RISE Specification: PDE (Prompt Decomposition Engine)

## Status: IN PROGRESS 🔧

**Version**: 2.1.0
**Module**: `miadi-code/src/pde/` + `app/api/pde/` + `lib/pde-*.ts`
**Last Updated**: 2026-06-11

---

## R - Reverse Engineering

### Current State Analysis (v1 — Implemented)

The PDE module implements a 5-layer decomposition pipeline based on academic research from the PDE Generalization literature survey. It transforms complex, multi-intent prompts into structured, executable workflows.

### File Structure (v1)

\`\`\`
miadi-code/src/pde/
├── pde-types.ts          # TypeScript interfaces for all layers
├── intent-extractor.ts   # Layer 1: Intent extraction & classification
├── dependency-analyzer.ts # Layer 2: Dependency graph construction
├── medicine-wheel-mapper.ts # Layer 3: Medicine Wheel direction mapping
├── workflow-generator.ts # Layer 4: Workflow template generation
├── execution-planner.ts  # Layer 5: Execution plan with checkpoints
├── decomposer.ts         # Main orchestrator
├── pde-commands.ts       # CLI command handlers
└── index.ts              # Module exports
\`\`\`

### Architecture (v1 — 5-Layer Pipeline)

\`\`\`
User Prompt
    ↓
┌─────────────────────────────────────────────────────────────┐
│                  PDE Decomposition Pipeline                  │
├─────────────────────────────────────────────────────────────┤
│  Layer 1: Intent Extraction                                  │
│    • Extract explicit intents (action verbs + targets)       │
│    • Discover implicit intents (assumptions, expectations)   │
│    • Classify by type (CREATION, MODIFICATION, etc.)         │
├─────────────────────────────────────────────────────────────┤
│  Layer 2: Dependency Analysis                                │
│    • Build dependency graph from intent relationships        │
│    • Detect prerequisite, blocker, data_flow edges           │
│    • Generate topological execution order                    │
├─────────────────────────────────────────────────────────────┤
│  Layer 3: Medicine Wheel Mapping                             │
│    • Map intents to Four Directions (EAST/SOUTH/WEST/NORTH)  │
│    • Assign ceremony types (vision_inquiry, wave_counting...)│
│    • Validate ceremonial order                               │
├─────────────────────────────────────────────────────────────┤
│  Layer 4: Workflow Generation                                │
│    • Group intents into workflow stages                      │
│    • Mark parallel vs sequential execution                   │
│    • Add checkpoint markers                                  │
├─────────────────────────────────────────────────────────────┤
│  Layer 5: Execution Planning                                 │
│    • Generate CLI commands for each task                     │
│    • Define success criteria and fallback strategies         │
│    • Create progress checkpoints                             │
└─────────────────────────────────────────────────────────────┘
    ↓
Structured DecomposedPrompt Object
\`\`\`

### Server-Side State (v2 — New)

The v2 evolution adds server-level persistence, structural-thinking validation, and multi-agent coordination. Three PDE systems converge on a unified type system:

\`\`\`
Agent MCP Call
    ↓
┌─────────────────────────────────────────────────────────────┐
│            miadi-pde-decompose-and-store (atomic)            │
├─────────────────────────────────────────────────────────────┤
│  1. Decompose → DecompositionResult                          │
│  2. Validate  → StructuralValidation (auto, server-side)     │
│  3. Store     → .pde/ files + Redis persistence              │
│  4. Notify    → pde:events:queue for partner agent           │
└─────────────────────────────────────────────────────────────┘
    ↓
Redis: pde:decompositions:{uuid} + pde:validations:{uuid}
    ↓
Partner Agent / Web UI / API Consumers
\`\`\`

**API Routes** (v2):

| Route | Method | Description |
|-------|--------|-------------|
| `/api/pde/decompose` | POST | Full pipeline: decompose + validate + store |
| `/api/pde/:uuid` | GET | Retrieve decomposition + validation |
| `/api/pde/list` | GET | List decompositions (`?session=&limit=`) |
| `/api/pde/validate` | POST | Re-run structural validation on existing decomposition |
| `/api/pde/review/:uuid` | GET | Partner review package |
| `/api/pde/execution-prompt` | POST | Prepare QMD-grounded final prompt for downstream execution layer |

**Redis Schema** (v2):

\`\`\`
pde:decompositions:{uuid}      — DecompositionResult JSON
pde:validations:{uuid}         — StructuralValidation JSON
pde:sessions:{session_id}      — List of decomposition UUIDs
pde:index:timestamp            — Sorted set (score=timestamp, member=uuid)
pde:events:queue               — Event queue for partner notification
pde:reviews:{uuid}             — Review status and partner edits
\`\`\`

**MCP Tools** (v2 — Category 18: PDE):

| Tool | Description |
|------|-------------|
| `miadi-pde-decompose-and-store` | Atomic decompose + validate + store |
| `miadi-pde-get` | Retrieve decomposition with validation |
| `miadi-pde-list` | List decompositions with summaries |
| `miadi-pde-validate` | Structural validation on demand |
| `miadi-pde-review-status` | Partner review status |
| `miadi-pde-export-for-partner` | Export to partner agent |

---

## I - Intent Extraction

### Primary Intent

Transform complex, multi-intent user prompts into structured, actionable workflows that prevent:
- Implicit intention blindness
- Context fragmentation
- Sequential dependency failures

### User Stories

1. **As a developer** using miadi-code, I want complex prompts automatically decomposed so I don't miss secondary requirements.

2. **As an AI agent**, I need prompt decomposition to understand multi-step tasks and track progress through checkpoints.

3. **As a ceremonial practitioner**, I want workflow stages mapped to Medicine Wheel directions for epistemological awareness.

4. **As a partner agent** (v2), I want to read a pre-validated decomposition from Redis so I can focus the review window on human-in-the-loop refinement rather than raw analysis.

5. **As a web UI user** (v2), I want to browse decompositions in a Four Directions layout, drill into structural tension details, and see validation scores at a glance.

### Success Criteria (v1 — Complete)

- [x] Extracts both explicit and implicit intents from natural language
- [x] Builds dependency graphs that identify parallel execution opportunities
- [x] Maps all intents to ceremonial directions
- [x] Generates workflow templates with checkpoints
- [x] Produces execution plans with success criteria and fallbacks
- [x] CLI accessible via `/pde` commands

### Success Criteria (v2 — In Progress)

- [ ] Unified type system: `DecompositionResult` canonical across all PDE systems
- [ ] New MCP tool category: PDE (6 tools) in `tool-registry.ts`
- [ ] API routes operational with Redis persistence
- [ ] Redis indexing: sorted sets + session lists
- [ ] Structural-thinking auto-validation on every decomposition
- [ ] Validation results stored alongside decomposition
- [ ] Partner notification via `pde:events:queue`
- [ ] Web UI at `/pde` with Four Directions layout
- [ ] QMD-grounded ambiguity resolution packet before downstream execution
- [ ] Final execution-layer prompt separates Context from Intention

---

## S - Specification

### Layer 0.5: Pragmatic Signal Split For QMD

**Input**: Raw prompt string before execution
**Output**: `PdeExecutionPromptPacket.context`

The first preparation pass splits the prompt into three sidecar-friendly signals before any downstream execution prompt is produced:

1. **Explicit signal** — raw keywords and named entities used for QMD lexical/BM25 search.
2. **Implicit signal** — the underlying need restated as semantic intent and hypothetical-document queries for QMD embedding search/reranking.
3. **Ambiguities** — vague terms, missing variables, or scope forks that must be clarified or marked open before execution.

This layer is intentionally pragmatic: it prepares QMD retrieval, not final action. It must preserve the original wording alongside the cleaned semantic need so the execution layer can audit how the final prompt was formed.

### Layer 1: Intent Extraction

**Input**: Raw prompt string
**Output**: `IntentExtractionResult`

\`\`\`typescript
interface IntentExtractionResult {
  explicitIntents: ExplicitIntent[];   // Action + target + constraints
  implicitIntents: ImplicitIntent[];   // Inferred requirements
  classifiedIntents: ClassifiedIntent[]; // Typed intents
  originalPrompt: string;
  timestamp: string;
}
\`\`\`

**Intent Types**:
- `CREATION` - Generate new artifacts
- `MODIFICATION` - Update existing resources
- `ANALYSIS` - Investigate, understand
- `VALIDATION` - Test, verify
- `INTEGRATION` - Connect, deploy
- `COMMUNICATION` - Notify, report

### Layer 2: Dependency Analysis

**Input**: `ClassifiedIntent[]`
**Output**: `DependencyGraph`

\`\`\`typescript
interface DependencyGraph {
  nodes: Map<string, DependencyNode>;
  edges: DependencyEdge[];
  hasCycles: boolean;
  maxDepth: number;
  executionOrder: string[][]; // Grouped by parallel stages
}
\`\`\`

**Edge Types**:
- `prerequisite` - Must complete before
- `blocker` - Cannot run in parallel
- `enabler` - Optional path enabler
- `data_flow` - Output becomes input

### Layer 3: Medicine Wheel

**Input**: `ClassifiedIntent[]`
**Output**: `MedicineWheelAssignment[]`

| Direction | Ceremony | Focus |
|-----------|----------|-------|
| EAST | vision_inquiry | Exploration, questions |
| SOUTH | wave_counting | Data gathering, building |
| WEST | talking_circles | Validation, reflection |
| NORTH | elder_council | Action, completion |

### Layer 4: Workflow Generation

**Input**: Intents + Graph + Wheel assignments
**Output**: `WorkflowTemplate`

\`\`\`typescript
interface WorkflowTemplate {
  workflowId: string;
  name: string;
  stages: WorkflowStage[];
  totalTasks: number;
  createdAt: string;
}
\`\`\`

### Layer 5: Execution Planning

**Input**: `WorkflowTemplate`
**Output**: `ExecutionPlan`

\`\`\`typescript
interface ExecutionPlan {
  planId: string;
  tasks: ExecutionTask[];
  checkpoints: ExecutionCheckpoint[];
  totalSteps: number;
  status: 'pending' | 'running' | 'completed' | 'failed';
  requiredTools: string[];
}
\`\`\`

### StructuralValidation Schema (v2)

Server-side structural-thinking validation runs automatically after decomposition. Results are stored in Redis alongside the decomposition.

\`\`\`typescript
interface StructuralValidation {
  timestamp: string;
  reactiveScore: number;              // 0.0–1.0 from detect_reactive_patterns
  reactivePatterns: string[];
  reframingSuggestions: string[];
  threeUniverseAnalysis: {
    engineer: string;                 // Technical assessment
    ceremony: string;                 // Relational assessment
    storyEngine: string;              // Narrative assessment
    coherenceScore: number;           // 0.0–1.0
  };
  structuralObservation: {
    patterns: string[];
    questions: {
      information: string[];
      clarification: string[];
      implication: string[];
      discrepancy: string[];
    };
    vagueTerms: string[];
  };
  overallConfidence: number;          // 0.0–1.0
}
\`\`\`

### MCP Tool Specifications (v2)

\`\`\`typescript
// Tool 1: Atomic decompose + validate + store
miadi-pde-decompose-and-store({
  prompt: string,
  options?: { extractImplicit?: boolean, mapDependencies?: boolean },
  sessionId?: string
}) → {
  id: string,
  decomposition: DecompositionResult,
  validation: StructuralValidation,
  storagePaths: { json: string, md: string, redis: string }
}

// Tool 2: Retrieve with validation
miadi-pde-get({ id: string }) → {
  decomposition: StoredDecomposition,
  validation: StructuralValidation
}

// Tool 3: List with summaries
miadi-pde-list({ sessionId?: string, limit?: number }) → PdeSummary[]

// Tool 4: Structural validation on demand
miadi-pde-validate({ id: string }) → StructuralValidation

// Tool 5: Partner review status
miadi-pde-review-status({ id: string }) → ReviewStatus

// Tool 6: Export to partner
miadi-pde-export-for-partner({ id: string }) → PartnerPackage
\`\`\`

### API Route Specifications (v2)

**POST `/api/pde/execution-prompt`**
- Body: `{ prompt: string, decomposition?: StoredDecomposition, qmdDocuments?: PdeQmdDocument[], qmd?: PdeQmdRetrievalConfig, resolvedAmbiguities?: Record<string,string>, additionalContext?: string[] }`
- Response: `PdeExecutionPromptPacket` with `intention`, `context.explicit`, `context.implicit`, `ambiguities`, and `finalPrompt`
- Pipeline: raw prompt → explicit/implicit/ambiguity split → QMD document injection → Context/Intention separated prompt
- Boundary: can retrieve through `@miadisabelle/qmd@2.0.2` when `QMD_DB_PATH` is configured, accepts pre-supplied QMD documents, and does not execute downstream work. QMD database/config paths come only from `QMD_DB_PATH` and `QMD_CONFIG_PATH`; request bodies may select retrieval mode and collection but not filesystem paths.

**POST `/api/pde/decompose`**
- Body: `{ prompt: string, options?: DecomposeOptions, sessionId?: string }`
- Response: `{ id, decomposition, validation, storagePaths }`
- Pipeline: decompose → validate → store Redis → write `.pde/` → notify partner

**GET `/api/pde/:uuid`**
- Response: `{ decomposition: StoredDecomposition, validation: StructuralValidation }`
- Reads from `pde:decompositions:{uuid}` + `pde:validations:{uuid}`

**GET `/api/pde/list`**
- Query: `?session={sessionId}&limit={n}`
- Response: `PdeSummary[]` with id, timestamp, prompt excerpt, confidence score, direction distribution

**POST `/api/pde/validate`**
- Body: `{ id: string }`
- Response: `StructuralValidation`
- Re-runs structural-thinking validation on existing decomposition

**GET `/api/pde/review/:uuid`**
- Response: `{ decomposition, validation, humanEdits, partnerAnnotations }`
- Aggregates Redis data for the companion review window

### Server-Side File Locations (v2)

\`\`\`
lib/pde-types.ts           — Shared types (StructuralValidation, PdeSummary, etc.)
lib/pde-redis.ts           — Redis read/write operations for PDE data
app/api/pde/decompose/route.ts  — POST decompose endpoint
app/api/pde/[uuid]/route.ts     — GET single decomposition
app/api/pde/list/route.ts       — GET list endpoint
app/api/pde/validate/route.ts   — POST re-validate endpoint
app/api/pde/review/[uuid]/route.ts — GET partner review package
app/api/pde/execution-prompt/route.ts — POST QMD-grounded execution prompt packet
\`\`\`

---

## E - Export Optimization

### CLI Commands (v1)

| Command | Description |
|---------|-------------|
| `/pde decompose "prompt"` | Full 5-layer decomposition |
| `/pde quick "prompt"` | Summary workflow view |
| `/pde intents "prompt"` | Layer 1 only |
| `/pde deps "prompt"` | Layer 2 only |
| `/pde wheel "prompt"` | Layer 3 only |
| `/pde workflow "prompt"` | Layer 4 only |
| `/pde plan "prompt"` | Layer 5 only |
| `/pde check "prompt"` | Complexity analysis |
| `/pde ceremony [type]` | Ceremony requirements |
| `/pde export [format]` | Export (json/yaml/md) |
| `/pde last` | Show last decomposition |

### Export Formats

- **JSON**: Full structured output
- **YAML**: Workflow-as-code format
- **Markdown**: Human-readable checklist

### Programmatic API (v1)

\`\`\`typescript
import { 
  decomposePrompt, 
  formatDecomposition,
  isComplexPrompt 
} from './pde/index.js';

// Check complexity
if (isComplexPrompt(userInput)) {
  const result = decomposePrompt(userInput);
  console.log(formatDecomposition(result));
}
\`\`\`

### Server Deployment (v2)

Once API routes are implemented, PDE becomes accessible to any HTTP client:

\`\`\`bash
# Decompose via API
curl -X POST https://miadi.example/api/pde/decompose \
  -H "Authorization: Bearer $MCP_AUTH_TOKEN" \
  -d '{"prompt": "...", "sessionId": "..."}'

# Retrieve with validation
curl https://miadi.example/api/pde/{uuid} \
  -H "Authorization: Bearer $MCP_AUTH_TOKEN"

# List recent decompositions
curl "https://miadi.example/api/pde/list?limit=10" \
  -H "Authorization: Bearer $MCP_AUTH_TOKEN"
\`\`\`

### Skill v2 References

The server-side PDE evolution enables skill upgrades:
- [rise-pde-session v2](../../skills/rise-pde-session/SKILL-v2-evolution.md) — Atomic decompose + Redis partner notification
- [pde-review-companion v2](../../skills/pde-review-companion/SKILL-v2-evolution.md) — Redis-first reading + pre-validated context
- [rise-pde-session-multi-agents v2](../../skills/rise-pde-session-multi-agents/SKILL-v2-evolution.md) — Structural validation flowing through SOUTH/NORTH/WEST agents

---

## Implementation Notes

### Academic Grounding

Based on PDE Generalization literature survey:
- Chain-of-Thought prompting for reasoning
- Decomposed Prompting for modularity
- Tree-of-Thoughts for dependency exploration
- ReAct pattern for reasoning + action

### Integration Points

1. **CLI Integration**: `/pde` command in `cli.ts`
2. **Help Text**: Added to `formatting.ts`
3. **Module Exports**: Full API via `index.ts`
4. **MCP Server** (v2): Category 18 in `tool-registry.ts`
5. **Redis** (v2): `lib/pde-redis.ts` for all PDE persistence
6. **Web UI** (v2): `app/pde/` — see [pde-web-ui SPEC](../../pde-web-ui/SPEC.md)

### Future Enhancements

- [x] ~~LLM-powered intent extraction~~ → Achieved via `miadi-pde-decompose-and-store` atomic pipeline
- [x] ~~Persistent decomposition storage~~ → Redis schema (`pde:decompositions:{uuid}`)
- [ ] Integration with workflow execution engine
- [ ] Connect `/api/pde/execution-prompt` to live QMD retrieval results from `miaco qmd-inquiry-decompose` and `@miadisabelle/qmd@2.0.2`
- [ ] Interactive workflow editing (via web UI — see [pde-web-ui SPEC](../../pde-web-ui/SPEC.md))
- [ ] LLM-powered reframing: auto-apply `reframingSuggestions` from structural validation
- [ ] Cross-session decomposition lineage (parent-child decomposition chains)
- [ ] Decomposition templates: reusable patterns for recurring prompt structures
- [ ] Real-time validation streaming: SSE endpoint for live structural-thinking feedback during decomposition
