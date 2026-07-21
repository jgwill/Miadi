#!/usr/bin/env bash
# test_pr_claude_dispatch.sh
# Verifies the constant-named tmux dispatch loop for pull_request webhooks:
#   1. missing session  → CREATE (tmux new-session) + Claude launch
#   2. existing session → REUSE  (tmux send-keys) — same constant name
#   3. a valid, self-contained JSON brief is spooled
#   4. drafts + non-actionable actions are skipped
#   5. duplicate deliveries are deduped
#   6. (if real tmux is present) create → reuse → kill against a live server
#
# Uses fake `tmux`/`claude` on PATH that record their argv, so the logic is
# exercised without a real multiplexer or agent for assertions 1-5.
#
# Run: bash .github-hooks/tests/test_pr_claude_dispatch.sh
# Exit 0 = all assertions passed.

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HANDLER="$(dirname "$SCRIPT_DIR")/handlers/pr_claude_dispatch.sh"
PASS=0
FAIL=0
_ok()   { echo "  ✅ $1"; PASS=$((PASS+1)); }
_fail() { echo "  ❌ $1"; FAIL=$((FAIL+1)); }

echo "══════════════════════════════════════════════════"
echo "  PR Claude Dispatch Tests"
echo "══════════════════════════════════════════════════"

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

# ─── Fake tmux / claude that record their invocations ──────────────────────
FAKEBIN="$WORK/bin"
mkdir -p "$FAKEBIN"
TMUX_LOG="$WORK/tmux.log"

# has-session exit code is driven by the presence of $WORK/session_exists.
cat > "$FAKEBIN/tmux" <<EOF
#!/usr/bin/env bash
echo "\$@" >> "$TMUX_LOG"
if [ "\$1" = "has-session" ]; then
  [ -f "$WORK/session_exists" ] && exit 0 || exit 1
fi
exit 0
EOF
cat > "$FAKEBIN/claude" <<'EOF'
#!/usr/bin/env bash
echo "claude $*" >> "$TMUX_LOG_CLAUDE"
exit 0
EOF
chmod +x "$FAKEBIN/tmux" "$FAKEBIN/claude"

BRIEF_DIR="$WORK/briefs"
DEDUP_DIR="$WORK/dedup"

# Common env for the handler under test.
run_handler() {
  local payload="$1"; shift
  echo "$payload" | env \
    PATH="$FAKEBIN:$PATH" \
    MIADI_PR_BRIEF_DIR="$BRIEF_DIR" \
    MIADI_WEBHOOK_DEDUP_DIR="$DEDUP_DIR" \
    MIADI_PR_WORKDIR="$WORK" \
    WEBHOOK_OUTPUT_FILE="$WORK/out.log" \
    MIADI_WEBHOOK_LOG_FILE="$WORK/miadi.log" \
    TMUX_LOG_CLAUDE="$WORK/claude.log" \
    "$@" \
    bash "$HANDLER" >/dev/null 2>&1
}

pr_payload() {
  # $1 number  $2 action  $3 isDraft  $4 eventId
  jq -cn --arg n "$1" --arg a "$2" --arg d "$3" \
    '{
      action: $a,
      repository: { fullName: "jgwill/Miadi", owner: "jgwill", name: "Miadi" },
      sender: { login: "octocat" },
      timestamp: "2026-07-21T00:00:00Z",
      pullRequest: {
        number: ($n|tonumber), title: "Test PR", body: "Body text",
        state: "open", author: "octocat", baseBranch: "main",
        headBranch: "feature/x", url: "https://github.com/jgwill/Miadi/pull/\($n)",
        isDraft: ($d=="true"), labels: ["enhancement"],
        changedFiles: 3, additions: 10, deletions: 2, mergeable: true
      }
    }'
}

# ─── T1: no session → CREATE + claude launch ───────────────────────────────
echo ""
echo "▶ T1: missing session creates the constant-named session"
rm -f "$WORK/session_exists" "$TMUX_LOG"
run_handler "$(pr_payload 101 opened false ev-101)" WEBHOOK_ACTION=opened WEBHOOK_EVENT_ID=ev-101
if grep -q "new-session -d -s miadi-pr-reviewer" "$TMUX_LOG" 2>/dev/null; then
  _ok "tmux new-session -d -s miadi-pr-reviewer was issued"
else
  _fail "expected new-session for miadi-pr-reviewer; got: $(cat "$TMUX_LOG" 2>/dev/null)"
fi
if grep -q -- "--dangerously-skip-permissions" "$TMUX_LOG" 2>/dev/null; then
  _ok "claude launched with autonomous flags in the new session"
else
  _fail "claude launch flags not found in new-session command"
fi

# ─── T2: existing session → REUSE via send-keys ────────────────────────────
echo ""
echo "▶ T2: existing session is reused (send-keys), not recreated"
touch "$WORK/session_exists"; : > "$TMUX_LOG"
run_handler "$(pr_payload 102 synchronize false ev-102)" WEBHOOK_ACTION=synchronize WEBHOOK_EVENT_ID=ev-102
if grep -q "send-keys -t miadi-pr-reviewer" "$TMUX_LOG" 2>/dev/null; then
  _ok "tmux send-keys targeted the same constant session name"
else
  _fail "expected send-keys into miadi-pr-reviewer; got: $(cat "$TMUX_LOG" 2>/dev/null)"
fi
if grep -q "new-session" "$TMUX_LOG" 2>/dev/null; then
  _fail "session was recreated instead of reused"
else
  _ok "no new-session issued — existing session reused"
fi

