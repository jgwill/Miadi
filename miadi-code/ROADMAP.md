# Miadi-Code Development Roadmap

This document outlines the planned features, enhancements, and architectural goals for the `miadi-code` CLI.

## Phase 1: Core Engine & Interactive CLI ✅ Complete

- [x] **Interactive CLI**: Basic readline interface for user input
- [x] **Configuration System**: Load and save configuration from `~/.config/miadi-code/config.json`
- [x] **Engine Runner**: Abstracted engine execution logic
- [x] **Session Management**: Remember and resume previous sessions
- [x] **Three-Perspective Processor**: Initial implementation of Engineer, Ceremony, and Story Engine perspectives
- [x] **Multi-Engine Support**: Gemini, Claude, Copilot, Ollama engines
- [x] **Engine Feature Detection**: Capability matrix for feature gating

## Phase 2: Chart Integration (Claude-Only) ✅ Complete

### Core Features

- [x] **Engine Feature Detection** (`src/engines/features.ts`)
  - Feature matrix for all engines
  - Claude: full chart support
  - Others: graceful degradation with helpful errors
  - `supportsFeature()` and `requiresFeature()` utilities

- [x] **MCP Client Foundation** (`src/mcp/coaia-client.ts`)
  - Using npm packages (coaia-narrative, coaia-visualizer)
  - Full `RemoteCoaiaClient` with 11 core operations
  - `NoOpCoaiaClient` for unsupported engines
  - Session-aware client management
  - Automatic reconnection on memory path changes

- [x] **Session-Aware Memory Paths** (`src/chart-paths.ts`)
  - Intelligent path resolution with fallback strategy
  - Session-specific: `.miadi/sessions/{sessionId}/chart.jsonl`
  - Project default: `.miadi/chart.jsonl`
  - Auto-detection in project directories
  - `coaiaMemoryPath` in SessionMeta

- [x] **Enhanced /charts Command**
  - Color-coded output with progress bars
  - Due date formatting with urgency indicators
  - Action step summary (X/Y complete)
  - Hierarchical display
  - Engine feature gating

- [x] **/web Launcher**
  - Spawns `coaia-visualizer` with session chart
  - Port allocation at 3000
  - Auto-opens browser (platform-specific)
  - Detached process lifecycle
  - Engine feature gating

- [x] **Chart CLI Operations**
  - `/chart create <outcome> | <reality>` - Create new chart
  - `/chart add-action <title> | <reality>` - Add action step
  - `/chart complete <action-name>` - Toggle completion
  - `/chart telescope <action-name>` - Placeholder for sub-charts

- [x] **Dependencies**
  - `coaia-narrative ^0.10.1`
  - `coaia-visualizer ^1.4.3`

- [x] **Default Engine Configuration**
  - Claude as default
  - Startup banner showing features

### Testing & Documentation (Remaining)

- [ ] **Integration Testing**
  - Test MCP connection with real chart files
  - Verify all 11 tool operations
  - Multi-session chart switching
  - Error handling for non-Claude engines

- [ ] **Documentation**
  - Update README with chart features
  - Document engine limitations
  - Usage examples for /chart and /web
  - Chart workflow guide

## Phase 3: Multi-Chart Context (Claude-Only) - 75% Complete

### ✅ Completed

- [x] **Chart Registry** (`src/registry/chart-registry.ts`)
  - Session tracking with metadata
  - Port allocation pool (3000-3010)
  - MCP client lifecycle management
  - State persistence to `~/.config/miadi-code/chart-registry.json`
  - Focus management for active chart
  - Stale session cleanup (24h threshold)
  - Visualizer PID tracking

- [x] **Multi-Chart Context Manager** (`src/context/multi-chart-context.ts`)
  - Dependency management with cycle detection
  - Critical path analysis
  - Unified progress tracking
  - Action copying between charts
  - Progress merging (working → main)
  - Cross-chart operation coordination

- [x] **Multi-Chart Commands**
  - `/contexts` - List all active chart sessions
  - `/focus <chart>` - Switch active context
  - `/registry` - Show registry statistics
  - `/link <a> <b>` - Create cross-chart dependency
  - `/move <action> <from> <to>` - Copy action between charts
  - `/merge <working> <main>` - Merge completed actions
  - `/progress` - Unified progress across all charts
  - `/deps [chart]` - Show dependencies, cycles, critical path

