#!/usr/bin/env bash
# =============================================================================
# PROPOSAL ARTIFACT — DO NOT EDIT /src/scripts directly from this file.
# This is a read-only hook proposal for human review and authorization.
# Applies to: /src/scripts/claude_hooks/pre_tool_use_hook.sh
# Issue: jgwill/Miadi#354
# Wave: Copilot Wave 1
# =============================================================================
#
# CONTEXT
# -------
# The ExitPlanMode block in pre_tool_use_hook.sh already saves a plan file
# and calls miette_claude_plan_perspective_claude.sh asynchronously.
# This proposal adds a parallel platform POST to Miadi-18, keeping the
# legacy fallback until the platform is validated.
#
# INSTRUCTIONS FOR THE AUTHORIZING HUMAN
# ----------------------------------------
# 1. Review the curl block below.
# 2. Ensure MIADI_API_URL and MIADI_API_TOKEN are exported in the shell
#    environment (or in the hook launcher environment).
# 3. Merge into the ExitPlanMode block of pre_tool_use_hook.sh AFTER the
#    plan file is saved and plan_filename / plan_file / session_id /
#    output_dir variables are set.
# 4. Keep the legacy miette_claude_plan_perspective_claude.sh call in place
#    until /api/session/plan-insight returns consistent "completed" results.
#
# REQUIRED ENV VARS
# -----------------
# MIADI_API_URL     — Miadi-18 base URL (default: http://localhost:3335)
# MIADI_API_TOKEN   — Bearer token matching MCP_AUTH_TOKEN / EH_TOKEN in Miadi-18
#
# =============================================================================

# ── Drop-in block for the ExitPlanMode section of pre_tool_use_hook.sh ────────

# (Variables expected to already exist in the ExitPlanMode block:
#   $plan_file       — full path to the saved plan file
#   $plan_filename   — basename without extension
#   $session_id      — Claude session UUID
#   $output_dir      — session folder / _sessiondata/<uuid>)

MIADI_URL="${MIADI_API_URL:-http://localhost:3335}"

# POST plan content inline via jq -Rs to handle newlines and special chars
PLAN_INSIGHT_RESPONSE=$(
  curl -s -X POST "$MIADI_URL/api/session/plan-insight" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer ${MIADI_API_TOKEN:-}" \
    -d "$(jq -Rns \
      --arg plan_content "$(cat "$plan_file")" \
      --arg plan_path "$plan_file" \
      --arg plan_filename "$plan_filename" \
      --arg session_id "$session_id" \
      --arg session_folder "$output_dir" \
      --arg source_agent "claude" \
      '{plan_content: $plan_content, plan_path: $plan_path, plan_filename: $plan_filename, session_id: $session_id, session_folder: $session_folder, source_agent: $source_agent}'
    )" 2>/dev/null
)

PLAN_INSIGHT_JOB_ID=$(echo "$PLAN_INSIGHT_RESPONSE" | jq -r '.job_id // empty' 2>/dev/null)
PLAN_INSIGHT_STATUS=$(echo "$PLAN_INSIGHT_RESPONSE" | jq -r '.status // empty' 2>/dev/null)

if [ -n "$PLAN_INSIGHT_JOB_ID" ]; then
  echo "[plan-insight] Accepted by Miadi-18: job_id=$PLAN_INSIGHT_JOB_ID status=$PLAN_INSIGHT_STATUS" >&2

  # ── Poll for completion and write miette_perspective.md ──────────────────
  POLL_MAX=12     # 12 × 5s = 60 seconds max
  POLL_COUNT=0
  MIETTE_WRITTEN=0

  while [ "$POLL_COUNT" -lt "$POLL_MAX" ]; do
    sleep 5
    POLL_COUNT=$((POLL_COUNT + 1))

    JOB_RESULT=$(
      curl -s "$MIADI_URL/api/session/plan-insight/$PLAN_INSIGHT_JOB_ID" \
        -H "Authorization: Bearer ${MIADI_API_TOKEN:-}" 2>/dev/null
    )
    JOB_STATUS=$(echo "$JOB_RESULT" | jq -r '.status // empty' 2>/dev/null)

    if [ "$JOB_STATUS" = "completed" ]; then
      MIETTE_CONTENT=$(echo "$JOB_RESULT" | jq -r '.miette_perspective.full_content // empty' 2>/dev/null)
      if [ -n "$MIETTE_CONTENT" ]; then
        PERSPECTIVE_FILE="${output_dir}/plans/${plan_filename}_miette_perspective.md"
        echo "$MIETTE_CONTENT" > "$PERSPECTIVE_FILE"
        echo "[plan-insight] miette_perspective.md written: $PERSPECTIVE_FILE" >&2
        MIETTE_WRITTEN=1
      fi
      break
    elif [ "$JOB_STATUS" = "failed" ]; then
      echo "[plan-insight] Job failed — falling back to legacy script" >&2
      break
    fi
  done

  if [ "$MIETTE_WRITTEN" -eq 0 ]; then
    echo "[plan-insight] Perspective not written within timeout or job failed — legacy fallback active" >&2
  fi
elif [ "$PLAN_INSIGHT_STATUS" = "duplicate" ]; then
  EXISTING_JOB=$(echo "$PLAN_INSIGHT_RESPONSE" | jq -r '.existing_job_id // empty' 2>/dev/null)
  echo "[plan-insight] Duplicate detected, existing_job_id=$EXISTING_JOB" >&2
else
  echo "[plan-insight] Platform unavailable or error — legacy fallback active" >&2
fi

# ── Legacy fallback (keep until platform is validated) ────────────────────────
# This call is already in the ExitPlanMode block; keep it in place.
# "$MIETTE_SCRIPT_PATH" "$plan_file" "$session_id" &
