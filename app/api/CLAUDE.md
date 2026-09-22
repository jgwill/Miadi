# App API Routes

Next.js 14 App Router API layer — 40+ route folders, each with a `route.ts` exporting named HTTP handlers (`GET`, `POST`, etc.) that bridge the UI to the Miadi Three-Pathway Agent System.

## How to Work Here

Every route is a thin connector — validate input, delegate to backend service, shape response. Business logic does not live here. When you add a route, you're extending the Miadi API surface; treat it as a contract, not a convenience.

## Patterns

- HTTP handlers: named exports only — `export async function GET(request: Request)`
- Observability: `trace()` from `@/lib/tracer` — never `console.log`
- Request body: `request.json()` — query: `new URL(request.url).searchParams`
- Response: `NextResponse.json()` with explicit status codes
- Error shape: always `{ error: string, message: string }` JSON
- NEVER add a route without documenting intent or a matching rispec

## Key Decisions

- Routes mirror Miadi API surface areas 1:1 (memory, agent, ceremony, stc, narrative-bridge, hooks, etc.)
- Root `route.ts` is a catch-all SMS debug trap — do not repurpose or rename it
- No shared utilities injected across routes except `@/lib/tracer` — each route is self-contained
- Auth check before any data access — session or Bearer token, never expose raw keys

## Key Files

- `route.ts` — Root catch-all (SMS debug); golden example of `trace()` usage
- `hooks/` — Webhook ingestion surface (GitHub, Notion, etc.)
- `narrative-bridge/` — Three-perspective narrative analysis
- `memory/` — Memory read/write routes
- `stc/` — Structural tension / workspace-aware execution surface

## Pitfalls

| Mistake | Fix |
|---------|-----|
| `console.log` for events | `trace()` from `@/lib/tracer` |
| Logic inside route handler | Extract to `lib/` service layer |
| Bare `#number` issue refs in comments | `jgwill/Miadi#number` always |
| Assuming all subdirs have `route.ts` | Some are sub-route groups only |
