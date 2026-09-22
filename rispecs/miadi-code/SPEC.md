# Miadi-Code RISE Specification

**Version**: 1.2
**Document ID**: miadi-code-rise-spec-v1.2
**Date**: 2026-01-31

---

## Core Creative Intent

Miadi-Code is a **Three-Perspective Terminal Agent** that enables users to create code, manage structural tension charts, and maintain narrative continuity through an interpretive lens. Every interaction passes through Engineer (technical), Ceremony (relational), and Story Engine (narrative) perspectives before action.

---

## Related Specifications

| Specification | Path | Description |
|--------------|------|-------------|
| **Dashboard TUI** | `./dashboard/SPEC.md` | Interactive terminal dashboard pattern |
| **Multiline Input** | `./multiline-input/SPEC.md` | Rich multiline input with Ctrl+J |
| **PDE** | `./pde/SPEC.md` | Prompt Decomposition Engine |
| **Structural Tension Charting** | `./stc/SPEC.md` | Multi-chart hierarchical context management |
| **MW Bridge** | `/workspace/repos/jgwill/medicine-wheel/rispecs/narrative-medicine-wheel-bridge.spec.md` | Medicine Wheel integration pattern |
| **MW Ceremony Protocol** | `/workspace/repos/jgwill/medicine-wheel/rispecs/ceremony-protocol.spec.md` | Ceremony phase management |
| **Miadi-Agent Runtime** | `./miadi-agent/SPEC.md` | Forked Hermes-agent runtime boundary and parity target |

---

## Medicine Wheel Package Integration

miadi-code integrates with the Medicine Wheel npm ecosystem for ceremony-aware session structuring:

| Package | Purpose | Integration Status |
|---------|---------|-------------------|
| `medicine-wheel-ontology-core` | Direction types, Wilson alignment | 📋 Planned |
| `medicine-wheel-ceremony-protocol` | Session phase transitions (opening→council→integration→closure) | 📋 Planned |
| `medicine-wheel-narrative-engine` | Beat planning for story universe | 📋 Planned |

### Ceremony-Structured Sessions

When fully integrated, miadi-code sessions will follow ceremony phases:
1. **Opening** (East 🌅) — Understand the task, decompose the prompt
2. **Council** (South 🔥) — Analyze through three perspectives, research
3. **Integration** (West 🌊) — Validate, test, review outputs
4. **Closure** (North ❄️) — Execute, commit, document results

### Web UI Connection

miadi-code connects to the running Miadi platform (localhost:3335) for:
- STC workspace management via `/api/stc/*` endpoints
- Article access via `/articles` route
- Chart visualization via `/api/stc/charts`

---

## Phase 1: Reverse-Engineering

### A. Core Creative Intent

**What does this application empower users to create?**
- Interactive development sessions with narrative memory
- Structural tension charts tracking desired outcomes vs current reality
- Three-perspective interpretations of coding tasks
- STC file management (STC.md, STCGOAL.md, STCISSUE.md, STCMASTERY.md) in local workspaces
- Interactive terminal dashboards for visual progress tracking

**What desired outcomes does it facilitate?**
- Coherent multi-session development with context preservation
- Creative orientation (what to create) over reactive problem-solving
- Skill mastery tracking through STCMASTERY.md
- Goal clarification through STCGOAL.md
- Visual progress monitoring via interactive TUI

### B. User Creation Flows

1. **Interactive Chat Flow**
   - User launches `miadi chat`
   - Prompt analyzed through three perspectives
   - Engine (Claude/Gemini/Ollama) executes
   - Session state preserved
   - Story beat created

2. **STC Workspace Flow** ✅ IMPLEMENTED
   - User runs `/stc config add` to map repo to local path
   - Local workspace mapped to GitHub repo
   - STC files (STC.md, STCGOAL.md, etc.) loaded via `/stc load`
   - Actions tracked as chart observations via `/stc observe`
   - Webhooks update chart automatically

3. **Chart Management Flow**
   - User runs `/charts` to list active charts
   - `/web` launches visual chart editor
   - Action steps added/completed via CLI
   - Narrative beats created from chart activity

4. **Dashboard Flow** ✅ IMPLEMENTED
   - User runs `/dashboard` or `/ui`
   - Full-screen TUI renders with progress visualization
   - Interactive menu for adding observations, actions
   - Sync with Miadi Platform API
   - See `./dashboard/SPEC.md` for full specification

