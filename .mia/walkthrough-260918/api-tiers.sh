#!/usr/bin/env bash
# The API tiers, over HTTP: legacy writer / reader / public-mirror tokens, an admin's
# own token, a reader-role person (integration_ai carries read_public_api), and a
# participant (no API tier). Brings in two probe people with the writer token and
# deletes them at the end. Otherwise write routes are probed only with tokens the
# gate refuses, except one POST /api/memory probe key with a TTL, and one role
# grant in the community config that is put back to what it was read as.
#
#   ADMIN_TOKEN=<an admin person's token> BASE=http://127.0.0.1:3335 \
#     bash .mia/walkthrough-260918/api-tiers.sh
#
# BASE should be a non-loopback front (tailnet or ngrok) to exercise the tokens:
# loopback is admitted without one when MIADI_GATE_TRUST_LOOPBACK_HOST=1.
set -u
cd "$(dirname "$0")/../.."
BASE="${BASE:?BASE required}"
ADMIN="${ADMIN_TOKEN:?ADMIN_TOKEN required}"
env_of() { grep -E "^$1=" .env | head -1 | cut -d= -f2- | tr -d "\"' \r"; }
W="$(env_of MIADI_API_TOKEN_WRITER)"; R="$(env_of MIADI_API_TOKEN_READER)"; PUB="$(env_of NEXT_PUBLIC_MIADI_API_TOKEN_READER)"
stamp="$(date +%s)"; fails=0; ids=()

code() { # method path token [body] [extra curl args...]
  local m="$1" p="$2" t="$3" b="${4:-}"; shift 4 2>/dev/null || shift $#
  curl -s -o /dev/null -w "%{http_code}" -X "$m" ${t:+-H "Authorization: Bearer $t"} ${b:+-H "content-type: application/json" -d "$b"} "$@" "$BASE$p"
}
expect() { # label want got
  if [ "$2" = "$3" ]; then printf "  ok   %-58s %s\n" "$1" "$3"; else printf "  FAIL %-58s want %s got %s\n" "$1" "$2" "$3"; fails=$((fails+1)); fi
}
bring_in() { # name role -> "id token"
  curl -s -X POST -H "Authorization: Bearer $W" -H "content-type: application/json" \
    -d "{\"name\":\"$1\",\"role\":\"$2\"}" "$BASE/api/identity/people" \
    | python3 -c 'import json,sys; d=json.load(sys.stdin); print(d["person"]["id"], d["token"])'
}

read -r RID READER_P < <(bring_in "Probe reader $stamp" integration_ai); ids+=("$RID")
read -r PID PART_P < <(bring_in "Probe participant $stamp" participant); ids+=("$PID")
echo "probe people: $RID (integration_ai) $PID (participant)"

echo "what /api/identity/me says each token reaches"
tier_of() { curl -s -H "Authorization: Bearer $1" "$BASE/api/identity/me" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("api_tier"))'; }
expect "admin person"                write "$(tier_of "$ADMIN")"
expect "reader-role person"          read "$(tier_of "$READER_P")"
expect "participant person"          None "$(tier_of "$PART_P")"

echo "reads through requireApiAccess (/api/tide/herdr)"
expect "no token"                    401 "$(code GET /api/tide/herdr "")"
expect "legacy writer"               200 "$(code GET /api/tide/herdr "$W")"
expect "legacy reader"               200 "$(code GET /api/tide/herdr "$R")"
expect "public mirror (never here)"  401 "$(code GET /api/tide/herdr "$PUB")"
expect "admin person"                200 "$(code GET /api/tide/herdr "$ADMIN")"
expect "reader-role person"          200 "$(code GET /api/tide/herdr "$READER_P")"
expect "participant person"          403 "$(code GET /api/tide/herdr "$PART_P")"

