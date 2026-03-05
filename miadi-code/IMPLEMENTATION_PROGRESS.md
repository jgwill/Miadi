# Chart Integration Implementation Progress

## Phase 1: Core (Claude-Only) - IN PROGRESS

### ✅ Completed

1. **Engine Feature Detection** (`src/engines/features.ts`)
   - Feature matrix for all engines (Claude, Gemini, Copilot, Ollama)
   - Claude: full chart support
   - Others: graceful degradation with helpful errors
   - `supportsFeature()` and `requiresFeature()` utilities

2. **MCP Client Foundation** (`src/mcp/coaia-client.ts`)
   - Removed hard-coded `/a/src/coaia-narrative` path
   - Using `npx coaia-narrative --memory-path <path>` (npm package)
   - Implemented 11 core MCP operations:
     - `listActiveCharts()` ✓
     - `getChart()` ✓
     - `createChart()` ✓
     - `addActionStep()` ✓
     - `markActionComplete()` ✓
     - `telescopeActionStep()` ✓
     - `updateCurrentReality()` ✓
     - `createNarrativeBeat()` ✓
     - `listNarrativeBeats()` ✓
     - `getChartProgress()` ✓
     - `searchCharts()` ✓ (client-side fallback)
   - Added `NoOpCoaiaClient` for unsupported engines
   - Engine gating in `getCoaiaClient()`

3. **Dependencies**
   - Added `coaia-narrative ^0.10.1`
   - Added `coaia-visualizer ^1.4.3` (for future web UI)

### 🔨 In Progress

4. **Enhanced /charts Command**
   - [ ] Update formatting utils in `cli.ts`
   - [ ] Add engine feature check
   - [ ] Format output with progress bars, due dates
   - [ ] Add chart hierarchy display

5. **/web Launcher (Single Chart)**
   - [ ] Create web launcher module
   - [ ] Spawn coaia-visualizer with memory path
   - [ ] Port allocation (start with 3000)
   - [ ] Browser auto-open
   - [ ] Engine feature gating

### 📝 Remaining

6. **Session-Aware Memory Paths**
   - [ ] Add `coaiaMemoryPath` to session config
   - [ ] Auto-detect chart files in project
   - [ ] Session-specific chart files (`.miadi/session_<id>/chart.jsonl`)

7. **Testing & Validation**
   - [ ] Test MCP connection with real chart file
   - [ ] Verify all tool calls work
   - [ ] Test with /src/memories chart files
   - [ ] Validate error messages for non-Claude engines

8. **Documentation**
   - [ ] Update README with chart features
   - [ ] Document engine limitations
   - [ ] Add usage examples

---

## Key Discoveries

### coaia-visualizer MCP Architecture

The current `coaia-visualizer-mcp` server:
- Requires **web UI running** (connects via HTTP API)
- Needs `COAIAN_API_TOKEN` authentication
- **Does NOT accept `--memory-path` directly**
- Designed for: Claude Desktop → MCP → Web UI

Our needs:
- Direct JSONL file access (no web UI required)
- CLI-first operation
- Optional web UI launch on demand

### Solution: Two-Path Approach

**For MCP Operations (CLI)**:
- Use `coaia-narrative` MCP server
- Direct file access via `--memory-path`
- All STC tools available
- Works immediately

**For Web UI (Visual Editing)**:
- Launch `coaia-visualizer --memory-path <file>`
- Spawns both web server + MCP
- Agent can access charts via both:
  - CLI → coaia-narrative MCP (direct file)
  - Browser → Web UI (visual editing)
  - Both sync via same JSONL file

### Future Enhancement: coaia-visualizer-mcp

Could add "standalone mode" to coaia-visualizer-mcp:
\`\`\`bash
npx coaia-visualizer-mcp --memory-path ./charts.jsonl --standalone
\`\`\`

This would:
- Skip HTTP API requirement
- Read/write JSONL directly
- Support same 14 tools as current API mode
- Enable MCP without web UI

---

## Phase 2: Multi-Chart (Claude-Only) - PLANNED

### Components to Build

1. **Chart Registry** (`src/registry/chart-registry.ts`)
   - Track all active chart sessions
   - Port allocation (3000-3010)
   - MCP client pool
   - Health monitoring

2. **Multi-Chart Context Manager** (`src/context/multi-chart-context.ts`)
   - Load multiple charts simultaneously
   - Execute operations in specific contexts
   - Cross-chart dependencies
   - Unified progress tracking

3. **Commands**
   - `/contexts` - List active chart sessions
   - `/focus <chart>` - Switch active context
   - `/link <a> <b>` - Create cross-chart dependency
   - `/move <action> <from> <to>` - Move actions between charts

4. **Semantic Web Launcher Intelligence**
   - Detect when web UI would help
   - Proactive launching based on conversation
   - Confidence-based offers

---

## Phase 3: Engine Expansion - FUTURE

Only after Claude implementation is proven:

1. **Test Copilot Capabilities**
   - Verify MCP support
   - Test multi-chart context
   - Implement adapter if viable

2. **Evaluate Gemini**
   - Basic chart read-only mode?
   - Limited operation support?

3. **Ollama**
   - No chart features (by design)
   - Pure generation only

---

## Technical Debt / TODOs

- [ ] Verify actual coaia-narrative tool names match implementation
- [ ] Test MCP connection reliability
- [ ] Add connection retry logic
- [ ] Implement graceful MCP server shutdown
- [ ] Add caching for chart metadata
- [ ] Create comprehensive error messages
- [ ] Add logging/debugging mode

---

## Usage Examples (When Complete)

### Claude Engine (Full Features)
\`\`\`bash
miadi chat --claude
🧠: > /charts

    Active charts (3):
    1. 📈 miadi-code integration (67% complete)
       Due: 📅 Due in 3 days
       ID: chart_1234567890

    2. 📈 Web launcher feature (0% complete)
       Due: 📅 No due date
       ID: chart_9876543210

🧠: > /web miadi-code

    🌐 Opening chart: miadi-code
    📁 Memory: ./miadi-charts.jsonl
    🔗 http://localhost:3000
    ✨ Web visualizer ready!
\`\`\`

### Gemini Engine (Limited)
\`\`\`bash
miadi chat --gemini
🧠: > /charts

    ⚠️  Chart features not available with gemini engine
       Switch to Claude for full chart integration:
       $ miadi chat --claude
\`\`\`

---

## Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| `coaia-narrative` | ^0.10.1 | MCP server (STC tools, direct file access) |
| `coaia-visualizer` | ^1.4.3 | Web UI + visualizer (future /web command) |
| `@modelcontextprotocol/sdk` | ^1.0.0 | MCP client/server infrastructure |

---

**Last Updated**: 2026-01-25
**Status**: Phase 1 - 60% complete (core MCP client done, CLI commands remaining)