5. **Prompt Decomposition Flow** ✅ IMPLEMENTED
   - User runs `/pde decompose "complex prompt"`
   - 5-layer decomposition extracts intents
   - Medicine Wheel mapping for ceremonial awareness
   - Workflow generation with execution plan
   - See `./pde/SPEC.md` for full specification

### C. Feature Inventory

**Vision-Supporting Features** (enable users to clarify desired outcomes):
- `/charts` - View active structural tension charts
- `/dashboard` - Interactive TUI for visual progress
- `STCGOAL.md` - Define desired creative outcomes
- Three-perspective analysis before action
- `/pde wheel` - Medicine Wheel direction mapping

**Tension-Resolving Features** (facilitate progression toward goals):
- `STCISSUE.md` - Track current reality issues
- Action step management (add, complete, telescope)
- Chart progress visualization (progress bars, action lists)
- `/pde deps` - Dependency analysis for complex tasks

**Manifestation Features** (support actual creation):
- Engine execution (Claude, Gemini, Ollama)
- Session memory persistence
- Narrative beat creation
- `/pde plan` - Execution plans with success criteria

### D. Structural Patterns Worth Preserving

1. **MCP Architecture**: Direct stdio connection to coaia-narrative for JSONL chart operations
2. **Engine Feature Gating**: NoOpClient pattern for unsupported engines
3. **Registry Pattern**: ChartRegistry tracks active chart sessions
4. **Three-Perspective Processor**: Every event analyzed through engineer/ceremony/story lenses
5. **Prompt Intelligence Layer**: Validation, decomposition, routing
6. **TUI Pattern**: Full-screen dashboard with readline isolation (see `./dashboard/SPEC.md`)
7. **Data Adapter Pattern**: Server→UI transformation for flexible rendering

---

## Phase 2: Intent Refinement - STC Workspace Commands

### Desired Outcome Definition

Users want to:
1. Configure which GitHub repos map to which local workspace paths
2. Automatically load STC files when entering a workspace
3. Have webhook events update their local charts
4. Manage goals, issues, and mastery observations from CLI

### Structural Tension Analysis

**Current Reality** (as of 2026-01-30):
- ✅ Miadi platform has `/api/stc/workspaces` CRUD API
- ✅ Miadi platform has `/api/stc/charts` API for chart operations
- ✅ miadi-code has `/charts` command via coaia-narrative MCP
- ❌ miadi-code lacks `/stc` command family for workspace management
- ❌ miadi-code cannot configure workspaces via CLI
- ❌ No integration between miadi-code and Miadi platform STC APIs

**Desired Structural State**:
- miadi-code CLI can manage STC workspaces (`/stc config add`, `/stc config list`)
- miadi-code can load STC files from local path (`/stc load`)
- miadi-code can add observations, action steps (`/stc observe`, `/stc action`)
- Webhook → Miadi Platform → Chart Update → miadi-code can query updated state

### Creative Advancement Scenarios

\`\`\`
**Creative Advancement Scenario**: Configure Workspace Mapping

**Desired Outcome**: User wants jgwill/jgtsrc webhook events to update charts in /b/trading
**Current Reality**: User has repos cloned but no mapping configured
**Natural Progression**:
  1. User runs: /stc config add jgwill/jgtsrc /b/trading
  2. miadi-code calls POST /api/stc/workspaces with mapping
  3. Confirmation displayed with STC file status
  4. Future webhooks automatically resolve to this path
**Achieved Outcome**: Workspace configured, STC bots can activate locally
**Supporting Features**: /stc config add, Miadi API integration
\`\`\`

\`\`\`
**Creative Advancement Scenario**: Add Goal Observation

**Desired Outcome**: User wants to record a new goal in their structural tension chart
**Current Reality**: User is in an interactive session
**Natural Progression**:
  1. User runs: /stc observe "Completed API integration for charts"
  2. miadi-code resolves current workspace → chart
  3. Observation added to current reality via /api/stc/charts
  4. If auto-commit enabled, changes pushed to repo
**Achieved Outcome**: Current reality updated, chart reflects progress
**Supporting Features**: /stc observe, chart-manager integration
\`\`\`

---

## Phase 3: Export Optimization - Implementation Specification

### New Files to Create

\`\`\`
miadi-code/src/stc/
├── workspace-client.ts    # HTTP client for Miadi /api/stc/* endpoints
├── stc-commands.ts        # /stc command handlers
└── stc-types.ts           # TypeScript interfaces for STC data
\`\`\`

### API Endpoints to Integrate

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/stc/workspaces` | GET | List configured workspaces |
| `/api/stc/workspaces` | POST | Add/update workspace mapping |
| `/api/stc/workspaces?repository=owner/repo` | GET | Get specific workspace |
| `/api/stc/charts` | GET | List charts for workspace |
| `/api/stc/charts` | POST | Add observation, action, beat |
| `/api/stc/files/:owner/:repo/:filename` | GET/POST | Read/write STC files |

