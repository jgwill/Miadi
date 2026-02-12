# Ledger – Session Tracing & Failure Reproduction

Timestamp: 2025-07-09 09:00

## Context
A Spiral Agent attempted to start a session via `/api/session/start` using the OpenAPI spec. No entries were logged previously → impossible to diagnose. We now added detailed tracing.

## Implementation
1. **lib/tracer.ts** already writes JSON-lines.
2. **lib/session-manager.ts** – added `trace()` in:
   • createSession (start/end)
   • getCurrentSession
   • switchMode / switchPersona (end)
   • storeSessionContent
   • endSession
3. **API routes** instrumented:
   `/session/start`, `/current`, `/end`, `/switch-mode`, `/switch-persona`, `/list`.
4. **CURSOR.md** updated with tracing guidelines.

## Trace Labels
| Source | Label | Notes |
|--------|-------|-------|
| Manager | session.create.* | life-cycle |
| Manager | session.get | every lookup |
| Manager | session.switchMode.end | etc. |
| API | api.session.start.* | HTTP surface |
| API | api.session.list.res | counts |

## Validation Plan
1. Enable tracing: `export TRACE_MODE=1`
2. Re-run failing input:
\`\`\`bash
curl -X POST https://server/api/session/start \
  -H 'Content-Type: application/json' \
  -d '{"persona":"mia-recursive-architect","mode":"desktop","userId":"test"}'
\`\`\`
3. Inspect `/src/logs.miadi.log` for `session.create.*` and `api.session.start.*` entries.

## Expected Outcome
• Clear breadcrumb of request, persona/mode validation, capability resolution, Redis storage.
• If failure persists, trace reveals exact stage.

---
End of ledger.
