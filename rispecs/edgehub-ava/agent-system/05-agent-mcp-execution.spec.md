# Agent MCP Execution Specification

**Status**: ⚠️ IN PROGRESS - BLOCKED
**Issue**: #103
**Last Updated**: 2025-11-28
**Version**: 0.1.0 (Incomplete)

## Desired Outcome Definition

Enable the web portal to programmatically execute Claude Code agents with full MCP (Model Context Protocol) server access, allowing agents triggered via `/api/agent/execute` to use platform tools (coaiapy, session-insights, miadi MCP servers) for autonomous task completion.

## Current Reality

The agent execution system successfully maps personas to agent types and validates requests, but cannot execute Claude Code CLI commands from Node.js subprocess. The `claude --print` command hangs indefinitely when spawned from the Next.js API route, causing 30-second timeouts and failed executions.

## Natural Progression (Attempted)

### What We Built

1. **ClaudeCodeExecutor** (`lib/claude-code-executor.ts`):
   - Singleton class that spawns `claude --print --output-format json` CLI commands
   - Loads MCP configurations from `aetherial-mcp-config.json` and `mcp-config-agent-session-insights.all.json`
   - Passes MCP server arguments via `--mcp-config` flags
   - Injects system prompts via `CLAUDE_SYSTEM_PROMPT` environment variable
   - Maps agent types to personas (storytelling→Ava, research→William, analysis→Mia, code-review→Linka)

2. **API Route** (`app/api/agent/execute/route.ts`):
   - POST endpoint accepting agentType, task, context, streaming, and options
   - Validates agent types and task content
   - Returns execution results or stream URLs
   - Added `maxDuration = 120` export (Vercel-only, doesn't fix dev timeout)

3. **MCP Configurations**:
   - `aetherial-mcp-config.json`: coaiapy MCP server for structural tension tracking
   - `mcp-config-agent-session-insights.all.json`: claude-session-insights MCP server

### What Failed

**Critical Blocker**: The spawned `claude` CLI process hangs indefinitely when invoked from Node.js `child_process.spawn()`.

**Technical Details**:
- Process spawns successfully (visible in `ps aux`)
- No output received on stdout/stderr
- Timeout kills process after 30 seconds (exit code 143 or null)
- Direct execution works: `ssh jgi@gaia 'claude --print --output-format json "Say hello"'` returns JSON response in 16 seconds
- Subprocess execution fails: spawned from Node.js with `stdio: ['pipe', 'pipe', 'pipe']` or `stdio: ['ignore', 'pipe', 'pipe']` both hang

**Attempted Fixes**:
1. Changed stdin from 'pipe' to 'ignore' to prevent stdin blocking ❌ Caused Next.js dev server crash
2. Added `maxDuration = 120` route config ❌ Only applies to Vercel, not dev mode
3. Killed and restarted Next.js dev server ❌ Server failed to restart properly

### Root Cause Hypothesis

The `claude` CLI likely expects an interactive TTY or uses stdin in a way incompatible with Node.js subprocess piping. When spawned without a proper terminal context, it waits indefinitely for input or initialization that never arrives.

## Supporting Structures (Incomplete)

### Completed Components
- ✅ ClaudeCodeExecutor class with MCP config loading
- ✅ Agent persona mapping (10 personas defined)
- ✅ System prompt injection
- ✅ API route with validation
- ✅ MCP server configurations (coaiapy, session-insights)

### Missing Components
- ❌ Working subprocess execution strategy
- ❌ Proper stdio handling for non-interactive claude CLI
- ❌ Timeout management that doesn't kill Next.js
- ❌ Error recovery and retry logic
- ❌ Output streaming implementation
- ❌ Integration testing

## Future Work Recommendations

### Alternative Approaches

**Option 1: Use Claude API directly via Anthropic SDK**
- Import `@anthropic-ai/sdk` (already installed)
- Use `ANTHROPIC_API_KEY` instead of `claude` CLI
- Manually implement MCP tool calling protocol
- Pros: Full control, no subprocess issues
- Cons: Must reimplement MCP tool execution, loses Claude Code authentication

**Option 2: Investigate TTY allocation for subprocess**
- Use `pty` (node-pty) package to provide pseudo-terminal
- Spawn `claude` with PTY instead of regular stdio pipes
- Pros: Matches CLI expectations
- Cons: Adds complexity, may still have issues

**Option 3: Use Claude Code in server mode (if available)**
- Check if Claude Code supports daemon/server mode
- Use IPC or HTTP to communicate with running Claude Code instance
- Pros: Avoids subprocess per request
- Cons: Unknown if such mode exists

**Option 4: Shell script wrapper**
- Create bash script that wraps `claude --print` and handles stdio properly
- Spawn the wrapper script instead of `claude` directly
- Pros: Simple, isolates stdio handling
- Cons: Adds indirection, may not solve underlying issue

### Required Investigation

1. **Claude CLI stdio behavior**: Why does it hang when stdin is piped or ignored?
2. **TTY requirements**: Does `claude --print` require a TTY despite being non-interactive?
3. **Next.js subprocess compatibility**: Are there known issues with long-running subprocesses in Next.js dev mode?
4. **Alternative execution contexts**: Can we run the executor in a separate Node process or worker thread?

### Code References

- Implementation: `lib/claude-code-executor.ts:204-282` (spawn logic)
- API Route: `app/api/agent/execute/route.ts:1-130`
- Configs: `aetherial-mcp-config.json`, `mcp-config-agent-session-insights.all.json`
- Issue: GitHub #103

## Quality Criteria (Not Met)

- ❌ Creating Focus: Users cannot create agent-executed outcomes yet
- ❌ Structural Dynamics: Subprocess execution blocks natural progression
- ❌ Advancing Patterns: System oscillates between spawn and timeout
- ✅ Desired Outcomes: Clear vision of what should be achieved
- ❌ Natural Progression: Forced approach (subprocess) creates resistance

## Implementation Notes

This specification documents a partially completed feature that encountered a fundamental execution blocker. The architecture is sound, but the subprocess strategy needs replacement. Future implementers should review the "Alternative Approaches" section and conduct the "Required Investigation" before continuing this work.

The MCP integration vision remains valid: enabling web-triggered agents to access platform tools autonomously. The execution mechanism must be redesigned to achieve this desired outcome.

---

**Document Type**: RISE Specification (Incomplete)
**Framework**: Reverse-engineering → Intent-extraction → Specification → Export
**Status**: Phase 3 (Specification) - Missing Phase 4 (Export/Execution)
