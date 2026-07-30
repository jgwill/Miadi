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
# seat's inbox is touched. Section 8 deletes both queues via
# DELETE /api/a2a/messages, which is the only cleanup the surface offers.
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
for r in health message messages v2/health v2/inbox v2/send; do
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
  for r in /api/a2a/health /api/a2a/messages /api/a2a/v2/health; do
    assert 401 "$(code "$PUBLIC$r")" "public GET $r refused without a token"
  done
  assert 401 "$(code -X POST -H 'Content-Type: application/json' -d '{}' "$PUBLIC/api/a2a/v2/send")" \
    "public POST /api/a2a/v2/send refused without a token"
  assert 401 "$(code -X POST -H 'Content-Type: application/json' -d '{}' "$PUBLIC/api/a2a/v2/inbox")" \
    "public POST /api/a2a/v2/inbox refused without a token"
  assert 401 "$(code -X DELETE "$PUBLIC/api/a2a/messages?agentId=x")" \
    "public DELETE /api/a2a/messages refused — this one wipes another agent's queue"
fi

# ── 7. The ia2a Python leg ───────────────────────────────────────────────────
echo
echo "7. IA2A/0.1-ALPHA — the older protocol scripts/ia2a_local_runtime_worker.py speaks"
note "This is a THIRD generation, not a stale copy of v2: snake_case fields,"
note "army_id/agent_id addressing, an explicit type enum, and a queued->claimed->"
note "handled state machine. It shares exactly one field name with the v2"
note "envelope: 'payload'. Its server is miadi_py (FastAPI), not Next."
IA2A_UP="$(code --max-time 8 "$IA2A/api/ia2a")"
if [ "$IA2A_UP" != "200" ]; then
  skip "no ia2a receiver at $IA2A (got '$IA2A_UP') — the worker has nothing to poll"
  note "Nothing on this host starts it: no systemd unit, no cron, no script"
  note "references scripts/ia2a_local_runtime_worker.py. To run this leg:"
  note "    (cd $REPO_ROOT && PYTHONPATH=. python3 -m uvicorn miadi_py.main:app --port 8000)"
  note "then re-run this script. The store is an in-process dict, so a fresh"
  note "server starts empty and the whole leg is stateless."
else
  MSG_ID="verify-roundtrip-$(date +%s)-$$"
  POSTED="$(curl -s --max-time 20 -X POST "$IA2A/api/ia2a/message" -H 'Content-Type: application/json' \
    -d "$(jq -nc --arg m "$MSG_ID" --arg a "$IA2A_ARMY" --arg s "$IA2A_SENDER" --arg w "$IA2A_WORKER" '{
          protocol: "ia2a/0.1-alpha", message_id: $m, trace_id: $m,
          from: { army_id: $a, agent_id: $s },
          to:   { army_id: $a, agent_id: $w, inbox: "default" },
          type: "task_request", expects_ack: true,
          payload: { brief: "verify-a2a-roundtrip probe" }
        }')")"
  assert queued "$(printf '%s' "$POSTED" | jq -r '.status // "absent"')" "POST /api/ia2a/message queued the task_request"

  note "asserting: the worker's --once mode drives the flow with nothing scheduling it"
  WOUT="$(cd "$REPO_ROOT" && PYTHONPATH=. python3 scripts/ia2a_local_runtime_worker.py --once \
          --base-url "$IA2A" --army-id "$IA2A_ARMY" --agent-id "$IA2A_WORKER" 2>&1)"
  if printf '%s' "$WOUT" | jq -e '.queued >= 1' >/dev/null 2>&1; then
    pass "worker --once polled the inbox and processed $(printf '%s' "$WOUT" | jq -r '.queued') message(s)"
  else
    bad "worker --once did not process the queued message"; note "$WOUT"
  fi

  note "asserting: processing emitted BOTH an ack and a task_result correlated by reply_to"
  REPLIES="$(curl -s --max-time 20 "$IA2A/api/ia2a/messages?armyId=$IA2A_ARMY&agentId=$IA2A_SENDER&inbox=default")"
  for want in ack task_result; do
    N="$(printf '%s' "$REPLIES" | jq -r --arg t "$want" --arg r "$MSG_ID" \
         '[.messages[]? | select(.type==$t and .reply_to==$r)] | length')"
    assert 1 "$N" "sender inbox holds exactly one '$want' replying to our task_request"
  done
  assert claimed "$(printf '%s' "$REPLIES" | jq -r --arg r "$MSG_ID" \
    '.messages[]? | select(.type=="ack" and .reply_to==$r) | .payload.status // "absent"')" \
    "the ack carries status:claimed"
  note "asserting: the state machine advanced — the original is no longer queued"
  ORIG="$(curl -s --max-time 20 "$IA2A/api/ia2a/messages?armyId=$IA2A_ARMY&agentId=$IA2A_WORKER&inbox=default" \
    | jq -r --arg m "$MSG_ID" '[.messages[]? | select(.message_id==$m)] | length')"
  assert 0 "$ORIG" "the task_request left the queued state after processing"
  note "unlike v2, this protocol's ack actually moves state. That is the finding."
fi

# ── 8. Cleanup ───────────────────────────────────────────────────────────────
echo
echo "8. CLEANUP — and an honest account of what cannot be cleaned"
for m in "$WORKER" "$DISPATCHER"; do
  assert 200 "$(code -X DELETE "$LOCAL/api/a2a/messages?agentId=$m")" "DELETE cleared the $m queue"
done
for m in "$WORKER" "$DISPATCHER"; do
  assert 0 "$(curl -s --max-time 20 "$LOCAL/api/a2a/v2/inbox?moduleId=$m&layer=agent" | jq -r '.count // -1')" \
    "$m inbox is empty after cleanup"
done
note "NOT cleaned: agent:message:<id> bodies for the envelopes above. clearMessages()"
note "deletes the queue list only; the bodies expire on their own 24h TTL. rispecs/"
note "a2a/STATUS.md already lists this under 'Not Yet Implemented' as 'queue cleanup"
note "semantics that also manage orphaned message bodies after queue deletion'."
note "No real seat's inbox was read or written: both module ids are off-enum."

echo
echo "──────────────────────────────────────────────────────────────────────────"
printf 'PASS %d   FAIL %d   SKIP %d\n' "$PASS" "$FAIL" "$SKIP"
echo "Sections 4 and 6 are expected to fail today. That is the point of them:"
echo "the broken ack and the missing gate become a printed FAIL instead of a memory."
[ "$FAIL" -eq 0 ]
