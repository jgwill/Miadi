#!/usr/bin/env bash
# test_milestone_routing.sh
# Tests for C12 (episodes_about widens the memory scope to the episodes about what a
# milestone names) and C3b (milestone_routing_step asks a decider who settles each
# item and writes memory-routing.json), with a fixture chronicle and a fake decider.
#
# Run: bash .github-hooks/tests/test_milestone_routing.sh
# Exit 0 = all assertions passed. Ref: jgwill/Miadi#770

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOKS_DIR="$(dirname "$SCRIPT_DIR")"
HELPER="$HOOKS_DIR/handlers/milestone_chain_helpers.sh"
MILESTONE_HOOK="$HOOKS_DIR/milestone"

PASS=0
FAIL=0
_ok()   { echo "  ✅ $1"; PASS=$((PASS+1)); }
_fail() { echo "  ❌ $1"; FAIL=$((FAIL+1)); }

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

# shellcheck source=/dev/null
source "$HELPER"

echo "▶ C12 episodes about what a description names"
ROOT="$TMP/chronicle"
ep() { mkdir -p "$ROOT/$1"; printf '%s\n' "$2" > "$ROOT/$1/episode.yaml"; }
ep 2026-01-01-episode-001-tide      $'title: tide\nreferences:\n  - "jgwill/Miadi#770"\ngoal: uses @miadi/tide and ironsilk'
ep 2026-01-02-episode-002-contract  $'title: contract\ngoal: only @miadi/tide-contract here'
ep 2026-01-03-episode-003-kit       $'title: kit\nreferences:\n  - "jgwill/miadi-orchestration-kit#61"'
ep 2026-01-04-episode-004-hooks     $'title: hooks\nreferences:\n  - "jgwill/binscripts#12"\n  - "jgwill/Miadi#77"'
ep 2026-01-05-episode-005-paths     $'title: paths\ngoal: data/terminal_bindings.jsonl and claude/miadi-session-observability'
DESC='Explore @miadi/tide with jgwill/binscripts, see jgwill/Miadi#770 and https://pypi.org/project/ironsilk/ and data/terminal_bindings.jsonl, inside jgwill/miadi-orchestration-kit.'
got=$(MIADI_CHRONICLE_ROOT="$ROOT" episodes_about "$DESC" jgwill/miadi-orchestration-kit)
[ "$(printf '%s\n' "$got" | head -1)" = "2026-01-01-episode-001-tide" ] && _ok "the episode sharing most names ranks first" || _fail "first was: $(printf '%s' "$got" | head -1)"
printf '%s\n' "$got" | grep -qx "2026-01-04-episode-004-hooks" && _ok "a repository the chronicle references (jgwill/binscripts) counts" || _fail "jgwill/binscripts missed: $got"
printf '%s\n' "$got" | grep -qx "2026-01-02-episode-002-contract" && _fail "@miadi/tide matched @miadi/tide-contract" || _ok "@miadi/tide does not match @miadi/tide-contract"
printf '%s\n' "$got" | grep -qx "2026-01-03-episode-003-kit" && _fail "the milestone's own repository widened the scope" || _ok "the milestone's own repository is left out as a bare name"
printf '%s\n' "$got" | grep -qx "2026-01-05-episode-005-paths" && _fail "a file path was read as a repository" || _ok "a path whose first part is no known owner is not a repository"
got=$(MIADI_CHRONICLE_ROOT="$ROOT" episodes_about "only jgwill/Miadi#7 here")
[ -z "$got" ] && _ok "jgwill/Miadi#7 matches neither #770 nor #77" || _fail "#7 gave: $got"
got=$(MIADI_CHRONICLE_ROOT="$ROOT" MILESTONE_SCOPE_MAX=1 episodes_about "$DESC" jgwill/miadi-orchestration-kit)
[ "$(printf '%s\n' "$got" | grep -c .)" -eq 1 ] && _ok "MILESTONE_SCOPE_MAX caps the list" || _fail "cap gave: $got"
got=$(MIADI_CHRONICLE_ROOT="" episodes_about "$DESC")
[ -z "$got" ] && _ok "no MIADI_CHRONICLE_ROOT, no episodes" || _fail "without a root gave: $got"

echo "▶ milestone_memory_step resolves within both lists"
WS="$TMP/ws"
UUID=44444444-4444-4444-8444-444444444444
mkdir -p "$WS/.pde/2610191200--$UUID"
echo '{"result":{"directions":{"east":[{"text":"a"}]},"actionStack":[]}}' > "$WS/.pde/2610191200--$UUID/pde-$UUID.json"
FAKE="$TMP/fake-miaco"
cat > "$FAKE" <<EOF
#!/usr/bin/env bash
printf '%s\n' "\$@" > "$TMP/fake.args"
echo '{"items":[{"status":"open"}]}' > "$WS/.pde/2610191200--$UUID/memory-resolution.json"
EOF
chmod +x "$FAKE"
LOG="$TMP/hook.log"
MIADI_CHRONICLE_ROOT="$ROOT" MIADI_CHRONICLE_MW_URL="http://127.0.0.1:8040" \
  milestone_memory_step "$FAKE" "$WS" "$UUID" "episode 4 and $DESC" "$LOG" jgwill/miadi-orchestration-kit >/dev/null
