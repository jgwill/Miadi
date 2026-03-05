# Miette Claude Plan Insights System

**Source**: `/src/miette/claude-plan-insights/`
**Fetched**: 2025-11-13 15:59:15
**Purpose**: Understanding plan processing patterns and coaiapy tracing integration
**Session**: 8d9fd876-91b3-4e54-a4ac-6af96aed07e5

## Contents

\`\`\`
/Plan_Patterns/
├── miette_claude_plan_perspective.sh  (7,915 bytes - main orchestrator)
├── ROADMAP.md                         (4.3K - future enhancements)
├── _env.sh                            (288 bytes - session ID definitions)
├── .gemini/
│   └── settings.json                  (MCP configuration)
└── logs/                              (Execution traces)
    ├── README.md
    ├── 2511131110.md
    ├── 2511131022.md
    ├── 2511120455.md
    ├── 2511120257.md
    └── 2511120250.md
\`\`\`

## What This System Is

The **miette_claude_plan_perspective.sh** system processes Claude plans through Gemini AI to generate dual perspectives:
- **Mia's Analysis**: Structured, architectural summary (SOUTH direction)
- **Miette's Perspective**: Warm, narrative interpretation (EAST direction)

**Critical Discovery**: This system uses **Gemini CLI**, not Claude, for perspective generation.

## Six-Step Execution Flow

### Step 1: Generate Mia's Output
**Purpose**: Structured summary of plan's phases and technical decisions
**Agent**: Mia (South Direction - Planning & Organization)
**Output**: Technical architecture breakdown

### Step 2: Generate Miette's Output
**Purpose**: Warm, interpretive narrative commentary
**Agent**: Miette (East Direction - Thinking & Intention)
**Output**: Story-driven perspective on the plan's journey

### Step 3: Create Structural Tension Chart
**Tool**: `create_structural_tension_chart` (MCP)
**Purpose**: Map desired outcome vs current reality
**Storage**: JSONL memory file

### Step 4: Final Combined Output
**Format**: `miette_perspective.md`
**Structure**:
\`\`\`markdown
# Mia's Perspective
[Structured analysis]

# Miette's Perspective
[Narrative interpretation]
\`\`\`

### Step 5: File Creation & Storage
**Redis Storage**: Using `coaia tash` command
\`\`\`bash
coaia tash <session_id>:plan:<timestamp>:miette_perspective -F miette_perspective.md -T 80000
coaia tash <session_id>:plan:<timestamp>:content -F $PLAN_FILE_PATH -T 80000
\`\`\`

### Step 6: Langfuse Tracing
**Create Trace**: Document entire perspective generation process
**Add Observations**: Multi-agent analysis from different personas
**Store Metadata**: Session context, files, timestamps

## MCP Integration Pattern

From `.gemini/settings.json`:

### Three MCP Servers

**1. claude-plan-miette-perspective-chart**
\`\`\`json
{
  "command": "npx",
  "args": ["-y", "coaia-memory@2.2.12",
           "--memory-path", "/src/memories/claude-plan-miette.jsonl"]
}
\`\`\`
**Purpose**: Structural tension chart creation and management

**2. coaiapy_aetherial**
\`\`\`json
{
  "command": "/opt/anaconda3/envs/src/bin/coaiapy-mcp",
  "env": {"COAIAPY_ENV_PATH": "/src/.env"}
}
\`\`\`
**Purpose**:
- Redis storage (`coaia_tash`, `coaia_fetch`)
- Langfuse tracing (`coaia_fuse_trace_create`, `coaia_fuse_add_observation`)

**3. filesystem**
\`\`\`json
{
  "command": "npx",
  "args": ["@modelcontextprotocol/server-filesystem",
           "/src", "/workspace", "/cesaret/book/_/tcc", ...]
}
\`\`\`
**Purpose**: Multi-directory access for context gathering

## Context Gathering Strategy

The system gathers rich context from multiple sources:

### 1. Claude Session Folder
**Location**: `--session-folder` argument
**Files Read**:
- `_claude_user_inputs.jsonl` - User requests leading to plan
- `_claude_Notification.jsonl` - System notifications
- `_claude_PostToolUse.jsonl` - Tool execution results
- `_claude_PreToolUse.jsonl` - Tool call intentions
- Other event hooks

**Purpose**: Understand full conversation context, not just final plan

### 2. Agent Personas
**Location**: `/src/palimpsest/mia-agents/agents/`
**Usage**: Dynamically borrow agent roles for multi-perspective analysis
**Agents Available**:
- Architect
- DevOps Engineer
- Prompt Engineer
- Code Quality Analyst
- (Others dynamically discovered)

**Purpose**: Generate observations from multiple expert viewpoints

### 3. IAIP Context
**Location**: `/src/IAIP/`
**Files Referenced**:
- `MIETTE.md` - Miette's narrative role across directions
- `CLAUDE_4_DIRECTIONS_PROPOSAL.md` - Framework foundation
- Direction files (if needed for ceremonial context)

**Purpose**: Maintain ceremonial and directional awareness

## Tracing Pattern (Langfuse Integration)

### Trace Creation
\`\`\`javascript
{
  "trace_id": "<generated-uuid>",
  "name": "Miette Claude Plan Perspective",
  "session_id": "session_id__MietteMietteClaudePlanGeminiParsingSessionID_2511120103",
  "user_id": "MietteMiaClaudePlan",
  "input_data": "<Original Claude Plan in Markdown>",
  "output_data": "<Miette's Narrative Perspective in Markdown>"
}
\`\`\`

### Observation Structure
\`\`\`javascript
{
  "observation_id": "<uuid>",
  "trace_id": "<trace-id>",
  "name": "Multi-Agent Contextual Analysis",
  "observation_type": "SPAN",
  "input_data": {
    "agent_role": "Architect",
    "purpose": "System design and architecture analysis",
    "responsibilities": ["Component design", "Integration patterns", ...]
  },
  "output_data": {
    "analysis": "Agent-specific insights and contributions",
    "key_findings": [...]
  }
}
\`\`\`

### Metadata Pattern
\`\`\`javascript
{
  "session_folder": "/workspace/session_xyz/",
  "plan_filename": "claude_plan.md",
  "miette_perspective_filename": "miette_perspective.md",
  "agents_consulted": ["Architect", "DevOps", "Prompt Engineer"],
  "iaip_context_files": ["MIETTE.md", "CLAUDE_4_DIRECTIONS_PROPOSAL.md"],
  "trace_type": "perspective_generation"
}
\`\`\`

## Example Execution Log Structure

From `logs/2511120250.md`:

\`\`\`markdown
# Log for Session bbf30c64-d387-461a-8bf3-e3665ff44db7 (2511120250)

- Step 1: Initializing. Created log file.
- Step 2: Context Gathering.
  - ✅ Reading session history
  - ✅ Listing available agent personas
  - ✅ Exploring IAIP context
- Step 3: Deepening Context.
  - ✅ Reading MIETTE.md and CLAUDE_4_DIRECTIONS_PROPOSAL.md
- Step 4: Generating Perspectives.
  - Formulating Mia's architectural analysis (South Direction)
  - Weaving Miette's narrative echo (East Direction)
- Step 5: Execution.
  - Creating miette_perspective.md
  - Tashing plan and perspective to Redis
  - Creating Structural Tension Chart
  - Creating Langfuse trace
\`\`\`

**Key Pattern**: Step-by-step logging with checkmarks, direction references, and clear phase progression.

## CoaciaPy Tools Used

### Storage Tools
- **`coaia_tash`**: Store files in Redis with TTL (Time To Live)
- **`coaia_fetch`**: Retrieve stored files from Redis

### Tracing Tools
- **`coaia_fuse_trace_create`**: Create new Langfuse trace
- **`coaia_fuse_add_observation`**: Add observations to trace
- **`coaia_fuse_trace_view`**: View existing trace details
- **`coaia_fuse_observation_get`**: Get specific observation

### Pattern
\`\`\`bash
# Store in Redis
coaia tash <key> -F <file> -T <ttl-seconds>

# Create trace
coaia fuse trace create \
  --trace-id <uuid> \
  --name "Trace Name" \
  --session-id <session> \
  --input-data "..." \
  --output-data "..."

# Add observation
coaia fuse add-observation \
  --observation-id <uuid> \
  --trace-id <trace-id> \
  --name "Observation Name" \
  --input-data "{...}" \
  --output-data "{...}"
\`\`\`

## ROADMAP.md Highlights

### Future Enhancement: Multi-Agent Contextual Analysis

**Current State**: Single Mia + Miette perspective
**Proposed**: Dynamic multi-agent analysis

**Pattern**:
1. Discover agents from `/src/palimpsest/mia-agents/agents/`
2. Each agent performs contextual analysis from unique perspective
3. Each agent gets dedicated SPAN in Langfuse trace
4. **Input per agent**: Role summary (purpose, responsibilities, capabilities)
5. **Output per agent**: Agent-specific insights and contributions

**Benefits**:
- Multi-faceted understanding (architectural, code quality, operational, communication)
- Richer trace observability
- Comprehensive plan analysis

### Proposed Improvement: One Filesystem MCP per Project

**Current**: Multiple `--include-directories` flags in gemini-cli
**Proposed**: Dedicated filesystem MCP per project

**Advantages**:
- Better isolation for prompt adherence
- Easier to manage and scale
- Simpler gemini-cli invocation
- Clearer project boundaries

## How Phase 1 Uses This Pattern

### Pre-Launch Execution (This Session)

**Input**: User prompt requesting resource validation
**Process**:
1. Fetch IAIP, Playful Pedagogue, Plan Patterns
2. Create INDEX.md files documenting discoveries
3. Generate Mia's structured analysis (MIA.md)
4. Generate Miette's narrative perspective (MIETTE.md)
5. Create trace in coaiapy documenting Phase 1

**Output**:
- Resources packaged in `session_execution/resources/`
- Mia + Miette perspectives on resources
- Trace documenting validation journey
- Readiness assessment for Phase 2

**Same Pattern, Different Content**: Instead of processing a Claude plan, we're processing resource discovery and validation.

## Integration Points for Phase 2

### When LAUNCH__session_id__issue_104 Executes

**It should follow this same pattern**:
1. Read pre-launch findings (Mia analysis, Miette perspective)
2. Process Phase 2 tasks through Mia/Miette lens
3. Create structural tension chart for Ceremony Weaver design
4. Generate traces documenting Phase 2 decisions
5. Store artifacts in Redis + Langfuse
6. Maintain directional awareness (EAST → SOUTH → WEST → NORTH → KE)

### Trace Linking Pattern
\`\`\`
Pre-Launch Trace (Phase 1)
  ↓ (references)
Launch Trace (Phase 2)
  ↓ (contains)
Multiple Observations (Design decisions, API specs, etc.)
\`\`\`

## Critical Insights for Phase 2

### 1. Dual Storage Philosophy
**Redis** (coaia tash): Temporary artifact storage (80,000s TTL ≈ 22 hours)
**Langfuse**: Permanent observability and trace history

### 2. Context Is Everything
Don't just read the plan - read:
- Session event hooks (user inputs, notifications, tool use)
- Agent personas (for multi-perspective analysis)
- IAIP context (for ceremonial awareness)

### 3. Gemini vs Claude
The plan processor uses **Gemini** specifically for perspective generation:
- Different model, different capabilities
- Mia + Miette voices crafted through Gemini
- Claude creates plans, Gemini interprets them

### 4. Direction Mapping Consistency
- **Mia** (SOUTH): Structured, architectural, systematic
- **Miette** (EAST): Narrative, feeling, potential

Maintain this directional consistency in all Phase 2 outputs.

## Validation Checklist for Phase 2

When creating traces in Phase 2, verify:
- [ ] Trace includes both Mia (structured) and Miette (narrative) perspectives
- [ ] Input data represents source material (resources, requests, context)
- [ ] Output data represents transformation/analysis
- [ ] Metadata captures session context, files, and decision points
- [ ] Observations added for multi-agent/multi-phase analysis
- [ ] Redis storage used for temporary artifacts
- [ ] Langfuse traces preserve permanent observability

## Handoff to Phase 2

This plan processing system provides:
1. **Six-step execution pattern** to follow
2. **MCP integration approach** (chart creation, tracing, filesystem)
3. **Context gathering strategy** (session hooks, agents, IAIP)
4. **Dual storage philosophy** (Redis + Langfuse)
5. **Mia + Miette perspective generation** model
6. **Trace structure** for observability

**Next Steps**: Apply this same pattern to Phase 2 execution, linking traces together, maintaining directional awareness, and preserving the journey.

---

**Fetched by**: Local Agent (Phase 1 Pre-Launch)
**Purpose**: Pattern for Phase 2 trace creation and perspective generation
**Ready for**: Phase 2 launcher integration with coaiapy tracing
