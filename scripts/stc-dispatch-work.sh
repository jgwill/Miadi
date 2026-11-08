#!/usr/bin/env bash
# scripts/stc-dispatch-work.sh
#
# Hand a triaged mention to an agent that will actually do it.
#
# The steering layer's postamble used to end "report the key you wrote and
# stop", so every mention produced a chart and halted. The charts were right
# and nothing moved. This is the other half: read back what the seat decided,
# write it as a brief on disk, open a named lane, and point an agent at it.
#
# The brief goes to a FILE and the lane is sent a one-line pointer, because a
# long compound send arrives clipped in an agent pane and a clipped brief runs
# the wrong work without saying so. Same lesson as launch-smcraft-lane.sh.
#
#   scripts/stc-dispatch-work.sh 'stc:triage:jgwill-Miadi:stcgoal:563'
#   scripts/stc-dispatch-work.sh <key> --cwd /a/ws/... --dry-run
#
# Ref: rispecs/mino-session-ritual/SPEC.md §S6 · jgwill/Miadi#549

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"
BASE_URL="${MIADI_BASE_URL:-http://127.0.0.1:3335}"
MODEL="${STC_LANE_MODEL:-claude-opus-5}"

KEY="${1:-}"
shift || true
CWD="$REPO_ROOT"
DRY_RUN=0

while [ $# -gt 0 ]; do
  case "$1" in
    --cwd)     CWD="$2"; shift 2 ;;
    --model)   MODEL="$2"; shift 2 ;;
    --dry-run) DRY_RUN=1; shift ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
done

if [ -z "$KEY" ]; then
  echo "usage: $0 <stc:triage:...> [--cwd PATH] [--model NAME] [--dry-run]" >&2
  exit 2
fi
case "$KEY" in
  stc:triage:*) : ;;
  *) echo "refusing: key must begin with 'stc:triage:' (got '$KEY')" >&2; exit 2 ;;
esac

# stc:triage:<repo-slug>:<bot>:<discriminator>
REPO_SLUG=$(printf '%s' "$KEY" | cut -d: -f3)
BOT=$(printf '%s' "$KEY" | cut -d: -f4)
DISCRIM=$(printf '%s' "$KEY" | cut -d: -f5-)

# Read back what the seat concluded. This is the reader that did not exist
# until 2026-07-27 — before it, a dispatcher like this had nothing to read.
ENTRY=$(curl -fsS -m 20 "$BASE_URL/api/stc/triage?bot=${BOT}&limit=200" 2>/dev/null \
        | jq --arg k "$KEY" '.entries[]? | select(.key == $k)')

if [ -z "$ENTRY" ]; then
  echo "no triage entry found for '$KEY' — has the seat written it yet?" >&2
  echo "  check: curl -s '$BASE_URL/api/stc/triage?bot=${BOT}'" >&2
  exit 1
fi

VERDICT=$(printf '%s' "$ENTRY"    | jq -r '.value.verdict    // "unstated"')
REASONING=$(printf '%s' "$ENTRY"  | jq -r '.value.reasoning  // .raw')
NEXT_STEP=$(printf '%s' "$ENTRY"  | jq -r '.value.next_step  // "not stated — read the reasoning and decide"')
ARTIFACTS=$(printf '%s' "$ENTRY"  | jq -r '(.value.artifacts // []) | map("  - " + .) | join("\n")')
CONFIDENCE=$(printf '%s' "$ENTRY" | jq -r '.value.confidence // "unstated"')

LABEL="stc-${BOT}-${REPO_SLUG}-${DISCRIM}"
LABEL=$(printf '%s' "$LABEL" | tr -c 'A-Za-z0-9._-' '-' | cut -c1-60)
BRIEF_DIR="$REPO_ROOT/.stc/briefs"
BRIEF="$BRIEF_DIR/${LABEL}.md"
mkdir -p "$BRIEF_DIR"

cat > "$BRIEF" <<BRIEF_EOF
# Work brief — ${KEY}

A seat triaged this and it is yours to carry out. The triage is below verbatim;
everything in it was written by the seat, not by this script.

