#!/bin/bash
# Real test: hit /api/pde/consume with Chain 5 root, verify response.
# Usage: ./scripts/test-pde-consume.sh [base_url]
# Requires: pnpm dev running on :3335

set -e
BASE_URL="${1:-http://localhost:3335}"
ROOT_PATH=".pde/2605021130--1d3b9dec-0c8d-43dc-b477-f0a082b51bda"
SESSION_ID="c42f6a3b-eb9d-4cad-8519-7d39eaf60a25"

echo "━━━ POST /api/pde/consume ━━━"
RESPONSE=$(curl -sS -X POST "$BASE_URL/api/pde/consume" \
  -H "Content-Type: application/json" \
  -d "{\"folder_path\": \"$ROOT_PATH\"}")

echo "$RESPONSE" | jq -e '.success == true' >/dev/null || { echo "✗ POST failed:"; echo "$RESPONSE" | jq .; exit 1; }
echo "$RESPONSE" | jq '{success, root_pde_id, session_id, artifacts_count, redis_key, has_engineer: (.perspectives.engineer | length > 0), has_ceremony: (.perspectives.ceremony | length > 0), has_story: (.perspectives.story | length > 0)}'

echo ""
echo "━━━ GET /api/pde/consume?session_id=$SESSION_ID ━━━"
GET_RESPONSE=$(curl -sS "$BASE_URL/api/pde/consume?session_id=$SESSION_ID")
echo "$GET_RESPONSE" | jq -e '.success == true' >/dev/null || { echo "✗ GET failed:"; echo "$GET_RESPONSE" | jq .; exit 1; }
echo "$GET_RESPONSE" | jq '{success, root_pde_id, session_id, consumed_at}'

echo ""
echo "✓ Both POST and GET passed against Chain 5"