### CLI Commands to Implement

\`\`\`bash
# Workspace Configuration
/stc config list                          # List all workspace mappings
/stc config add <owner/repo> <localPath>  # Add mapping
/stc config remove <owner/repo>           # Remove mapping

# STC File Operations
/stc load [repository]                    # Load STC files from workspace
/stc status                               # Show current workspace status

# Chart Operations (integrates with existing /charts)
/stc observe "<observation>"              # Add observation to current reality
/stc action add "<action>" [due]          # Add action step
/stc action complete "<action>"           # Mark action complete
/stc goal                                 # Display STCGOAL.md contents
/stc issue                                # Display STCISSUE.md contents
/stc mastery                              # Display STCMASTERY.md contents

# Sync Operations
/stc sync                                 # Sync STC files with chart
/stc commit                               # Git commit and push .coaia/ changes
\`\`\`

### TypeScript Interfaces

\`\`\`typescript
interface STCWorkspace {
  id: string;
  repository: string;  // owner/repo
  localPath: string;
  stcFiles: {
    stc: boolean;
    stcgoal: boolean;
    stcissue: boolean;
    stcmastery: boolean;
  };
  chartId?: string;
  lastSync?: string;
}

interface STCFileContent {
  filename: 'STC.md' | 'STCGOAL.md' | 'STCISSUE.md' | 'STCMASTERY.md';
  content: string;
  lastModified: string;
}

interface AddObservationRequest {
  repository: string;
  observation: string;
  autoCommit?: boolean;
}

interface AddActionRequest {
  repository: string;
  actionDescription: string;
  currentReality?: string;
  dueDate?: string;
  autoCommit?: boolean;
}
\`\`\`

### Integration Architecture

\`\`\`
┌─────────────────────────────────────────────────────────────────┐
│                     miadi-code CLI                               │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │ /stc        │  │ /charts     │  │ prompt processing       │  │
│  │ commands    │  │ (coaia-MCP) │  │ (three-perspective)     │  │
│  └──────┬──────┘  └──────┬──────┘  └─────────────────────────┘  │
│         │                │                                       │
└─────────┼────────────────┼───────────────────────────────────────┘
          │                │
          │HTTP            │MCP stdio
          ▼                ▼
┌─────────────────┐  ┌─────────────────┐
│ Miadi Platform  │  │ coaia-narrative │
│ /api/stc/*      │  │ (JSONL charts)  │
│ Next.js 15      │  │                 │
└────────┬────────┘  └────────┬────────┘
         │                    │
         └────────┬───────────┘
                  │
                  ▼
         ┌───────────────┐
         │ Local .coaia/ │
         │ workspace     │
         └───────────────┘
\`\`\`

---

## Success Criteria

1. ✅ `/stc config` commands work from miadi-code CLI
2. ✅ Workspaces persist via Miadi Platform API
3. ✅ `/stc observe` adds observations to workspace chart
4. ✅ `/stc load` displays STC file contents
5. ✅ Integration tested with existing webhook flow
6. ✅ Documentation updated in miadi-code/README.md

---

## Dependencies

- Miadi Platform running on localhost:3335
- `/api/stc/workspaces` API (already implemented)
- `/api/stc/charts` API (already implemented)
- coaia-narrative npm package

---

## Anti-Patterns Avoided

- ❌ No forced gap-bridging language
- ❌ No reactive "fixing problems" framing
- ❌ No oscillating back-and-forth patterns
- ✅ Focus on what users create (goals, mastery, clarity)
- ✅ Structural tension drives natural progression
