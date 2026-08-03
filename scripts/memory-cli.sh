#!/usr/bin/env bash
set -e

if [[ -f ".env" ]]; then
  set -a
  source .env
  set +a
elif [[ -f "$HOME/.env" ]]; then
  set -a
  source "$HOME/.env"
  set +a
fi

BASE_URL="${EH_API_URL:-http://localhost:3000}"
TOKEN="${MIADI_API_TOKEN_WRITER:-$TOKEN}"

if [[ -z "$TOKEN" ]]; then
  echo "MIADI_API_TOKEN_WRITER or TOKEN environment variable is required" >&2
  exit 1
fi

cmd="$1"
case "$cmd" in
  store)
    key="$2"
    value="$3"
    ttl="${4:--1}"
    curl -s -X POST "$BASE_URL/api/memory" \
      -H "Authorization: Bearer $TOKEN" \
      -H "Content-Type: application/json" \
      -d "{\"key\":\"$key\",\"value\":\"$value\",\"ttl\":$ttl}"
    ;;
  ttl)
    key="$2"
    ttl="${3:--1}"
    curl -s -X POST "$BASE_URL/api/memory/ttl" \
      -H "Authorization: Bearer $TOKEN" \
      -H "Content-Type: application/json" \
      -d "{\"key\":\"$key\",\"ttl\":$ttl}"
    ;;
  *)
    echo "Usage: $0 store <key> <value> [ttl] | ttl <key> <ttl>" >&2
    exit 1
    ;;
esac
