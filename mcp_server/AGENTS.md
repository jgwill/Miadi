# AGENTS.md — Miadi MCP Server (Developer Internal)

This file provides guidance to Claude Code when working in `mcp_server/`.

## Architecture

\`\`\`
Client (Claude.ai / VS Code / Copilot) → HTTP POST /mcp → Express + StreamableHTTPServerTransport → Tool Handler → Miadi API
\`\`\`

### Entry Points

| File | Purpose | Command |
|------|---------|---------|
| `src/index-remote.ts` | HTTP remote server (Claude.ai, remote clients) | `npm run start:remote` |
| `src/index.ts` | Standard stdio MCP server (local clients) | `npm start` |

### Key Components

- **`src/api-client.ts`** — HTTP client with Bearer token auth (`MIADI_API_TOKEN_WRITER`, falling back to `MIADI_API_TOKEN_READER`)
- **`src/api-error.ts`** — portal error normalization: 404 → `{found:false}`, failures keep status + the portal's own body
- **`src/tools/*.ts`** — 17 tool modules, each exporting an object of named functions
- **`src/types.ts`** — TypeScript interfaces from OpenAPI spec
- **`src/tool-registry.ts`** — Role-based tool selection engine (env var driven)
- **`src/utils.ts`** — Error handling, validation helpers

### HTTP Endpoints (index-remote.ts)

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/health` | Health check (status, version, tool count) |
| `GET` | `/` | Server info + endpoint listing |
| `POST` | `/mcp` | **Primary MCP endpoint** (JSON-RPC) |
| `GET` | `/mcp` | MCP SSE fallback |
| `DELETE` | `/mcp` | MCP session cleanup |

**⚠️ No other endpoints exist.** No `/mcp/jsonrpc`, no `/.well-known/oauth-*`, no `/oauth/*`.

### Authentication

Both HTTP entry points require `Authorization: Bearer <token>` on `/mcp`. `MCP_AUTH_TOKEN` must contain at least 32 characters; missing/short values prevent HTTP startup. `/health` and `/` (where provided) are unauthenticated.

The token this server presents to the **portal** is separate: `MIADI_API_TOKEN_WRITER` (preferred) or `MIADI_API_TOKEN_READER`. The tier matters — `/api/memory` POST, `list=true` key listing and `/api/forge-state` all answer 401 to a reader-tier token, which is what made half the memory tools look broken.

### CORS

`MCP_ALLOWED_ORIGINS` is an exact comma-separated list, defaulting to `https://claude.ai`, `https://api.claude.ai`, and `https://app.claude.ai`. Foreign browser origins are rejected before MCP handling; requests without Origin still require authentication. Wildcard tunnel origins are not allowed.

## Required Environment

\`\`\`bash
MIADI_API_TOKEN_WRITER=<writer-tier token>   # or MIADI_API_TOKEN_READER; one is required
MIADI_MCP_API_URL=<portal base url>          # defaults to http://localhost:3335
MCP_AUTH_TOKEN=<private random ingress token, at least 32 characters> # HTTP only
\`\`\`

### Optional

\`\`\`bash
MCP_PORT=3330                          # Default: 3330
MCP_HOST=127.0.0.1                      # Loopback by default
MIADI_TOOLS_ROLE=developer             # Predefined role (developer|storyteller|researcher|agent|administrator|observer|minimal)
MIADI_TOOLS_ENABLED=memory,session     # Category or tool-level selection
MIADI_TOOLS_DISABLED=workflow,forge    # Exclusions
MIADI_HIDE_UNACCEPTABLE=true           # Hide broken/partial tools (auto for non-developer roles)
LOG_LEVEL=debug                        # Verbose logging
NGROK_DOMAIN=your-domain.ngrok-free.app  # For start-with-ngrok.sh
\`\`\`

## Development Commands

\`\`\`bash
npm run build              # Build both std + remote
npm run build:remote       # Remote server only
npm run dev                # Local dev with auto-reload
npm run dev:remote         # Remote dev with auto-reload
npm run start:remote       # Production remote server
npm start                  # Production local server
./scripts/start-with-ngrok.sh [port]  # Remote + ngrok tunnel
\`\`\`

## Tool Registration Pattern

Tools in `index-remote.ts` use `registerMiadiTool()` with:
1. Zod schema for parameters
2. Intelligent parameter adapter for common misuse patterns (e.g., `key` → `keys[]`)
3. Switch-based argument unpacking per tool name

\`\`\`typescript
registerMiadiTool(
  'toolName',
  'Description',
  { param: z.string().describe('...') },
  async (args) => toolModule.func(args.param)
);
\`\`\`

**CRITICAL**: Incomplete Zod schemas cause MCP protocol failures. Every parameter must be declared.

## Tool Status & Limitations

### Known Broken (❌)

- `miadi-register-agent` — Agent subscription API broken
- `miadi-get-agent-events` — Part of broken agent system
- `miadi-switch-mode` / `miadi-switch-persona` — Never reliably worked
- `miadi-generate-story` — AI generates unrelated content

### Partial (⚠️)

- Session management tools — functional but limited value
- Capability resolution — not connected to actual behaviors

### Working & Tested (✅)

- All memory tools (9)
- All AI tools (2)
- All forge tools (3)
- Live story monitor (5)
- Spiral memory (8)
- Ceremonial diary (9)

### Untested (❔)

- Data structures, RAG, database intelligence, integration tools (v2.0+ additions)

See `TOOL_STATUS.md` for per-tool status.

## Error Handling

\`\`\`
API Error → Axios Interceptor → Tool Error Handler → MCP JSON-RPC Error → Client
\`\`\`

- Axios interceptors transform HTTP errors
- Tool-level try/catch with user-friendly messages
- `console.error` in production can interfere with stdio MCP — avoid in `index.ts`

## Testing

Tests use **real API endpoints** (not mocked). Requires configured env vars.

\`\`\`bash
./tests/run-all-tests.sh
./tests/quick-test.sh
./tests/test-connectivity.sh
./tests/test-memory-operations.sh
./tests/test-session-management.sh
\`\`\`

## Adding New Tools

1. Define interfaces in `src/types.ts`
2. Add API method in `src/api-client.ts`
3. Implement in `src/tools/<category>-tools.ts`
4. Register in `src/index.ts` (local) and `src/index-remote.ts` (remote)
5. Add to `TOOL_CATEGORIES` in `src/tool-registry.ts`
6. Build and test

## References

- [REMOTE_MCP_TRANSFORMATION_GUIDE.md](./REMOTE_MCP_TRANSFORMATION_GUIDE.md) — Transform any MCP server to remote connector
- [MCP_LEARNING_NOTES.md](./MCP_LEARNING_NOTES.md) — SDK pattern analysis
- [TOOL_STATUS.md](./TOOL_STATUS.md) — Per-tool quality status
- [ROLES.md](./ROLES.md) — Role definitions and tool presets