echo "reads through a route's validateToken (/api/scan)"
expect "no token"                    401 "$(code GET '/api/scan?pattern=*&limit=1' "")"
expect "public mirror (reader here)" 200 "$(code GET '/api/scan?pattern=*&limit=1' "$PUB")"
expect "admin person"                200 "$(code GET '/api/scan?pattern=*&limit=1' "$ADMIN")"
expect "reader-role person"          200 "$(code GET '/api/scan?pattern=*&limit=1' "$READER_P")"
expect "participant person"          401 "$(code GET '/api/scan?pattern=*&limit=1' "$PART_P")"

echo "writes (/api/memory POST, refused before any write unless admitted)"
body="{\"key\":\"api-tiers:probe:$stamp\",\"value\":\"probe\",\"ttl\":60}"
expect "legacy reader"               401 "$(code POST /api/memory "$R" "$body")"
expect "reader-role person"          401 "$(code POST /api/memory "$READER_P" "$body")"
expect "participant person"          401 "$(code POST /api/memory "$PART_P" "$body")"
expect "admin person (TTL 60s key)"  200 "$(code POST /api/memory "$ADMIN" "$body")"

echo "writes through requireApiAccess (/api/tide/steer, empty body: gate first)"
expect "reader-role person"          403 "$(code POST /api/tide/steer "$READER_P" '{}')"
expect "participant person"          403 "$(code POST /api/tide/steer "$PART_P" '{}')"
expect "legacy reader"               401 "$(code POST /api/tide/steer "$R" '{}')"

echo "the identity cookie"
jar="$(mktemp)"; curl -s -o /dev/null -c "$jar" -H "content-type: application/json" -d "{\"token\":\"$ADMIN\"}" "$BASE/api/identity/login"
expect "admin cookie, GET read"      200 "$(code GET /api/tide/herdr "" "" -b "$jar")"
cap="$(curl -s -b "$jar" "$BASE/api/chronicle/attention?capabilities=1" | python3 -c 'import json,sys; print(json.load(sys.stdin)["capabilities"]["answer"])')"
expect "admin cookie, capability answer on GET" True "$cap"
cap="$(curl -s -H "Authorization: Bearer $READER_P" "$BASE/api/chronicle/attention?capabilities=1" | python3 -c 'import json,sys; print(json.load(sys.stdin)["capabilities"]["answer"])')"
expect "reader-role person, capability answer" False "$cap"
rm -f "$jar"

echo "a grant takes effect on the next request (Config → Reads the API, restored after)"
before="$(curl -s -H "Authorization: Bearer $W" "$BASE/api/identity/config" | python3 -c 'import json,sys; print(json.dumps({"role_grants": json.load(sys.stdin)["config"]["role_grants"]}))')"
granted="$(echo "$before" | python3 -c 'import json,sys; g=json.load(sys.stdin); r=g["role_grants"]; r["participant"]=sorted(set(r.get("participant",[]))|{"read_public_api"}); print(json.dumps(g))')"
expect "grant participant read"      200 "$(code PUT /api/identity/config "$W" "$granted")"
expect "participant person, granted" 200 "$(code GET /api/tide/herdr "$PART_P")"
expect "participant, write still"    403 "$(code POST /api/tide/steer "$PART_P" '{}')"
expect "restore role_grants"         200 "$(code PUT /api/identity/config "$W" "$before")"
expect "participant person, restored" 403 "$(code GET /api/tide/herdr "$PART_P")"

echo "NCP studio session"
tier="$(curl -s -X POST -H "Authorization: Bearer $ADMIN" "$BASE/api/ncp/session" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("tier"))')"
expect "admin person exchanges for"  writer "$tier"
tier="$(curl -s -X POST -H "Authorization: Bearer $READER_P" "$BASE/api/ncp/session" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("tier"))')"
expect "reader-role person exchanges for" reader "$tier"
expect "participant person"          401 "$(code POST /api/ncp/session "$PART_P")"

for id in "${ids[@]}"; do
  echo "cleanup: delete $id → $(code DELETE "/api/identity/people/$id" "$W")"
done
echo "failures: $fails"
exit "$fails"
