# Plan-Insight Migration: claude_hooks → Miadi-18 Platform

## Context

`/src/scripts/claude_hooks/pre_tool_use_hook.sh` intercepts Claude's `ExitPlanMode` event, saves the plan to `/src/_sessiondata/<session_id>/plans/`, then calls `/src/miette/claude-plan-insights/miette_claude_plan_perspective_claude.sh` asynchronously.

That script launches a full non-interactive Claude Code session that:
- Generates Mia's structured summary + Miette's narrative echo
- Creates a Structural Tension Chart via `claude-plan-miette-perspective-chart` MCP
- Creates `miette_perspective.md` alongside the plan file
- Logs everything to Langfuse via `coaiapy_aetherial` MCP

**None of this is connected to Miadi-18 yet.** The reaction lives in standalone shell scripts.

## Desired State

The platform (Miadi-18) receives plan events from Claude Code hooks and handles all Mia/Miette analysis natively:

```
ExitPlanMode (Claude hook)
  → save plan to sessiondata/
  → POST /api/session/plan-insight (Miadi-18)
      → generate Mia summary + Miette narrative
      → create STC chart (/api/stc)
      → log to Langfuse (coaia)
      → write miette_perspective.md back to session folder
```

## Implementation Scope (Claude Code hooks first)

### 1. New API Route: `app/api/session/plan-insight/route.ts`

POST payload:
```json
{
  "plan_content": "...",
  "plan_path": "/src/_sessiondata/<id>/plans/session_<id>_<ts>.md",
  "plan_filename": "session_<id>_<ts>",
  "session_id": "<uuid>",
  "session_folder": "/src/_sessiondata/<uuid>",
  "source_agent": "claude"
}
```

- `plan_path` — full absolute path to the saved plan file
- `plan_filename` — basename without extension; used for Langfuse trace naming and idempotency key
- `plan_content` — inline content sent by the hook (already in memory at save time; avoids async filesystem re-read coupling)

Response (accepted):
```json
{
  "status": "processing",
  "job_id": "<uuid>",
  "idempotency_key": "<sha256(session_id+plan_filename)>"
}
```

Platform rejects duplicate keys with 409:
```json
{
  "status": "duplicate",
  "idempotency_key": "<sha256(session_id+plan_filename)>",
  "existing_job_id": "<uuid>"
}
```

**Idempotency**: the route computes `sha256(session_id + plan_filename)` on arrival and rejects with 409 if that key was already accepted. Both `PreToolUse` and `PostToolUse` can fire for the same `ExitPlanMode` event — only the first wins.

The route triggers async processing (non-blocking — hook must return fast).

### 2. Plan-Insight Service: `lib/plan-insight/`

- `generatePerspective(payload)` — orchestrates Mia/Miette analysis
- Reads session hook JSONL files for context (`_claude_user_inputs.jsonl`, etc.)
- Calls `/api/stc` to create Structural Tension Chart
- Returns `miette_perspective` content in the job result (hook polls and writes the file — see Key Design Decisions)
- On success: creates/updates Langfuse trace via coaia integration
- On failure: logs error trace to Langfuse (not only success path)

### 3. Hook Adapter: update `/src/scripts/claude_hooks/pre_tool_use_hook.sh`

In the `ExitPlanMode` block, after saving the plan file, add:

```bash
MIADI_URL="${MIADI_API_URL:-http://localhost:3335}"
curl -s -X POST "$MIADI_URL/api/session/plan-insight" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${MIADI_API_TOKEN:-}" \
  -d "{\"plan_content\":$(cat "$plan_file" | jq -Rs .),\"plan_path\":\"$plan_file\",\"plan_filename\":\"$plan_filename\",\"session_id\":\"$session_id\",\"session_folder\":\"$output_dir\",\"source_agent\":\"claude\"}" &
```

Keep the existing `miette_claude_plan_perspective_claude.sh` call as fallback until platform is stable.

## Files to Create/Modify in Miadi-18

| File | Action |
|------|--------|
| `app/api/session/plan-insight/route.ts` | CREATE — POST accepts plan events and returns accepted/duplicate status |
| `app/api/session/plan-insight/[job_id]/route.ts` | CREATE — GET returns job state/result including `miette_perspective` for hook write-back |
| `lib/plan-insight/generatePerspective.ts` | CREATE |
| `lib/plan-insight/readSessionContext.ts` | CREATE |
| `lib/plan-insight/types.ts` | CREATE |

## Files to Modify Outside Miadi-18 (after platform is ready)

| File | Change |
|------|--------|
| `/src/scripts/claude_hooks/pre_tool_use_hook.sh` | Add curl POST to plan-insight API |

## Environment Variables Needed

- `MIADI_API_URL` — platform URL (default `http://localhost:3335`)
- `MIADI_API_TOKEN` — matches existing `MCP_AUTH_TOKEN` or `EH_TOKEN`

## Key Design Decisions

- **Non-blocking**: Hook returns immediately, platform processes async
- **Fallback**: Keep old shell script call until migration is validated
- **Source-agnostic**: `source_agent` field prepares for codex/gemini expansion later
- **Write-back**: Platform returns `miette_perspective` content in the job result; hook writes the file via `GET /api/session/plan-insight/{job_id}` poll. No filesystem mount required.

## Related

- Existing STC API: `app/api/stc/`
- Existing session API: `app/api/session/`
- PDE webhook: `app/api/pde/webhook/`
- Hook source: `/src/scripts/claude_hooks/pre_tool_use_hook.sh`
- Plan script: `/src/miette/claude-plan-insights/miette_claude_plan_perspective_claude.sh`
- jgwill/src#477
- jgwill/Miadi#354 — tracking issue for this migration