args=$(tr '\n' ' ' < "$TMP/fake.args")
case "$args" in *"--within 2026-01-04-episode-004-hooks 2026-01-01-episode-001-tide"*) _ok "named episodes first, then C12's, each once" ;; *) _fail "arguments were: $args" ;; esac
grep -q "Scope widened (C12)" "$LOG" && _ok "the widened scope is logged" || _fail "no C12 line in the log"

echo "▶ C3b routing with a fake decider"
LANE="$TMP/lane-check"
mkdir -p "$LANE/lib"
cat > "$LANE/lib/decider.mjs" <<'EOF'
import { readFileSync } from "node:fs";
const table = JSON.parse(readFileSync(process.env.FAKE_ANSWERS, "utf8"));
export const buildRequest = (state, questions, model) => ({ state, questions, model });
export const resolveProvider = () => (process.env.FAKE_KEY ? { name: "fake" } : null);
export async function decideDry(request) { return { answers: {} }; }
export async function decideJev(request) {
  const row = table[request.state.item.ref];
  if (row === "throw") throw new Error("503 from the fake");
  const answers = {};
  for (const k of Object.keys(request.questions)) if (row[k] !== undefined) answers[k] = row[k];
  return { answers };
}
export function readAnswer(a) {
  if (!a) return { value: null, p: null };
  if (a.type === "noul") return { value: a.noul >= 0.5, p: a.noul };
  return { value: a.choice, p: a.confidence };
}
EOF
cat > "$TMP/answers.json" <<'EOF'
{
  "ambiguities[0]": { "who_settles": { "type": "choice", "choice": "author", "confidence": 0.91 }, "needs_owner": { "type": "noul", "noul": 0.2 } },
  "ambiguities[1]": { "who_settles": { "type": "choice", "choice": "circle", "confidence": 0.83 }, "needs_owner": { "type": "noul", "noul": 0.1 } },
  "actionStack[0]": { "who_settles": { "type": "choice", "choice": "agent", "confidence": 0.95 }, "needs_owner": { "type": "noul", "noul": 0.1 }, "on_subject": { "type": "noul", "noul": 0.07 } },
  "actionStack[1]": { "who_settles": { "type": "choice", "choice": "agent", "confidence": 0.64 }, "needs_owner": { "type": "noul", "noul": 0.1 }, "on_subject": { "type": "noul", "noul": 0.92 } },
  "actionStack[2]": { "who_settles": { "type": "choice", "choice": "agent", "confidence": 0.97 }, "needs_owner": { "type": "noul", "noul": 0.81 } },
  "outputs[0]": "throw"
}
EOF
R="$WS/.pde/2610191200--$UUID/memory-resolution.json"
cat > "$R" <<'EOF'
{ "pde": "44444444-4444-4444-8444-444444444444", "items": [
  { "ref": "ambiguities[0]", "status": "open", "text": "goal unstated" },
  { "ref": "ambiguities[1]", "status": "open", "text": "who owns it" },
  { "ref": "actionStack[0]", "status": "inferred", "text": "a", "answer": "x", "sources": [{ "wheel_kind": "beat", "excerpt": "coordination" }] },
  { "ref": "actionStack[1]", "status": "inferred", "text": "b", "answer": "y", "sources": [] },
  { "ref": "actionStack[2]", "status": "open", "text": "create the issues" },
  { "ref": "outputs[0]", "status": "open", "text": "c" },
  { "ref": "outputs[1]", "status": "answered", "text": "d", "answer": "z" }
] }
EOF
OUT="$WS/.pde/2610191200--$UUID/memory-routing.json"
: > "$LOG"
LANE_CHECK_DIR="$LANE" FAKE_ANSWERS="$TMP/answers.json" milestone_routing_step "$WS" "$UUID" "M" "desc" "$LOG" >/dev/null; rc=$?
[ "$rc" -eq 3 ] && [ ! -f "$OUT" ] && grep -q "skipped: no JEV_AI_API_KEY" "$LOG" && _ok "no key: skipped, logged, nothing written" || _fail "no key gave exit $rc"
LANE_CHECK_DIR="$TMP/nowhere" FAKE_KEY=1 milestone_routing_step "$WS" "$UUID" "M" "desc" "$LOG" >/dev/null; rc=$?
[ "$rc" -eq 4 ] && _ok "no decider at LANE_CHECK_DIR: skipped with exit 4" || _fail "missing decider gave exit $rc"
LANE_CHECK_DIR="$LANE" FAKE_KEY=1 FAKE_ANSWERS="$TMP/answers.json" milestone_routing_step "$WS" "55555555-5555-4555-8555-555555555555" "M" "desc" "$LOG" >/dev/null 2>&1; rc=$?
[ "$rc" -eq 5 ] && _ok "no memory resolution: skipped with exit 5" || _fail "missing resolution gave exit $rc"
LANE_CHECK_DIR="$LANE" FAKE_KEY=1 FAKE_ANSWERS="$TMP/answers.json" milestone_routing_step "$WS" "$UUID" "M" "desc" "$LOG" >/dev/null; rc=$?
[ "$rc" -eq 0 ] && [ -f "$OUT" ] && _ok "routed: memory-routing.json written beside the resolution" || _fail "routing gave exit $rc"
band() { jq -r --arg r "$1" '.items[] | select(.ref == $r) | .band' "$OUT"; }
[ "$(band 'ambiguities[0]')" = "author" ] && _ok "author at 0.91 goes to the author" || _fail "ambiguities[0] band: $(band 'ambiguities[0]')"
[ "$(band 'ambiguities[1]')" = "circle" ] && _ok "circle at 0.83 goes to the circle" || _fail "ambiguities[1] band: $(band 'ambiguities[1]')"
[ "$(band 'actionStack[1]')" = "uncertain" ] && _ok "agent at 0.64 stays uncertain" || _fail "actionStack[1] band: $(band 'actionStack[1]')"
[ "$(band 'actionStack[2]')" = "author" ] && jq -e '.items[] | select(.ref == "actionStack[2]") | .rule | startswith("D1")' "$OUT" >/dev/null \
  && _ok "D1 sends agent 0.97 to the author when needs_owner is 0.81" || _fail "actionStack[2] band: $(band 'actionStack[2]')"
