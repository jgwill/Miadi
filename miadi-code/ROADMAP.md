# Miadi-Code Development Roadmap

This document outlines the planned features, enhancements, and architectural goals for the `miadi-code` CLI.

## Phase 1: Core Engine & Interactive CLI ✅ Complete

- [x] **Interactive CLI**: Basic readline interface for user input
- [x] **Configuration System**: Load and save configuration from `~/.config/miadi-code/config.json`
- [x] **Engine Runner**: Abstracted engine execution logic
- [x] **Session Management**: Remember and resume previous sessions
- [x] **Three-Universe Processor**: Initial implementation of Engineer, Ceremony, and Story Engine perspectives
- [x] **Multi-Engine Support**: Gemini, Claude, Copilot, Ollama engines
- [x] **Engine Feature Detection**: Capability matrix for feature gating

## Phase 2: Chart Integration (Claude-Only) - 60% Complete

### ✅ Completed

- [x] **Engine Feature Detection** (`src/engines/features.ts`)
  - Feature matrix for all engines
  - Claude: full chart support
  - Others: graceful degradation with helpful errors
  - `supportsFeature()` and `requiresFeature()` utilities

- [x] **MCP Client Foundation** (`src/mcp/coaia-client.ts`)
  - Removed hard-coded paths, using npm packages
  - Full `RemoteCoaiaClient` with 11 core operations
  - `NoOpCoaiaClient` for unsupported engines
  - Engine gating in `getCoaiaClient()`
  - Tool mapping to coaia-narrative MCP server

- [x] **Dependencies**
  - Added `coaia-narrative ^0.10.1`
  - Added `coaia-visualizer ^1.4.3`

- [x] **Default Engine**
  - Set Claude as default engine
  - Startup banner showing engine and available features

### 🔨 In Progress

- [ ] **Enhanced /charts Command**
  - Update formatting (progress bars, due dates, hierarchy)
  - Add engine feature check
  - Display chart details with proper formatting
  - Test with real chart files from `/src/memories`

- [ ] **/web Launcher (Single Chart)**
  - Create web launcher module
  - Spawn `coaia-visualizer --memory-path <file>`
  - Port allocation (starting at 3000)
  - Browser auto-open
  - Engine feature gating

### 📝 Remaining

- [ ] **Session-Aware Memory Paths**
  - Add `coaiaMemoryPath` to session config
  - Auto-detect chart files in project
  - Session-specific chart files (`.miadi/session_<id>/chart.jsonl`)

- [ ] **Chart Operations in CLI**
  - `/chart create` - Create new chart
  - `/chart add-action` - Add action step
  - `/chart complete` - Mark action complete
  - `/chart telescope` - Expand action into sub-chart

- [ ] **Testing & Validation**
  - Test MCP connection with real chart files
  - Verify all 11 tool operations
  - Test with `/src/memories` chart collection
  - Validate error messages for non-Claude engines

- [ ] **Documentation**
  - Update README with chart features
  - Document engine limitations
  - Add usage examples
  - Create chart workflow guide

## Phase 3: Multi-Chart Context (Claude-Only) - Planned

### Components to Build

- [ ] **Chart Registry** (`src/registry/chart-registry.ts`)
  - Track all active chart sessions
  - Port allocation (3000-3010)
  - MCP client pool per chart
  - Health monitoring and auto-recovery
  - State persistence across restarts

- [ ] **Multi-Chart Context Manager** (`src/context/multi-chart-context.ts`)
  - Load multiple charts simultaneously
  - Execute operations in specific contexts
  - Cross-chart dependencies
  - Unified progress tracking

- [ ] **Multi-Chart Commands**
  - `/contexts` - List active chart sessions
  - `/focus <chart>` - Switch active context
  - `/link <a> <b>` - Create cross-chart dependency
  - `/move <action> <from> <to>` - Move actions between charts
  - `/merge <working> <main>` - Merge progress

- [ ] **Semantic Web Launcher Intelligence**
  - Detect when web UI would help user
  - Proactive launching based on conversation
  - Confidence-based offers vs auto-launch
  - Pattern learning from acceptance/rejection

### Cross-Chart Features

- [ ] **Dependency Tracking**
  - Chart-to-chart relationships
  - Blocked action step visualization
  - Dependency resolution paths

- [ ] **Unified Dashboard**
  - Terminal: Multi-chart status table
  - Web: Aggregated view at special port
  - Real-time progress across all charts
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
  - Multi-universe beat capture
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

- [ ] **Formalize Universe State**: Structured state object for Three-Universe processor
- [ ] **Plugin Architecture**: Enable community extensions
- [ ] **Agent Swarm**: Multi-agent collaboration framework

---

## Milestones

| Milestone | Target | Status |
|-----------|--------|--------|
| Phase 1: Core CLI | ✅ Jan 2026 | Complete |
| Phase 2: Chart Integration (Claude) | 🔨 Jan 2026 | 60% Complete |
| Phase 3: Multi-Chart Context | 📋 Feb 2026 | Planned |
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
```
MCP Operations (CLI):  coaia-narrative → Direct file
Web UI (Visual):       coaia-visualizer → Visual editing
Sync:                  Same JSONL file
```

**Benefits**:
- Best tool for each use case
- No forced dependencies
- Agent + User work simultaneously
- File-based synchronization

---

**Last Updated**: 2026-01-25
**Current Focus**: Phase 2 - Enhanced /charts command and /web launcher
