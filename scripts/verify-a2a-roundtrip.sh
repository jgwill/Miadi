#!/usr/bin/env bash
# Verify task_request -> ack -> task_result end to end across the A2A surface.
#
# Written 2026-07-30. The A2A surface had never been exercised in anger: three
# generations coexist (ia2a/0.1-alpha in Python, v1 raw Redis, v2 typed
# envelopes), the v2 layer answers `ok:true` on its own health route, and no
# check anywhere asserted that an acknowledged envelope actually leaves an
# inbox. This script is what turns that into a printed PASS or FAIL.
#
# Usage:  scripts/verify-a2a-roundtrip.sh [public-base-url]
#   MIADI_BASE   local Next server        (default http://localhost:3335)
#   IA2A_BASE    Python FastAPI receiver  (default http://localhost:8000)
#
# ─────────────────────────────────────────────────────────────────────────────
# WHAT THIS SCRIPT WRITES — read before running.
#
# Sections 3-5 write to the Upstash Redis at KV_REST_API_URL, which is the
# SHARED persistent store this app uses in production. It is not a local
# throwaway. Specifically it creates, per run:
#
#   agent:message:msg-<uuid>                        x3   (24h TTL, self-expiring)
#   agent:messages:verify.roundtrip.worker:queue    list (NO TTL)
#   agent:messages:verify.roundtrip.dispatcher:queue list (NO TTL)
#
# The two module ids are deliberately OFF the ModuleId enum in
# packages/a2a-contracts/src/envelope.ts, so no real module polls them and no
# seat's inbox is touched. The v1 HTTP routes (and with them DELETE
# /api/a2a/messages, the only cleanup this surface ever offered) were removed
# 2026-08-04 in #587 — section 8 now STATES the leftover queues rather than
# deleting them; a v2 cleanup surface is the successor work.
#
# WHAT CANNOT BE CLEANED: `markMessageAsRead` never removes an id from a queue
# list and `clearMessages` deletes the list but not the message bodies. The
# three bodies above are left to their 24h TTL. Stating it plainly rather than
# pretending the run is stateless.
#
# Section 7 writes only to the Python receiver's in-process dict — it vanishes
# when that process stops, so that leg is genuinely stateless.
# ─────────────────────────────────────────────────────────────────────────────

set -uo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOCAL="${MIADI_BASE:-http://localhost:3335}"
IA2A="${IA2A_BASE:-http://localhost:8000}"
PUBLIC="${1:-https://heartily-optimum-bobcat.ngrok-free.app}"

# Throwaway addresses. Off-enum on purpose — see the header.
DISPATCHER="verify.roundtrip.dispatcher"
WORKER="verify.roundtrip.worker"
IA2A_ARMY="iris-army-alpha"          # validate_envelope refuses any other recipient army
IA2A_SENDER="verify-roundtrip-sender"
IA2A_WORKER="verify-roundtrip-worker"

PASS=0; FAIL=0; SKIP=0
pass() { printf '  \033[32mPASS\033[0m  %s\n' "$1"; PASS=$((PASS+1)); }
bad()  { printf '  \033[31mFAIL\033[0m  %s\n' "$1"; FAIL=$((FAIL+1)); }
skip() { printf '  \033[33mSKIP\033[0m  %s\n' "$1"; SKIP=$((SKIP+1)); }
note() { printf '        %s\n' "$1"; }

