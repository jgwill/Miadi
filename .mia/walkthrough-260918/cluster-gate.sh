#!/usr/bin/env bash
# /c, the Redis key cluster browser, over the public front: nobody signed in sees
# a sign-in prompt and no keys; any signed-in person browses; editing a key and
# the /c/admin config editor are for admins. The key-edit server action is called
# directly by its action id, so its own check is what is proven, not the page
# in front of it. Writes one probe key (TTL) and brings in one probe participant,
# both removed or expiring at the end.
#
#   ADMIN_TOKEN=<an admin person's token> bash .mia/walkthrough-260918/cluster-gate.sh
set -u
cd "$(dirname "$0")/../.."
ADMIN="${ADMIN_TOKEN:?ADMIN_TOKEN required}"
PUB="${BASE:-$(curl -s http://127.0.0.1:4040/api/tunnels | python3 -c 'import json,sys; print(json.load(sys.stdin)["tunnels"][0]["public_url"])')}"
LOCAL=http://127.0.0.1:3335
W="$(grep -E '^MIADI_API_TOKEN_WRITER=' .env | head -1 | cut -d= -f2- | tr -d "\"' \r")"
ACTION="$(python3 -c 'import json; m=json.load(open(".next/server/server-reference-manifest.json"))["node"]; print(next(k for k,v in m.items() if v.get("exportedName")=="updateKeyContent"))')"
stamp="$(date +%s)"; term="cgate${stamp}"; key="${term}:probe"; fails=0
H=(-H "ngrok-skip-browser-warning: 1")

expect() { if [ "$2" = "$3" ]; then printf "  ok   %-56s %s\n" "$1" "$3"; else printf "  FAIL %-56s want %s got %s\n" "$1" "$2" "$3"; fails=$((fails+1)); fi; }
has() { if grep -q -- "$1" <<<"$2"; then echo yes; else echo no; fi; }
jar_for() { local j; j="$(mktemp)"; curl -s -o /dev/null -c "$j" "${H[@]}" -H "content-type: application/json" -d "{\"token\":\"$1\"}" "$PUB/api/identity/login"; echo "$j"; }
page() { curl -s "${H[@]}" ${2:+-b "$2"} "$PUB$1"; }
edit() { # jar content -> the action's answer
  curl -s "${H[@]}" ${1:+-b "$1"} -H "Next-Action: $ACTION" -H "content-type: text/plain;charset=UTF-8" \
    -H "accept: text/x-component" --data "[\"$key\",\"$2\"]" "$PUB/c/$term"
}
value() { curl -s -H "Authorization: Bearer $W" "$LOCAL/api/memory?key=$key" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("value"))'; }

curl -s -o /dev/null -H "Authorization: Bearer $W" -H "content-type: application/json" -d "{\"key\":\"$key\",\"value\":\"before\",\"ttl\":300}" "$LOCAL/api/memory"
read -r PID PART < <(curl -s -X POST -H "Authorization: Bearer $W" -H "content-type: application/json" -d "{\"name\":\"Probe cluster $stamp\",\"role\":\"participant\"}" "$LOCAL/api/identity/people" | python3 -c 'import json,sys; d=json.load(sys.stdin); print(d["person"]["id"], d["token"])')
echo "front: $PUB · probe key $key · probe participant $PID"

echo "nobody signed in"
body="$(page /c)";              expect "/c asks to sign in"                          yes "$(has "Sign in first" "$body")"
body="$(page "/c/$term")";      expect "/c/<term> asks to sign in"                   yes "$(has "Sign in first" "$body")"
                                expect "/c/<term> lists no key"                      no  "$(has "$key" "$body")"
body="$(page /c/admin)";        expect "/c/admin asks to sign in"                    yes "$(has "Sign in first" "$body")"
expect "edit action refused, key unchanged"                                          before "$(edit "" hacked >/dev/null; value)"
expect "GET /api/admin/config/personas"                                              401 "$(curl -s -o /dev/null -w '%{http_code}' "${H[@]}" "$PUB/api/admin/config/personas")"
expect "POST /api/admin/config/personas"                                             401 "$(curl -s -o /dev/null -w '%{http_code}' "${H[@]}" -H 'content-type: application/json' -d '{}' "$PUB/api/admin/config/personas")"

echo "a participant signed in"
PJ="$(jar_for "$PART")"
body="$(page "/c/$term" "$PJ")"; expect "/c/<term> lists the key"                    yes "$(has "$key" "$body")"
body="$(page /c/admin "$PJ")";   expect "/c/admin says admins only"                  yes "$(has "for admins" "$body")"
expect "edit action refused, key unchanged"                                          before "$(edit "$PJ" hacked >/dev/null; value)"
expect "POST /api/admin/config/personas"                                             403 "$(curl -s -o /dev/null -w '%{http_code}' "${H[@]}" -b "$PJ" -H 'content-type: application/json' -d '{}' "$PUB/api/admin/config/personas")"

echo "an admin signed in"
AJ="$(jar_for "$ADMIN")"
body="$(page "/c/$term" "$AJ")"; expect "/c/<term> lists the key"                    yes "$(has "$key" "$body")"
body="$(page /c/admin "$AJ")";   expect "/c/admin opens (no prompt)"                 no  "$(has "Sign in first\|for admins" "$body")"
expect "GET /api/admin/config/personas"                                              200 "$(curl -s -o /dev/null -w '%{http_code}' "${H[@]}" -b "$AJ" "$PUB/api/admin/config/personas")"
expect "POST {} passes the gate, refused by validation"                              400 "$(curl -s -o /dev/null -w '%{http_code}' "${H[@]}" -b "$AJ" -H 'content-type: application/json' -d '{}' "$PUB/api/admin/config/personas")"
expect "edit action writes"                                                          edited "$(edit "$AJ" edited >/dev/null; value)"

curl -s -o /dev/null -H "Authorization: Bearer $W" -H "content-type: application/json" -d "{\"key\":\"$key\",\"ttl\":30}" "$LOCAL/api/memory/ttl"
echo "cleanup: probe key TTL 30s; delete $PID → $(curl -s -o /dev/null -w '%{http_code}' -X DELETE -H "Authorization: Bearer $W" "$LOCAL/api/identity/people/$PID")"
rm -f "$PJ" "$AJ"
echo "failures: $fails"
exit "$fails"
