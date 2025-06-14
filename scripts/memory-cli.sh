#!/usr/bin/env bash
set -e

BASE_URL="${BASE_URL:-http://localhost:3000}"
TOKEN="${ITERAX_TOKEN_WRITER:-$TOKEN}"

if [[ -z "$TOKEN" ]]; then
  echo "ITERAX_TOKEN_WRITER or TOKEN environment variable is required" >&2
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
  scan-values)
    shift
    params=""
    while [ $# -gt 0 ]; do
      params+="&$1"
      shift
    done
    curl -s -H "Authorization: Bearer $TOKEN" "$BASE_URL/api/scan-values?${params#&}"
    ;;
  *)
    echo "Usage: $0 store <key> <value> [ttl] | ttl <key> <ttl> | scan-values [pattern=*] [limit=100] [scanLimit=3000] [regex=...]" >&2
    exit 1
    ;;
esac