# assert <expected> <actual> <what was asserted>
assert() {
  if [ "$2" = "$1" ]; then pass "$3 — got '$2'"; else bad "$3 — got '$2', want '$1'"; fi
}
code() { curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$@"; }

echo "── a2a round-trip verification $(date -u +%Y-%m-%dT%H:%M:%SZ) ─────────────────"
echo "local:  $LOCAL"
echo "ia2a:   $IA2A"
echo "public: $PUBLIC"

# ── 0. Preflight ─────────────────────────────────────────────────────────────
echo
echo "0. PREFLIGHT — the surfaces this script asserts against must be present"

C="$(code "$LOCAL/api/a2a/health")"
assert 200 "$C" "local Next server answers GET /api/a2a/health"
if [ "$C" != "200" ]; then
  echo; echo "Next server unreachable at $LOCAL — sections 2-6 cannot run. Aborting."
  exit 1
fi

if [ -f "$REPO_ROOT/packages/a2a-contracts/dist/index.js" ]; then
  pass "packages/a2a-contracts/dist/index.js is built (the contract is importable)"
else
  bad "packages/a2a-contracts/dist/index.js missing — run 'pnpm -C packages/a2a-contracts build'"
fi

# ── 1. Contracts ─────────────────────────────────────────────────────────────
echo
echo "1. CONTRACTS — the compile-time covenant, exercised without touching Redis"
note "asserting: scripts/verify-a2a-v2.mjs exits 0 with no KV env set"
if [ -f "$REPO_ROOT/scripts/verify-a2a-v2.mjs" ]; then
  if env -u KV_REST_API_URL -u KV_REST_API_TOKEN node "$REPO_ROOT/scripts/verify-a2a-v2.mjs" >/dev/null 2>&1; then
    pass "makeRequest() builds a well-formed I3 envelope (interfaceId, from, payload, messageId)"
  else
    bad "verify-a2a-v2.mjs exited non-zero — the contract half of the surface is broken"
  fi
else
  skip "scripts/verify-a2a-v2.mjs absent"
fi

# ── 2. v1 transport ──────────────────────────────────────────────────────────
echo
echo "2. V1 TRANSPORT — the substrate v2 stands on, whatever William thinks of it"
note "asserting: v2 is not independent of v1 — lib/a2a-v2/coordinator.ts imports the v1 broker"
if grep -q 'from "../a2a-message-broker"' "$REPO_ROOT/lib/a2a-v2/coordinator.ts"; then
  pass "coordinator.ts imports lib/a2a-message-broker — v1 lib is load-bearing for v2"
else
  bad "coordinator.ts no longer imports the v1 broker — this script's model of the stack is stale"
fi
REDIS="$(curl -s --max-time 20 "$LOCAL/api/a2a/health" | jq -r '.redis // "absent"')"
assert connected "$REDIS" "GET /api/a2a/health reports Redis connectivity"

# ── 3. task_request ──────────────────────────────────────────────────────────
echo
echo "3. TASK_REQUEST — dispatch work on I7 to a throwaway worker module"
note "I7_TaskMgmtRequest{op:dispatch} is the contract's name for task_request"
TRACE="verify-roundtrip-$(date +%s)-$$"
SEND="$(curl -s --max-time 25 -X POST "$LOCAL/api/a2a/v2/send" \
  -H 'Content-Type: application/json' \
  -d "$(jq -nc --arg d "$DISPATCHER" --arg w "$WORKER" --arg t "$TRACE" '{
        iface: "I7",
        from: { moduleId: $d, layer: "operator" },
        to:   { moduleId: $w, layer: "agent" },
        payload: { workflowId: $t, stageId: "stage-1", op: "dispatch",
                   assignTo: { id: $w, runtime: "verify" } },
        opts: { traceId: $t, sessionId: $t }
      }')")"
REQ_ID="$(printf '%s' "$SEND" | jq -r '.messageId // empty')"
assert true "$(printf '%s' "$SEND" | jq -r '.ok // false')" "POST /api/a2a/v2/send accepted the I7 dispatch"
if [ -n "$REQ_ID" ]; then pass "send returned an envelope messageId ($REQ_ID)"
else bad "send returned no messageId — nothing downstream can be asserted"; fi

note "asserting: the envelope arrives in the worker's inbox, filtered to I7"
INBOX="$(curl -s --max-time 25 "$LOCAL/api/a2a/v2/inbox?moduleId=$WORKER&layer=agent&iface=I7")"
FOUND="$(printf '%s' "$INBOX" | jq -r --arg id "$REQ_ID" '[.envelopes[]? | select(.messageId==$id)] | length')"
assert 1 "$FOUND" "worker inbox contains exactly our I7 envelope"
assert dispatch "$(printf '%s' "$INBOX" | jq -r --arg id "$REQ_ID" '.envelopes[]? | select(.messageId==$id) | .payload.op // "absent"')" \
  "the payload survived transport with op intact"
assert "$TRACE" "$(printf '%s' "$INBOX" | jq -r --arg id "$REQ_ID" '.envelopes[]? | select(.messageId==$id) | .traceId // "absent"')" \
  "traceId propagated (envelope concern, not payload concern)"

# ── 4. ack ───────────────────────────────────────────────────────────────────
echo
echo "4. ACK — the half nothing has ever asserted"
note "An acknowledged envelope must LEAVE the inbox. GET /api/a2a/v2/health calls"
note "ack() and its own comment says 'to keep the queue clean' — but no check has"
note "ever verified it. This section is expected to FAIL until the id mismatch in"
note "lib/a2a-v2/coordinator.ts is repaired: send() invents envelope.messageId,"
note "then lib/a2a-message-broker.ts sendMessage() invents a SECOND id and keys"
note "Redis by that one. ack() looks up agent:message:<envelope.messageId>, which"
note "never exists, and markMessageAsRead() returns silently on its null guard."
BEFORE="$(curl -s --max-time 25 "$LOCAL/api/a2a/v2/inbox?moduleId=$WORKER&layer=agent" | jq -r '.count // -1')"
ACK="$(curl -s --max-time 25 -X POST "$LOCAL/api/a2a/v2/inbox" -H 'Content-Type: application/json' \
  -d "$(jq -nc --arg w "$WORKER" --arg id "$REQ_ID" '{moduleId:$w, layer:"agent", messageId:$id}')")"
assert true "$(printf '%s' "$ACK" | jq -r '.ok // false')" "POST /api/a2a/v2/inbox reports the ack succeeded"
AFTER="$(curl -s --max-time 25 "$LOCAL/api/a2a/v2/inbox?moduleId=$WORKER&layer=agent" | jq -r '.count // -1')"
note "inbox count before ack: $BEFORE   after ack: $AFTER"
STILL="$(curl -s --max-time 25 "$LOCAL/api/a2a/v2/inbox?moduleId=$WORKER&layer=agent" \
  | jq -r --arg id "$REQ_ID" '[.envelopes[]? | select(.messageId==$id)] | length')"
if [ "$STILL" = "0" ]; then
  pass "the acked envelope is gone from the inbox"
else
  bad "the acked envelope is STILL in the inbox — ack is a no-op that reports ok:true"
  note "consequence: A2AModule.tick() in lib/a2a-v2/module.ts re-handles every"
  note "envelope on every 250ms poll, forever. The runtime loop cannot terminate."
fi
if [ "$AFTER" -gt "$BEFORE" ] 2>/dev/null; then
  bad "the inbox GREW across an ack — every v2 message accumulates permanently"
  note "agent:messages:<module>:queue is an lpush list with no TTL and no lrem path"
elif [ "$AFTER" = "$BEFORE" ] && [ "$STILL" != "0" ]; then
  bad "the inbox did not shrink across an ack"
else
  pass "the inbox shrank or held across the ack as an ack should"
fi

# ── 5. task_result ───────────────────────────────────────────────────────────
echo
echo "5. TASK_RESULT — the worker reports completion back to the dispatcher"
note "I7_TaskMgmtResponse{status:completed} is the contract's name for task_result"
RES="$(curl -s --max-time 25 -X POST "$LOCAL/api/a2a/v2/send" \
  -H 'Content-Type: application/json' \
  -d "$(jq -nc --arg d "$DISPATCHER" --arg w "$WORKER" --arg t "$TRACE" --arg r "$REQ_ID" '{
        iface: "I7",
        from: { moduleId: $w, layer: "agent" },
        to:   { moduleId: $d, layer: "operator" },
        payload: { workflowId: $t, stageId: "stage-1", status: "completed" },
        opts: { traceId: $t, sessionId: $t, inReplyTo: $r }
      }')")"
RES_ID="$(printf '%s' "$RES" | jq -r '.messageId // empty')"
assert true "$(printf '%s' "$RES" | jq -r '.ok // false')" "the worker's I7 result was accepted"
DINBOX="$(curl -s --max-time 25 "$LOCAL/api/a2a/v2/inbox?moduleId=$DISPATCHER&layer=operator&iface=I7")"
assert completed "$(printf '%s' "$DINBOX" | jq -r --arg id "$RES_ID" '.envelopes[]? | select(.messageId==$id) | .payload.status // "absent"')" \
  "dispatcher received status:completed"
assert "$REQ_ID" "$(printf '%s' "$DINBOX" | jq -r --arg id "$RES_ID" '.envelopes[]? | select(.messageId==$id) | .inReplyTo // "absent"')" \
  "inReplyTo correlates the result to the original request"
note "with sections 3 and 5 green, task_request -> task_result is proven on v2."
note "The ceremony is only broken at the ack, which section 4 measures."

# ── 6. The gate ──────────────────────────────────────────────────────────────
echo
echo "6. THE GATE — every /api/a2a/* route was missed when the app was gated"
note "asserting statically: each route file imports lib/api-gate. This check is"
note "designed to FAIL until the gate is added, so the exposure is visible in a"
note "test run rather than remembered by whoever read the audit."
# message + messages left this list 2026-08-04: the v1 routes were removed in
# #587, so their absence is the expected state rather than a skip-worthy gap.
for r in health v2/health v2/inbox v2/send; do
  f="$REPO_ROOT/app/api/a2a/$r/route.ts"
  if [ ! -f "$f" ]; then skip "app/api/a2a/$r/route.ts absent"; continue; fi
  if grep -qE 'api-gate|requireMiadiAuth' "$f"; then
    pass "app/api/a2a/$r/route.ts is gated"
  else
    bad "app/api/a2a/$r/route.ts is UNGATED — no requireMiadiAuth"
  fi
done
note "asserting dynamically: the same routes refuse an unauthenticated public caller"
if [ "$(code --max-time 12 "$PUBLIC/api/a2a/health")" = "000" ]; then
  skip "public base $PUBLIC unreachable — dynamic gate checks not run"
else
  for r in /api/a2a/health /api/a2a/v2/health; do
    assert 401 "$(code "$PUBLIC$r")" "public GET $r refused without a token"
  done
  assert 401 "$(code -X POST -H 'Content-Type: application/json' -d '{}' "$PUBLIC/api/a2a/v2/send")" \
    "public POST /api/a2a/v2/send refused without a token"
  assert 401 "$(code -X POST -H 'Content-Type: application/json' -d '{}' "$PUBLIC/api/a2a/v2/inbox")" \
    "public POST /api/a2a/v2/inbox refused without a token"
  assert 404 "$(code -X DELETE "$PUBLIC/api/a2a/messages?agentId=x")" \
    "public DELETE /api/a2a/messages is GONE (v1 removed in #587) — 404, not a live wipe surface"
fi

# ── 7. The ia2a Python leg — REMOVED ─────────────────────────────────────────
echo
echo "7. IA2A/0.1-ALPHA — removed 2026-07-30, kept here as the reason"
note "scripts/ia2a_local_runtime_worker.py was deleted at William's word. It was a"
note "THIRD generation, not a stale copy of v2: snake_case fields, army_id/agent_id"
note "addressing, an explicit type enum, and a queued->claimed->handled state"
note "machine. It shared exactly ONE field name with the v2 envelope: 'payload'."
note "Its server was miadi_py (FastAPI on :8000), not Next, and nothing on this"
note "host ever started either one — no systemd unit, no cron, no script."
note "It read as a working receiver while pointing at /api/ia2a, which this repo"
note "does not serve. That is worse than no receiver, which is why it is gone."
note "Recoverable: git log --diff-filter=D -- scripts/ia2a_local_runtime_worker.py"
note "The generation that is actually deployed is exercised by sections 1-6."

# ── 8. Cleanup ───────────────────────────────────────────────────────────────
echo
echo "8. CLEANUP — the v1 DELETE surface is gone; state the leftover, do not fake the clean"
note "DELETE /api/a2a/messages was removed with the v1 routes (#587, 2026-08-04)."
note "clearMessages() still exists in lib/a2a-message-broker but no HTTP surface"
note "calls it, so the two off-enum queues (verify.roundtrip.*) persist between"
note "runs with no TTL; their message bodies still expire at 24h. A v2 cleanup"
note "route is the successor work — until it exists, this section reports rather"
note "than pretends."
for m in "$WORKER" "$DISPATCHER"; do
  note "$m inbox count after run: $(curl -s --max-time 20 "$LOCAL/api/a2a/v2/inbox?moduleId=$m&layer=agent" | jq -r '.count // "unreachable"') (acked envelopes may remain listed until a v2 cleanup exists)"
done
note "No real seat's inbox was read or written: both module ids are off-enum."

echo
echo "──────────────────────────────────────────────────────────────────────────"
printf 'PASS %d   FAIL %d   SKIP %d\n' "$PASS" "$FAIL" "$SKIP"
echo "Sections 4 and 6 are expected to fail today. That is the point of them:"
echo "the broken ack and the missing gate become a printed FAIL instead of a memory."
[ "$FAIL" -eq 0 ]