- [x] **Dependency Tracking**
  - Chart-to-chart relationships
  - Cycle detection with DFS algorithm
  - Critical path calculation (topological sort)
  - Dependency graph generation
  - Blocked/blocking chart queries

### 🔨 In Progress

- [ ] **Enhanced /web Integration**
  - Registry-based duplicate detection ✅
  - Multi-chart web launcher coordination
  - Unified web dashboard at special port

### 📝 Remaining

- [ ] **Semantic Web Launcher Intelligence**
  - Detect when web UI would help user
  - Proactive launching based on conversation
  - Confidence-based offers vs auto-launch
  - Pattern learning from acceptance/rejection

- [ ] **Testing & Documentation**
  - Multi-chart workflow examples
  - Dependency management guide
  - Performance testing with 10+ charts
  - Timeline of operations

## Phase 4: Engine Expansion - Future

Only after Claude implementation is proven stable:

- [ ] **Test Copilot MCP Capabilities**
  - Verify MCP protocol support
  - Test multi-chart context
  - Implement adapter if viable

- [ ] **Evaluate Gemini Chart Support**
  - Assess feasibility of basic chart operations
  - Read-only chart viewing?
  - Limited operation support?

- [ ] **Ollama Positioning**
  - Remains pure generation engine
  - No chart features (by design)
  - Local-only execution

## Phase 5: Advanced Features - Future

- [ ] **Narrative Beat Generation**
  - Auto-create beats from interactions
  - Multi-perspective beat capture
  - Story arc tracking

- [ ] **LangGraph State Machine**
  - Refactor engine logic into state machine
  - Better introspection and debugging
  - Complex workflow orchestration

- [ ] **Redis Integration**
  - Chart state caching
  - Cross-session synchronization
  - Distributed operation support

## Architectural Goals

### ✅ Achieved

- [x] **Decouple Engines**: Modular engine architecture with adapters
- [x] **Feature Detection**: Runtime capability checking per engine
- [x] **MCP Client**: Position as premier MCP client for coaia ecosystem

### 🔨 In Progress

- [ ] **Chart-First Design**: Charts as first-class citizens in agent workflow
- [ ] **Multi-Modal Operation**: Seamless CLI ↔ Web UI switching

### 📝 Planned

- [ ] **Formalize Perspective State**: Structured state object for Three-Perspective processor
- [ ] **Plugin Architecture**: Enable community extensions
- [ ] **Agent Swarm**: Multi-agent collaboration framework

---

## Milestones

| Milestone | Target | Status |
|-----------|--------|--------|
| Phase 1: Core CLI | ✅ Jan 2026 | Complete |
| Phase 2: Chart Integration (Claude) | ✅ Jan 2026 | Complete |
| Phase 3: Multi-Chart Context | 🔨 Jan 2026 | 75% Complete |
| Phase 4: Engine Expansion | 📋 TBD | Future |
| Phase 5: Advanced Features | 📋 TBD | Future |

---

## Key Design Decisions

### Claude-First Approach

**Rationale**: Focus on proven capabilities before expanding
- Claude has stable MCP support
- Session persistence works reliably
- Can test full chart workflow
- Avoid over-engineering for unproven engines

**Benefits**:
- Ship working features faster
- Clear user expectations
- Modular design allows future expansion
- Better error messages guide users

### coaia-narrative for MCP Operations

**Choice**: Use `coaia-narrative` MCP server instead of `coaia-visualizer-mcp`

**Reasons**:
- Direct JSONL file access (no web UI required)
- CLI-first operation model
- All STC tools available
- Works with `--memory-path` flag

**Future**: Could enhance `coaia-visualizer-mcp` with `--standalone` mode for direct file access

### Two-Path Chart Access

**Architecture**:
\`\`\`
MCP Operations (CLI):  coaia-narrative → Direct file
Web UI (Visual):       coaia-visualizer → Visual editing
Sync:                  Same JSONL file
\`\`\`

**Benefits**:
- Best tool for each use case
- No forced dependencies
- Agent + User work simultaneously
- File-based synchronization

---

**Last Updated**: 2026-01-25
**Current Focus**: Phase 2 - Enhanced /charts command and /web launcher