# ─── T3: a valid self-contained JSON brief is spooled ──────────────────────
echo ""
echo "▶ T3: a valid JSON brief is written and references the PR + contract"
BRIEF=$(ls "$BRIEF_DIR"/pr-jgwill-Miadi-101-*.json 2>/dev/null | head -1)
if [ -n "$BRIEF" ] && jq -e . "$BRIEF" >/dev/null 2>&1; then
  _ok "brief is valid JSON: $(basename "$BRIEF")"
  KIND=$(jq -r '.kind' "$BRIEF")
  NUM=$(jq -r '.pullRequest.number' "$BRIEF")
  STEPS=$(jq -r '.decisionContract.steps | length' "$BRIEF")
  [ "$KIND" = "miadi.pr-review-dispatch" ] && _ok "kind is miadi.pr-review-dispatch" || _fail "unexpected kind: $KIND"
  [ "$NUM" = "101" ] && _ok "pullRequest.number == 101" || _fail "pr number mismatch: $NUM"
  [ "$STEPS" -ge 5 ] 2>/dev/null && _ok "decisionContract has $STEPS steps" || _fail "decisionContract steps missing"
else
  _fail "no valid brief JSON found in $BRIEF_DIR"
fi

# ─── T4: drafts + non-actionable actions are skipped ───────────────────────
echo ""
echo "▶ T4: draft PRs and non-actionable actions do not dispatch"
touch "$WORK/session_exists"; : > "$TMUX_LOG"
run_handler "$(pr_payload 103 opened true ev-103)" WEBHOOK_ACTION=opened WEBHOOK_EVENT_ID=ev-103
if [ -s "$TMUX_LOG" ]; then _fail "draft PR triggered tmux activity"; else _ok "draft PR produced no tmux activity"; fi
: > "$TMUX_LOG"
run_handler "$(pr_payload 104 closed false ev-104)" WEBHOOK_ACTION=closed WEBHOOK_EVENT_ID=ev-104
if [ -s "$TMUX_LOG" ]; then _fail "closed action triggered tmux activity"; else _ok "closed action produced no tmux activity"; fi

# ─── T5: duplicate deliveries are deduped ──────────────────────────────────
echo ""
echo "▶ T5: a redelivered event is deduped within the window"
touch "$WORK/session_exists"; : > "$TMUX_LOG"
run_handler "$(pr_payload 105 opened false ev-105)" WEBHOOK_ACTION=opened WEBHOOK_EVENT_ID=ev-105
FIRST=$(wc -l < "$TMUX_LOG")
: > "$TMUX_LOG"
run_handler "$(pr_payload 105 opened false ev-105)" WEBHOOK_ACTION=opened WEBHOOK_EVENT_ID=ev-105
SECOND=$(wc -l < "$TMUX_LOG")
if [ "$FIRST" -gt 0 ] && [ "$SECOND" -eq 0 ]; then
  _ok "first delivery dispatched, redelivery deduped"
else
  _fail "dedup failed (first=$FIRST lines, second=$SECOND lines)"
fi

# ─── T6: real tmux create → reuse → kill (if tmux is installed) ────────────
echo ""
echo "▶ T6: live tmux create→reuse→kill against a real server"
REAL_TMUX="$(PATH="/usr/bin:/bin:/usr/local/bin" command -v tmux 2>/dev/null || true)"
if [ -z "$REAL_TMUX" ]; then
  echo "  ⚠️  real tmux not available — skipping live check"
else
  LIVE="miadi-pr-reviewer-test-$$"
  "$REAL_TMUX" kill-session -t "$LIVE" 2>/dev/null || true
  # Fake claude that just idles so the session stays alive for the reuse check.
  cat > "$FAKEBIN/idle" <<'EOF'
#!/usr/bin/env bash
sleep 30
EOF
  chmod +x "$FAKEBIN/idle"
  live_run() {
    echo "$1" | env \
      PATH="/usr/bin:/bin:/usr/local/bin:$PATH" \
      MIADI_PR_TMUX_SESSION="$LIVE" \
      MIADI_PR_CLAUDE_FLAGS="" \
      MIA_CODE_CLAUDE_BIN="$FAKEBIN/idle" \
      MIADI_PR_BRIEF_DIR="$WORK/live-briefs" \
      MIADI_WEBHOOK_DEDUP_DIR="$WORK/live-dedup" \
      MIADI_PR_WORKDIR="$WORK" \
      WEBHOOK_OUTPUT_FILE="$WORK/out.log" \
      MIADI_WEBHOOK_LOG_FILE="$WORK/miadi.log" \
      WEBHOOK_ACTION="$2" WEBHOOK_EVENT_ID="$3" \
      bash "$HANDLER" >/dev/null 2>&1
  }
  live_run "$(pr_payload 201 opened false live-201)" opened live-201
  if "$REAL_TMUX" has-session -t "$LIVE" 2>/dev/null; then
    _ok "live session '$LIVE' created and running"
    live_run "$(pr_payload 202 synchronize false live-202)" synchronize live-202
    if "$REAL_TMUX" has-session -t "$LIVE" 2>/dev/null; then
      _ok "live session survived a reuse dispatch (still one constant session)"
    else
      _fail "live session vanished after reuse"
    fi
  else
    _fail "live session was not created"
  fi
  "$REAL_TMUX" kill-session -t "$LIVE" 2>/dev/null || true
fi

# ─── Summary ───────────────────────────────────────────────────────────────
echo ""
echo "══════════════════════════════════════════════════"
echo "  Results: $PASS passed, $FAIL failed"
echo "══════════════════════════════════════════════════"
[ "$FAIL" -gt 0 ] && exit 1
exit 0
