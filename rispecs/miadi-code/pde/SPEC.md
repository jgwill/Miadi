# RISE Specification: PDE (Prompt Decomposition Engine)

## Status: IMPLEMENTED ✅

**Version**: 1.0.0
**Module**: `miadi-code/src/pde/`
**Last Updated**: 2026-01-30

---

## R - Reverse Engineering

### Current State Analysis

The PDE module implements a 5-layer decomposition pipeline based on academic research from the PDE Generalization literature survey. It transforms complex, multi-intent prompts into structured, executable workflows.

### File Structure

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

### Architecture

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

### Success Criteria

- [x] Extracts both explicit and implicit intents from natural language
- [x] Builds dependency graphs that identify parallel execution opportunities
- [x] Maps all intents to ceremonial directions
- [x] Generates workflow templates with checkpoints
- [x] Produces execution plans with success criteria and fallbacks
- [x] CLI accessible via `/pde` commands

---

## S - Specification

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

---

## E - Export Optimization

### CLI Commands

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

### Programmatic API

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

### Future Enhancements

- [ ] LLM-powered intent extraction (beyond pattern matching)
- [ ] Integration with workflow execution engine
- [ ] Persistent decomposition storage
- [ ] Interactive workflow editing