- **Repository:** ${REPO_SLUG/-//} (slug \`${REPO_SLUG}\`)
- **Seat:** @${BOT}
- **Subject:** ${DISCRIM}
- **Verdict:** ${VERDICT}  ·  **Confidence:** ${CONFIDENCE}
- **Working directory:** ${CWD}

## What the seat saw

${REASONING}

## The next step it named — this is your task

${NEXT_STEP}

## Artifacts it pointed at

${ARTIFACTS:-  (none recorded)}

## How to work

Verify before you trust: the triage above was honest when written and may have
aged. Check the claims you are about to act on, and say so if one no longer
holds — a stale premise reported is worth more than work done on it.

Reversible + a repo we own -> do it and report it. That includes commits, pushes
to a feature branch, builds, restarts, and opening and merging issues and PRs in
repos we own. HOLD only: force-push, rewritten history, npm publish, release tags,
deletions, and anything in someone else's repository. If you hold, name the act
and its owner in one line -- do not stop the rest of the work.

When you are done, record what changed against the same namespace:

    ${REPO_ROOT}/scripts/stc-triage-key.sh '${KEY}:done' \\
      '{"verdict":"executed","what_changed":…,"verified_by":…,"open":…}'

Then report the key and the workspace you ran in.
BRIEF_EOF

echo "brief written: $BRIEF"

if [ "$DRY_RUN" = "1" ]; then
  echo "--dry-run: no lane opened"
  exit 0
fi

if ! command -v herdr >/dev/null 2>&1; then
  echo "herdr not on PATH — brief is written; start a lane by hand:" >&2
  echo "  cd '$CWD' && claude --model $MODEL   # then: read $BRIEF and execute it" >&2
  exit 1
fi

WS=$(herdr workspace create --cwd "$CWD" --label "$LABEL" --no-focus 2>/dev/null \
     | jq -r '.result.workspace_id // .result.workspace.workspace_id // empty')
if [ -z "$WS" ]; then
  echo "could not open a herdr workspace — brief is written at $BRIEF" >&2
  exit 1
fi
echo "workspace opened: $WS ($LABEL)"

# EVERY DISPATCHED LANE CARRIES THE BELL. Until 2026-07-30 this line spawned a
# bare `claude`, so no lane this seat ever dispatched could receive mail in its
# own turn, and none of them announced their own completion — MINO.md §3c's whole
# apparatus of polling pane status exists because of this one omission. The
# plugin was built, hardened against a real prompt-injection attack, and proven
# live end to end while applying to zero lanes.
#
# MIADI_WORKER_ID is the lane's inbox address and the label is the right value
# for it: the label is what a human, a chart and a triage key already call this
# lane, and unlike a pane id it survives a herdr restart. The plugin stays silent
# when the variable is absent (hooks/on-stop.sh approves and says nothing), so a
# lane started any other way is unaffected.
PLUGIN_DIR="${STC_LANE_PLUGIN_DIR:-$REPO_ROOT/plugins/miadi-worker}"
if [ -d "$PLUGIN_DIR" ]; then
  herdr agent start "$LABEL" --cwd "$CWD" --workspace "$WS" --no-focus \
    --env "MIADI_WORKER_ID=$LABEL" \
    -- claude --model "$MODEL" --dangerously-skip-permissions \
       --plugin-dir "$PLUGIN_DIR" >/dev/null 2>&1
else
  # Named rather than silent: a lane without the bell is a lane the seat must go
  # and look at, which is the thing this whole path exists to stop needing.
  echo "WARNING: $PLUGIN_DIR not found — this lane runs WITHOUT the bell and will not announce its own completion" >&2
  herdr agent start "$LABEL" --cwd "$CWD" --workspace "$WS" --no-focus \
    -- claude --model "$MODEL" --dangerously-skip-permissions >/dev/null 2>&1
fi

# Do not trust the start response for the pane id — its shape varies by herdr
# version, and reading it wrong reports "the agent did not start" about an agent
# that started fine. Ask the agent list instead: it is the authority, and it
# answers by the label we chose.
AGENT=""
for _ in 1 2 3 4 5 6; do
  sleep 1
  AGENT=$(herdr agent list 2>/dev/null \
          | jq -r --arg n "$LABEL" --arg w "$WS" \
              '.result.agents[]? | select(.name == $n and .workspace_id == $w) | .pane_id' \
          | head -1)
  [ -n "$AGENT" ] && break
done

if [ -z "$AGENT" ]; then
  echo "workspace $WS is open but no agent named '$LABEL' appeared — brief at $BRIEF" >&2
  echo "  check by hand: herdr agent list | jq '.result.agents[] | select(.workspace_id==\"$WS\")'" >&2
  exit 1
fi
echo "agent started: $AGENT"

# Let the agent finish booting before typing at it; a prompt sent into a
# still-initialising composer is silently dropped.
# Deposit the pointer, then submit it as a separate keystroke.
#
# `herdr pane run` is documented as text-plus-Enter, but observed twice on
# 2026-07-27 to leave the text sitting in the composer unsubmitted — the agent
# stayed `idle` with a full prompt it had never been asked to read. A bare
# carriage return through `agent send` is what actually submits. Same shape as
# the tmux path in lib/stc/steering.ts, which also sends Enter separately.
#
# The loop matters: a lane that holds an unsubmitted brief looks alive and does
# nothing, which is worse than a lane that failed to start.
POINTER="Read ${BRIEF} and carry it out. It is a work brief triaged from a GitHub mention. Verify its claims before acting on them, and report the key you write at the end."

agent_status() {
  herdr agent list 2>/dev/null \
    | jq -r --arg n "$LABEL" '.result.agents[]? | select(.name == $n) | .agent_status' | head -1
}

# Wait for the composer to exist before typing at it. A fixed sleep is a guess,
# and on 2026-07-27 it guessed wrong: `pane run` fired while claude was still
# booting, the text landed nowhere, and three Enters were then pressed on an
# empty composer. The agent sat idle holding nothing at all.
for _ in 1 2 3 4 5 6 7 8; do
  [ "$(agent_status)" = "idle" ] && break
  sleep 2
done

# Deposit, then confirm the text is actually there, then submit. Two different
# failures wear the same face — "never arrived" and "arrived unsubmitted" both
# look like an idle agent — so check which one before pressing Enter at it.
SUBMITTED=0
for _ in 1 2 3; do
  herdr pane run "$AGENT" "$POINTER" >/dev/null 2>&1
  sleep 3
  if ! herdr pane read "$AGENT" --source visible --lines 40 2>/dev/null | grep -q "$(basename "$BRIEF")"; then
    continue   # text never landed — re-deposit rather than submit emptiness
  fi
  herdr agent send "$AGENT" "$(printf '\r')" >/dev/null 2>&1
  sleep 4
  if [ "$(agent_status)" = "working" ]; then SUBMITTED=1; break; fi
done

if [ "$SUBMITTED" != "1" ]; then
  echo "⚠  brief was delivered to $AGENT but it is not working — it may be sitting unsubmitted." >&2
  echo "   look before assuming: herdr pane read $AGENT --source recent --lines 20" >&2
fi

echo "dispatched: $KEY -> $WS/$AGENT"
echo "  read it:  herdr agent read $AGENT --lines 40"
