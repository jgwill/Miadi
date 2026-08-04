#!/bin/bash
# scripts/stc-triage-key.sh
# Write an STC triage memory key — the measurable result of a steered mention.
#
# The steering layer (lib/stc/steering.ts) hands a rendered prompt to the agent
# living in the `stcbot` tmux session. That agent calls THIS script to record its
# triage. The writer token is read from the environment here so it never appears
# in config/stc-steering.json, in a prompt, or in a tmux scrollback.
#
# Usage:
#   scripts/stc-triage-key.sh <key> <json-or-text-value> [ttl-seconds]
#
# Example:
#   scripts/stc-triage-key.sh stc:triage:jgwill-dummass:stcissue:29 \
#     '{"verdict":"enhancement","chartId":"chart_1785900000000","next_step":"open scoped issue","confidence":0.8}'
#
# chartId: the steering prompt now carries the chart the pipeline drafted for
# this mention ({{chartId}}) — carry it into the verdict JSON so the 7-day
# Redis key and the durable chart store stay linked by one identifier.
# Architecture-class verdicts add "delegate_to":"mia"; the platform re-steers
# to that seat with the same chartId (config/stc-steering.json classRoutes).
#
# Ref: jgwill/Miadi#549

set -uo pipefail

KEY="${1:-}"
VALUE="${2:-}"
TTL="${3:-604800}"   # 7 days by default

if [ -z "$KEY" ] || [ -z "$VALUE" ]; then
  echo "usage: $0 <key> <value> [ttl-seconds]" >&2
  exit 2
fi

case "$KEY" in
  stc:triage:*) : ;;
  *)
    echo "refusing: key must begin with 'stc:triage:' (got '$KEY')" >&2
    echo "  the passive webhook log owns stc:mention:* — triage writes its own namespace" >&2
    exit 2
    ;;
esac

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"
BASE_URL="${MIADI_BASE_URL:-http://127.0.0.1:3335}"

# Resolve the writer token: environment first, then the repo .env, then /src/_env.sh.
TOKEN="${MIADI_API_TOKEN_WRITER:-}"
if [ -z "$TOKEN" ] && [ -f "$REPO_ROOT/.env" ]; then
  TOKEN=$(grep -E '^MIADI_API_TOKEN_WRITER=' "$REPO_ROOT/.env" 2>/dev/null | head -1 | cut -d= -f2- | tr -d '"'"'"' \r')
fi
if [ -z "$TOKEN" ] && [ -f /src/_env.sh ]; then
  # shellcheck disable=SC1091
  TOKEN=$( . /src/_env.sh 2>/dev/null; printf '%s' "${MIADI_API_TOKEN_WRITER:-} " | tr -d ' ' )
fi

if [ -z "$TOKEN" ]; then
  echo "no MIADI_API_TOKEN_WRITER available — cannot write '$KEY'" >&2
  echo "  export it, or add it to $REPO_ROOT/.env" >&2
  exit 1
fi

BODY=$(jq -n --arg k "$KEY" --arg v "$VALUE" --argjson t "$TTL" \
  '{key:$k, value:$v, ttl:$t}') || {
    echo "failed to build request body (is jq installed?)" >&2; exit 1; }

RESP=$(curl -s -m 15 -w $'\n%{http_code}' -X POST "$BASE_URL/api/memory" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "$BODY" 2>&1)

CODE=$(printf '%s' "$RESP" | tail -1)
PAYLOAD=$(printf '%s' "$RESP" | sed '$d')

if [ "$CODE" = "200" ] || [ "$CODE" = "201" ]; then
  echo "✅ triage key written: $KEY (ttl ${TTL}s)"
  printf '%s\n' "$PAYLOAD"
  exit 0
fi

echo "❌ triage write failed (http $CODE) for $KEY" >&2
printf '%s\n' "$PAYLOAD" >&2
exit 1
