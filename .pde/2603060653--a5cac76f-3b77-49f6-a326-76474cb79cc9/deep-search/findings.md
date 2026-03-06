# Facet 1 Deep-Search Findings — Server + UI + MCP

**PDE UUID**: a5cac76f-3b77-49f6-a326-76474cb79cc9
**Completed**: 2026-03-06

## Existing Patterns Found

### Redis Connection
- Upstash Redis via `@upstash/redis`, env-driven (`KV_REST_API_URL`, `KV_REST_API_TOKEN`)
- Initialized per-route (not shared singleton)

### Auth Pattern
- Bearer token via `THREEWAY_EH_TOKEN` or `EH_TOKEN`
- Non-production fallback: accepts requests if token not configured
- Middleware skips all `/api/` routes (line 8 of middleware.ts)

### Tracing
- `lib/tracer.ts` — `trace("label", {data})`, JSON-line to `logs.miadi.log`
- Convention: `"pde.webhook.stored"`, `"pde.webhook.queued"`

### MCP Tool Registry
- 19 categories exist, no PDE category yet
- Registration pattern: tool-specific files in `mcp_server/src/tools/`
- Category numbering is implicit in comments

### UI Dashboard Pattern
- Card-based grids using ShadCN components
- Four Directions color scheme: yellow=EAST, red=SOUTH, blue=WEST, green=NORTH
- Client components with "use client", useState + useEffect + useCallback
- Loading states with simple indicators

### Middleware
- API routes bypass auth entirely
- Protected paths: `/c/`, `/admin/`, `/docs/apis/`, `/narrative-performance`
- `/pde/` NOT in protected paths — public access confirmed

## Implementation Guidance
- All new API routes must replicate webhook auth + trace + error patterns exactly
- Redis keys follow hierarchical namespace: `pde:{type}:{id}`
- MCP tools call API routes via fetch (not direct Redis)
- UI fetches from `/api/pde/` endpoints with optional auth
