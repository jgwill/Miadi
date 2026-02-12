# Chart Integration Testing Guide

## Prerequisites
- Build completed: `pnpm build`
- Claude as default engine (check `~/.config/miadi-code/config.json`)

## Manual Test Cases

### 1. Basic Chart Creation

\`\`\`bash
pnpm dev
\`\`\`

In the interactive CLI:
\`\`\`
🌌 you> /chart create Build chart system | Need chart infrastructure
\`\`\`

**Expected:**
- Chart created successfully
- Chart ID displayed
- No circular reference errors

### 2. List Charts

\`\`\`
🌌 you> /charts
\`\`\`

**Expected:**
- List of active charts
- Progress bars displayed
- Chart metadata shown

### 3. Add Action Step

\`\`\`
🌌 you> /chart add-action Implement MCP client | Current: No MCP integration
\`\`\`

**Expected:**
- Action added to first chart
- Success message displayed

### 4. Launch Web Visualizer

\`\`\`
🌌 you> /web
\`\`\`

**Expected:**
- Browser opens at http://localhost:3000
- Chart visualizer displays
- Port allocated in registry

### 5. Multi-Chart Context

\`\`\`
🌌 you> /contexts
\`\`\`

**Expected:**
- List of active chart sessions
- Port assignments shown
- Focused chart indicated

### 6. Create Dependency

\`\`\`
🌌 you> /link chart-1 chart-2
\`\`\`

**Expected:**
- Dependency created
- Success message displayed

### 7. View Dependencies

\`\`\`
🌌 you> /deps
\`\`\`

**Expected:**
- Dependency graph displayed
- Cycle detection runs
- Critical path shown (if dependencies exist)

### 8. Unified Progress

\`\`\`
🌌 you> /progress
\`\`\`

**Expected:**
- Overall progress across charts
- Per-chart progress breakdown
- Progress bars rendered

## Regression Tests

### Error Handling

**Test circular reference fix:**
\`\`\`
🌌 you> /chart create Test | Testing
\`\`\`

**Should NOT see:**
\`\`\`
❌ Converting circular structure to JSON
\`\`\`

**Should see:**
\`\`\`
✓ Chart created: <chart-id>
\`\`\`

### Engine Feature Gating

**Test with non-Claude engine:**
\`\`\`bash
pnpm dev --gemini
🌌 you> /charts
\`\`\`

**Expected:**
\`\`\`
❌ Chart operations not available with gemini engine.
   Supported engines: claude
   Switch engine with: --claude
\`\`\`

## Known Issues

- [ ] First-time MCP connection may take 2-3 seconds
- [ ] Chart file path must exist or will be created at `.miadi/chart.jsonl`
- [ ] Port 3000-3010 must be available for /web launcher

## Debug Mode

If issues arise, check:

\`\`\`bash
# MCP server logs
cat ~/.config/miadi-code/chart-registry.json

# Session metadata
ls ~/.config/miadi-code/sessions/

# Chart file
cat .miadi/chart.jsonl
\`\`\`

## Success Criteria

All commands should:
- ✅ Execute without circular reference errors
- ✅ Display formatted output
- ✅ Respect engine feature gating
- ✅ Persist state to registry
- ✅ Handle MCP connection gracefully