[ "$(band 'outputs[0]')" = "unrouted" ] && _ok "a failed call leaves its item unrouted, the rest routed" || _fail "outputs[0] band: $(band 'outputs[0]')"
[ "$(band 'outputs[1]')" = "answered" ] && _ok "an answered item is not sent to the decider" || _fail "outputs[1] band: $(band 'outputs[1]')"
[ "$(jq -r '.items[] | select(.ref == "actionStack[0]") | .inference.kept' "$OUT")" = "false" ] && [ "$(jq -r '.items[] | select(.ref == "actionStack[1]") | .inference.kept' "$OUT")" = "true" ] \
  && _ok "an inference is kept at on_subject 0.92 and dropped at 0.07" || _fail "inference kept flags wrong"
grep -q "🧭 Routing for $UUID: author=2 circle=1 agent=1 uncertain=1 unrouted=1 answered=1 inferences_kept=1 inferences_dropped=1" "$LOG" \
  && _ok "one log line of counts per band" || _fail "log line: $(grep 'Routing for' "$LOG" | tail -1)"
jq -e '.questions_version and .policy.act_at == 0.8 and .policy.owner_at == 0.5' "$OUT" >/dev/null && _ok "the record names its question version and thresholds" || _fail "record lacks version or policy"
jq -n --slurpfile a "$TMP/answers.json" '$a[0] | with_entries(.value = "throw")' > "$TMP/all-throw.json"
LANE_CHECK_DIR="$LANE" FAKE_KEY=1 FAKE_ANSWERS="$TMP/all-throw.json" milestone_routing_step "$WS" "$UUID" "M" "desc" "$LOG" >/dev/null; rc=$?
[ "$rc" -eq 6 ] && _ok "every call failing exits 6" || _fail "all failing gave exit $rc"

echo "▶ milestone hook wiring"
# The hook runs the chain as one call (C3d). Without `memory loop` the chain runs the
# memory step, then routing; with it, the loop runs the router after resolve.
mem_line=$(grep -n 'milestone_memory_chain "\$MIACO_BIN"' "$MILESTONE_HOOK" | head -1 | cut -d: -f1)
HELPERS="$HOOKS_DIR/handlers/milestone_chain_helpers.sh"
chain_body=$(sed -n '/^milestone_memory_chain() {/,/^}/p' "$HELPERS")
chain_mem=$(printf '%s\n' "$chain_body" | grep -n 'milestone_memory_step "\$miaco_bin"' | head -1 | cut -d: -f1)
chain_route=$(printf '%s\n' "$chain_body" | grep -n 'milestone_routing_step "\$workspace_path"' | head -1 | cut -d: -f1)
[ -n "$mem_line" ] && [ -n "$chain_mem" ] && [ -n "$chain_route" ] && [ "$chain_route" -gt "$chain_mem" ] \
  && _ok "routing runs after the memory step" || _fail "hook chain line $mem_line, memory line $chain_mem, routing line $chain_route"
printf '%s\n' "$chain_body" | grep -q -- '--route-cmd "\$MILESTONE_CHAIN_HELPERS_DIR/milestone_route_pde.sh"' \
  && _ok "the loop routes with Jev's router" || _fail "the loop is not given milestone_route_pde.sh"
sed -n "${mem_line},$((mem_line+1))p" "$MILESTONE_HOOK" | grep -q '"\$REPO_FULL_NAME"' \
  && _ok "the hook passes its own repository to the memory step" || _fail "the memory step does not receive REPO_FULL_NAME"

echo ""
echo "Results: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
