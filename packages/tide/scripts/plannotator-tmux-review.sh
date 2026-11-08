#!/usr/bin/env bash
# plannotator-tmux-review.sh — maintained in @miadi/tide (jgwill/Miadi#851)
#
# Close the plannotator review loop for a coding agent running in a PLAIN TMUX PANE.
#
# Inside herdr, `prefix+shift+o` opens the agent's last reply and `E` delivers the
# review straight back into its pane. Outside herdr there is no delivery: plain
# `plannotator-tui last` has no --deliver-to (that flag exists only under the `herdr`
# subcommands), so the review stops at the clipboard. This script supplies the missing
# leg for tmux.
#
# The TUI footer reads ` E send ` in both contexts, which is a trap here: outside herdr
# `E` copies to the clipboard and records target:"clipboard" in the annotation store.
# It never reaches the pane. Close the TUI with `q` — this script delivers after it exits.
#
#   resolve the agent in a pane  ->  open its last reply  ->  annotate  ->  paste the
#   review back into that pane
#
# Usage:
#   plannotator-tmux-review <tmux-target> [options]
#
#     <tmux-target>       %64, session:win.pane, anything tmux accepts
#     --agent-pid N       skip auto-resolution, use this PID
#     --session FILE      skip PID resolution, read this transcript
#     --pick N            which recent reply (default 1, the latest)
#     --host NAME         claude|codex|pi|omp|copilot|droid|hermes|opencode
#     --from-file FILE    annotate this Markdown instead of an agent reply
#     --no-tui            do not open the TUI (annotations already made headlessly)
#     --print             print what would be delivered; deliver nothing
#     --submit            press Enter after pasting (default: paste only, you press it)
#
# Two things this refuses to do:
#   - deliver into a pane whose human is mid-sentence (pane-write-guard.sh)
#   - deliver a reply it cannot prove belongs to the target pane (see RESOLUTION below)
#
# NO ANNOTATION IS EVER LOST. Each run keeps its document in a durable vessel under
# $XDG_STATE_HOME/plannotator-tmux-review (override: $PLANNOTATOR_TMUX_REVIEW_DIR).
# If the run dies, or the pane was busy, re-deliver with:
#   plannotator-tmux-review <target> --from-file <vessel>/reply.md --no-tui
#
# A vessel fetched from a pane also keeps source.json, the pane identity in the schema
# jgwill/Miadi tide writes for its web runs (packages/tide/src/annotate.ts SourceIdentity),
# so a reply reviewed with `tan` is a vessel tide can recognise and deliver. Plan:
# jgwill/gaia#87.
#
# WHO THE MARKS ARE BY. plannotator-tui asks nobody who is at the keyboard, so this script
# does, before it opens the TUI: the token is MIADI_PERSON_TOKEN (who this shell acts for),
# else MIADI_ACCOUNT_TOKEN (who this Unix account acts for), else the one in
# ~/.miadi/person.env. The Miadi app says whose token it is, and the TUI writes that id and
# name on each mark as it saves it, with author_basis "signed". With no token, a refused one,
# or no app answering, the review still opens, its marks are unsigned, and this script says
# why before the TUI opens and again after it closes. Ref: jgwill/Miadi#937.
#
# A RUN SURVIVES EDITS TO THIS FILE: it re-execs a snapshot of itself, because bash reads
# a script by byte offset and an edit under a live run makes it resume mid-statement.
# Earned 2026-09-08, twice: `syntax error near unexpected token`, then `line 239: e:
# command not found` — both landing on a review that was already open in the TUI.
#
# RESOLUTION, and the trap it exists to catch. `plannotator-tui last --pid N` does NOT
# error when N is not an agent: it silently falls back to the transcript of whatever
# session invoked it. Measured 2026-09-05 — `--pid 1` and `--pid 999999` both returned
# the calling session's own last reply, and a tmux pane_pid is normally the SHELL, not
# the agent, so the obvious implementation delivers the wrong session's words. This
# script walks the pane's descendants for the agent process itself, carries the
# detected host and process cwd into plannotator-tui, then — when --pid turns out to
# have changed nothing — proves the folder it resolved from holds only that one live
# agent before it writes anything. Codex uses the TUI's native thread ID and Pi
# its capture binding. Claude uses ~/.claude/sessions/<pid>.json (see below).
#
# Install: apt install miadi-tide. Native annotator: runtime/plannotator-tui.
# Tracked: jgwill/Miadi#851. Original review loop: jgwill/gaia#80.

set -euo pipefail

# Run from a snapshot, so saving this file cannot land inside a review already in
# progress. bash reads a script by byte offset as it executes: an edit that changes the
# line count makes the live run resume in the middle of a statement, and the annotations
# sitting in its vessel never get delivered.
if [ -z "${PLANNOTATOR_TMUX_REVIEW_SNAPSHOT:-}" ]; then
  _snap="$(mktemp -t plannotator-tmux-review.XXXXXX.sh)"
  cat "$0" > "$_snap"
  export PLANNOTATOR_TMUX_REVIEW_SNAPSHOT="$_snap"
  export PLANNOTATOR_TMUX_REVIEW_SRC="$0"
  set +e; bash "$_snap" "$@"; _rc=$?; set -e
  rm -f "$_snap"
  exit "$_rc"
fi
SELF="${PLANNOTATOR_TMUX_REVIEW_SRC:-$0}"

TARGET=""
AGENT_PID=""
SESSION=""
PICK="1"
HOST=""
FROM_FILE=""
OPEN_TUI=1
PRINT_ONLY=0
SUBMIT=0
# The guard: $PANE_WRITE_GUARD, else the copy beside this script (the miadi-tide
# package ships one, jgwill/miadi-orchestration-kit#55), else the skill's own.
# "This script" is $SELF: $0 is the /tmp snapshot the run executes from.
GUARD="${PANE_WRITE_GUARD:-}"
if [ -z "$GUARD" ]; then
  GUARD="$(dirname "$(readlink -f "$SELF")")/pane-write-guard.sh"

fi
AGENT_NAMES='claude|codex|copilot|droid|hermes|opencode|omp|^pi$'

RED=$'\033[0;31m'; GREEN=$'\033[0;32m'; YELLOW=$'\033[1;33m'; BLUE=$'\033[0;34m'; NC=$'\033[0m'
info() { echo "${BLUE}==>${NC} $*" >&2; }
ok()   { echo "${GREEN} ok${NC} $*" >&2; }
warn() { echo "${YELLOW}  !${NC} $*" >&2; }
fail() { echo "${RED} xx${NC} $*" >&2; exit 1; }

while [ $# -gt 0 ]; do
  case "$1" in
    --agent-pid) AGENT_PID="${2:?--agent-pid needs a PID}"; shift ;;
    --session)   SESSION="${2:?--session needs a transcript path}"; shift ;;
    --pick)      PICK="${2:?--pick needs a number}"; shift ;;
    --host)      HOST="${2:?--host needs a name}"; shift ;;
    --from-file) FROM_FILE="${2:?--from-file needs a path}"; shift ;;
    --no-tui)    OPEN_TUI=0 ;;
    --print)     PRINT_ONLY=1 ;;
    --submit)    SUBMIT=1 ;;
    -h|--help)   sed -n '2,52p' "$SELF"; exit 0 ;;
    -*)          fail "unknown option: $1" ;;
    *)           [ -z "$TARGET" ] || fail "more than one tmux target given"; TARGET="$1" ;;
  esac
  shift
done

[ -n "$TARGET" ] || fail "no tmux target. Usage: $(basename "$0") <tmux-target> [options]"
command -v tmux >/dev/null 2>&1 || fail "tmux not found"
command -v plannotator-tui >/dev/null 2>&1 || fail "plannotator-tui not found — install miadi-tide"

PANE_PID="$(tmux display-message -p -t "$TARGET" '#{pane_pid}' 2>/dev/null || true)"
[ -n "$PANE_PID" ] || fail "no such tmux pane: $TARGET"
PANE_ID="$(tmux display-message -p -t "$TARGET" '#{session_name}:#{window_index}.#{pane_index} (#{pane_id})')"
ok "target $PANE_ID, pane_pid $PANE_PID"

# The run vessel is DURABLE on purpose. plannotator keys annotations to the document's
# path, so a mktemp dir that the trap deletes takes the review with it: any failure
# between closing the TUI and pasting loses the work with no way to re-export it.
# Measured 2026-09-08 — a run died after eight annotations and they had to be recovered
# by hand out of ~/.plannotator. Re-deliver a stranded run with:
#   plannotator-tmux-review <target> --from-file <vessel>/reply.md --no-tui
VESSEL="${PLANNOTATOR_TMUX_REVIEW_DIR:-${XDG_STATE_HOME:-$HOME/.local/state}/plannotator-tmux-review}"
TMP="$VESSEL/$(date +%y%m%d-%H%M%S)-$(printf '%s' "$TARGET" | tr -c 'A-Za-z0-9._-' '-' | cut -c1-48)"
mkdir -p "$TMP" || fail "cannot create run vessel $TMP"
DOC="$TMP/reply.md"
ok "run vessel $TMP"

# ------------------------------------------------------- resolve the agent --

descendants() {
  # every PID below $1, breadth-first
  local queue="$1" next pid
  while [ -n "$queue" ]; do
    next=""
    for pid in $queue; do
      local kids
      kids="$(ps -eo pid=,ppid= | awk -v p="$pid" '$2==p {print $1}' | tr '\n' ' ')"
      [ -n "$kids" ] && { echo $kids | tr ' ' '\n'; next="$next $kids"; }
    done
    queue="$next"
  done
}

if [ -n "$FROM_FILE" ]; then
  [ -f "$FROM_FILE" ] || fail "no such file: $FROM_FILE"
  # annotate it where it lives — plannotator keys annotations to the file path,
  # so a copy into $TMP would lose every mark on the next run
  DOC="$(cd "$(dirname "$FROM_FILE")" && pwd)/$(basename "$FROM_FILE")"
  ok "annotating $DOC (agent resolution skipped)"
else
  LAST_ARGS=()
  if [ -n "$SESSION" ]; then
    [ -f "$SESSION" ] || fail "no such transcript: $SESSION"
    LAST_ARGS=(--session "$SESSION")
    ok "transcript given: $SESSION"
  else
    if [ -z "$AGENT_PID" ]; then
      info "Resolving the agent in $TARGET"
      FOUND="$(for p in $(descendants "$PANE_PID"); do
                 c="$(ps -o comm= -p "$p" 2>/dev/null || true)"
                 case "$c" in claude|codex|copilot|droid|hermes|opencode|omp|pi) echo "$p $c" ;; esac
               done)"
      # the pane's own process can be the agent when no shell sits between
      PANE_COMM="$(ps -o comm= -p "$PANE_PID" 2>/dev/null || true)"
      case "$PANE_COMM" in claude|codex|copilot|droid|hermes|opencode|omp|pi) FOUND="$PANE_PID $PANE_COMM
$FOUND" ;; esac
      FOUND="$(echo "$FOUND" | sed '/^$/d')"
      COUNT="$(echo "$FOUND" | sed '/^$/d' | wc -l)"
      [ "$COUNT" -ge 1 ] || fail "no coding agent process under pane $TARGET (looked for: ${AGENT_NAMES//|/, })"
      if [ "$COUNT" -gt 1 ]; then
        warn "several agent processes under this pane:"
        echo "$FOUND" | sed 's/^/      /' >&2
        fail "pass --agent-pid N to say which"
      fi
      AGENT_PID="${FOUND%% *}"
      ok "agent $AGENT_PID ($(ps -o comm= -p "$AGENT_PID"))"
    fi

    # || true: under pipefail a dead PID fails ps, and set -e would exit before the
    # message below. Measured 2026-09-24: a stale --agent-pid exited 1 with no output.
    AGENT_COMM="$(ps -o comm= -p "$AGENT_PID" 2>/dev/null | tr -d '[:space:]' || true)"
    [ -n "$AGENT_COMM" ] || fail "agent PID $AGENT_PID does not exist"
    if [ -z "$HOST" ]; then
      case "$AGENT_COMM" in
        claude|codex|copilot|droid|hermes|opencode|omp|pi) HOST="$AGENT_COMM" ;;
        *) fail "cannot infer transcript host from process '$AGENT_COMM'; pass --host or --session" ;;
      esac
    fi
    AGENT_CWD="$(readlink "/proc/$AGENT_PID/cwd" 2>/dev/null || true)"
    [ -n "$AGENT_CWD" ] || fail "cannot read cwd for agent PID $AGENT_PID; pass --session explicitly"
    ok "transcript host $HOST, cwd $AGENT_CWD"
    LAST_ARGS=(--pid "$AGENT_PID")
    # Codex 0.164's shared daemon owns the rollout; the TUI has no open transcript.
    # Its native `thread-id` terminal-title item follows new/resumed/forked tasks.
    # Pi's capture extension records its own PID and native session file. Use that
    # binding rather than plannotator's newest-session-in-cwd fallback.
    if [ "$HOST" = codex ] || [ "$HOST" = pi ]; then
      RESOLVER="$(dirname "$(readlink -f "$SELF")")/plannotator-agent-session.py"
      [ -f "$RESOLVER" ] || fail "missing exact session resolver: $RESOLVER"
      BINDING=$(python3 "$RESOLVER" --host "$HOST" --pid "$AGENT_PID" \
        --pane-id "$(tmux display-message -p -t "$TARGET" '#{pane_id}')" \
        --title "$(tmux display-message -p -t "$TARGET" '#{pane_title}')") \
        || fail "cannot resolve the selected $HOST session"
      EXACT_PATH=$(jq -r '.session // empty' <<< "$BINDING")
      EXACT_ID=$(jq -r '.session_id // empty' <<< "$BINDING")
      if [ -n "$EXACT_PATH" ]; then
        LAST_ARGS=(--session "$EXACT_PATH")
        SESSION="$EXACT_PATH"
        ok "transcript from $HOST capture binding: $EXACT_PATH"
      elif [ -n "$EXACT_ID" ]; then
        LAST_ARGS=(--session-id "$EXACT_ID")
        # An exact native ID needs no neighbour-reply comparison below.
        SESSION="thread:$EXACT_ID"
        ok "Codex thread from terminal title: $EXACT_ID"
      elif [ "$HOST" = codex ]; then
        warn 'Codex daemon sessions need tui.terminal_title to include "thread-id" (configure through /title, move thread-id first, then save)'
      fi
    fi
    # For Claude, use its native PID registry rather than directory recency. plannotator-tui 0.7.0 returns the newest-modified
    # .jsonl in the folder whatever PID it is given, and every /exit appends cost-state to
    # its own transcript. Measured 2026-09-14: after restarts around a tmux upgrade, the
    # review opened a reply from 2026-09-12, and --pid <live agent> with its registry file
    # present still returned it. Claude's session registry names the transcript: use it.
    if [ "$HOST" = "claude" ]; then
      command -v jq >/dev/null 2>&1 || fail "jq not found (needed to read the Claude session registry)"
      CLAUDE_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
      REG="$CLAUDE_DIR/sessions/$AGENT_PID.json"
      [ -f "$REG" ] || fail "no Claude session registry for PID $AGENT_PID ($REG). Pass --session <transcript>."
      REG_SID="$(jq -r '.sessionId // empty' "$REG")"
      REG_CWD="$(jq -r '.cwd // empty' "$REG")"
      [ -n "$REG_SID" ] && [ -n "$REG_CWD" ] || fail "$REG has no sessionId or cwd. Pass --session <transcript>."
      SESSION="$CLAUDE_DIR/projects/$(printf '%s' "$REG_CWD" | sed 's/[^A-Za-z0-9]/-/g')/$REG_SID.jsonl"
      [ -f "$SESSION" ] || fail "registry names session $REG_SID but $SESSION does not exist. Pass --session <transcript>."
      LAST_ARGS=(--session "$SESSION")
      ok "transcript from Claude registry: $SESSION"
    fi
  fi
  [ -n "$HOST" ] && LAST_ARGS+=(--host "$HOST")

  info "Reading the agent's reply (--pick $PICK)"
  PLANNOTATOR_TUI_CWD="${AGENT_CWD:-$PWD}" \
    plannotator-tui last "${LAST_ARGS[@]}" --print --pick "$PICK" > "$DOC" 2>"$TMP/err" \
    || { cat "$TMP/err" >&2; fail "plannotator-tui last failed"; }
  [ -s "$DOC" ] || { cat "$TMP/err" >&2; fail "no reply text came back"; }
  grep -q 'no assistant messages' "$DOC" && { cat "$DOC" >&2; fail "that transcript has no assistant messages yet"; }

  # --- proof: --pid told this agent apart from its neighbours ----------------
  # The only way a resolved reply can be the wrong one is if plannotator answered with
  # some OTHER live agent's transcript. So ask it about those agents directly: every
  # live $HOST sharing this cwd gets the same query, and our reply has to differ from
  # all of them. One agent in the folder means nothing to confuse it with, and the
  # check costs nothing.
  #
  # Two earlier proofs were wrong and both refused correct work. Comparing against an
  # impossible --pid misfires whenever the folder resolver happens to agree with the
  # PID resolver, which is the normal case for the newest session in a folder. Matching
  # the reply against the pane's screen cannot work at all: Claude Code draws on the
  # alternate screen, so capture-pane returns one screenful and nothing when the human
  # has scrolled up. Measured 2026-09-08: `--pid` correctly returned this very session's
  # last reply for its own PID, on a transcript far older than the process, while a
  # birth-time heuristic handed that same file to a different agent.
  if [ -z "$SESSION" ]; then
    NEIGHBOURS="$(for p in $(pgrep -x "$HOST" 2>/dev/null || true); do
                    [ "$p" = "$AGENT_PID" ] && continue
                    [ "$(readlink "/proc/$p/cwd" 2>/dev/null)" = "$AGENT_CWD" ] && echo "$p"
                  done || true)"
    NEIGHBOURS="$(printf '%s' "$NEIGHBOURS" | sed '/^$/d')"
    CLASH=""
    for n in $NEIGHBOURS; do
      PLANNOTATOR_TUI_CWD="$AGENT_CWD" \
        plannotator-tui last --pid "$n" --host "$HOST" --print --pick "$PICK" \
        > "$TMP/neighbour-$n.md" 2>/dev/null || true
      [ -s "$TMP/neighbour-$n.md" ] || continue
      cmp -s "$DOC" "$TMP/neighbour-$n.md" && CLASH="$CLASH $n"
    done
    if [ -n "$CLASH" ]; then
      warn "this reply is identical to what PID(s)$CLASH return, in the same folder"
      fail "refusing: cannot tell $AGENT_PID apart from$CLASH. Pass --session <transcript> explicitly."
    fi
    # printf '%s' would drop the final newline and make wc -l report one short
    N="$(printf '%s\n' "$NEIGHBOURS" | sed '/^$/d' | wc -l)"
    [ "$N" -gt 0 ] && ok "distinct from $N other live $HOST in $AGENT_CWD" || true
  fi
  ok "$(wc -l < "$DOC") lines of reply"

  # Where this reply came from, in tide's SourceIdentity schema. tide overwrites it with
  # its own when it drives this script, so the two clients agree on one shape.
  if command -v jq >/dev/null 2>&1; then
    IFS=$'\t' read -r S_PANE S_SESS S_WIN S_IDX S_PPID < <(tmux display-message -p -t "$TARGET" \
      '#{pane_id}	#{session_name}	#{window_index}	#{pane_index}	#{pane_pid}')
    jq -n --arg target "$TARGET" --arg pane_id "$S_PANE" --arg session_name "$S_SESS" \
          --arg window_index "$S_WIN" --arg pane_index "$S_IDX" --arg pane_pid "$S_PPID" \
          --arg agent_pid "${AGENT_PID:-}" --arg host "${HOST:-}" --arg cwd "${AGENT_CWD:-}" \
          --arg fetched_at "$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)" \
      '{target:$target, pane_id:$pane_id, session_name:$session_name, window_index:$window_index,
        pane_index:$pane_index, pane_pid:$pane_pid,
        agent_pid:($agent_pid|select(.!="")//null), host:($host|select(.!="")//null),
        cwd:($cwd|select(.!="")//null), fetched_at:$fetched_at, via:"tan"}' \
      > "$TMP/source.json" && ok "source.json: $S_PANE ($S_SESS:$S_WIN.$S_IDX)"
  else
    warn "jq not found: no source.json, so tide cannot tell which pane this reply came from"
  fi
fi

# ------------------------------------------------------- who is reviewing --

# Sets REVIEWER_ID and REVIEWER_NAME, or REVIEWER_WHY when the marks will be unsigned.
# A token goes only to https or to this machine, and through curl's stdin so ps cannot
# show it. Probes the same apps as @miadi/chronicle-tui: the local one, then the tailnet one.
REVIEWER_ID=""
REVIEWER_NAME=""
REVIEWER_WHY=""
resolve_reviewer() {
  local token source base answer code body
  token="${MIADI_PERSON_TOKEN:-}"
  source="MIADI_PERSON_TOKEN"
  if [ -z "$token" ]; then token="${MIADI_ACCOUNT_TOKEN:-}"; source="MIADI_ACCOUNT_TOKEN"; fi
  if [ -z "$token" ] && [ -r "$HOME/.miadi/person.env" ]; then
    token="$(sed -n 's/^\(export \)\{0,1\}MIADI_ACCOUNT_TOKEN=//p' "$HOME/.miadi/person.env" | tail -1 | tr -d "\"'")"
    source="$HOME/.miadi/person.env"
  fi
  if [ -z "$token" ]; then
    REVIEWER_WHY="no person: set MIADI_PERSON_TOKEN, or write ~/.miadi/person.env, then check with miadi-config check"
    return 0
  fi
  command -v curl >/dev/null 2>&1 || { REVIEWER_WHY="curl is not installed, so nobody can say whose $source this is"; return 0; }
  command -v jq >/dev/null 2>&1 || { REVIEWER_WHY="jq is not installed, so the app's answer cannot be read"; return 0; }
  REVIEWER_WHY="no Miadi app answered, so nobody could say whose $source this is"
  for base in "${MIADI_WEB_URL:-http://127.0.0.1:3335}" "${MIADI_URL_BASE_INTERNAL:-}"; do
    base="${base%/}"
    case "$base" in
      https://*|http://127.0.0.1|http://127.0.0.1:*|http://localhost|http://localhost:*|http://\[::1\]|http://\[::1\]:*) ;;
      *) continue ;;
    esac
    answer="$(printf 'header = "Authorization: Bearer %s"\n' "$token" \
      | curl -sS -m 4 -K - -w '\n%{http_code}' "$base/api/identity/me" 2>/dev/null || true)"
    code="${answer##*$'\n'}"
    body="${answer%$'\n'*}"
    case "$code" in
      200)
        REVIEWER_ID="$(jq -r '.person.id // empty' <<<"$body" 2>/dev/null || true)"
        REVIEWER_NAME="$(jq -r '.person.name // empty' <<<"$body" 2>/dev/null || true)"
        if [ -n "$REVIEWER_ID" ] && [ -n "$REVIEWER_NAME" ]; then REVIEWER_WHY=""; return 0; fi
        REVIEWER_ID=""; REVIEWER_NAME=""
        REVIEWER_WHY="$base accepted $source and named no person"
        return 0 ;;
      401|403)
        REVIEWER_WHY="$base refused $source: it is expired, revoked or for another app"
        return 0 ;;
    esac
  done
  return 0
}

# ------------------------------------------------------------- annotate it --

if [ "$OPEN_TUI" = 1 ]; then
  AUTHOR_ENV=()
  # A caller that names the author itself keeps its word.
  if [ -z "${PLANNOTATOR_TUI_AUTHOR:-}" ]; then
    resolve_reviewer
    TUI_BIN="$(command -v plannotator-tui)"
    if [ -n "$REVIEWER_ID" ] && ! grep -q PLANNOTATOR_TUI_AUTHOR "$TUI_BIN"; then
      REVIEWER_WHY="$TUI_BIN cannot write an author: apt install --only-upgrade miadi-tide, and remove any older copy that comes first on PATH"
      REVIEWER_ID=""
    fi
    if [ -n "$REVIEWER_ID" ]; then
      AUTHOR_ENV=("PLANNOTATOR_TUI_AUTHOR=$REVIEWER_ID" "PLANNOTATOR_TUI_AUTHOR_NAME=$REVIEWER_NAME" "PLANNOTATOR_TUI_AUTHOR_BASIS=signed")
      ok "marks are signed as $REVIEWER_NAME"
    else
      warn "marks will be unsigned: $REVIEWER_WHY"
    fi
  fi
  info "Opening plannotator-tui — mark blocks, then q. Delivery happens on exit."
  env "${AUTHOR_ENV[@]}" plannotator-tui "$DOC" || true
  [ -z "$REVIEWER_WHY" ] || warn "the marks made here are unsigned: $REVIEWER_WHY"
else
  ok "TUI skipped (--no-tui)"
fi

REVIEW="$TMP/review.md"
plannotator-tui --export "$DOC" > "$REVIEW" 2>/dev/null || true
if [ ! -s "$REVIEW" ] || ! grep -q '^## Annotation' "$REVIEW"; then
  warn "no annotations on that document — nothing to deliver"
  warn "the document is kept at $DOC if you meant to annotate it"
  exit 0
fi
COUNT_A="$(grep -c '^## Annotation' "$REVIEW")"
ok "$COUNT_A annotation(s) to deliver"

if [ "$PRINT_ONLY" = 1 ]; then
  info "--print: delivering nothing"
  cat "$REVIEW"
  exit 0
fi

# -------------------------------------------------------------- deliver it --

if [ -x "$GUARD" ]; then
  set +e
  "$GUARD" "$TARGET" --quiet
  G=$?
  set -e
  case "$G" in
    0) ok "pane-write-guard: clear" ;;
    1) HELD="COMPOSING" ;;
    2) HELD="BUSY mid-turn" ;;
    3) HELD="gone" ;;
    *) HELD="unreadable (guard returned $G)" ;;
  esac
  if [ -n "${HELD:-}" ]; then
    warn "pane-write-guard: $TARGET is $HELD. Not writing."
    warn "Your $COUNT_A annotation(s) are safe. Re-deliver when the pane is clear:"
    echo "  $SELF $TARGET --from-file $DOC --no-tui$( [ "$SUBMIT" = 1 ] && echo " --submit" )" >&2
    exit 1
  fi
else
  warn "pane-write-guard.sh not found at $GUARD — delivering unguarded"
fi

tmux load-buffer -b plannotator-review "$REVIEW"
tmux paste-buffer -b plannotator-review -t "$TARGET" -p -d
ok "pasted $COUNT_A annotation(s) into $PANE_ID"

if [ "$SUBMIT" = 1 ]; then
  tmux send-keys -t "$TARGET" Enter
  ok "submitted"
else
  echo >&2
  echo "${YELLOW}Not pressing Enter.${NC} The review sits at the prompt in $PANE_ID." >&2
  echo "Send it yourself, or re-run with --submit." >&2
  echo "If it is lost, the annotated document is kept at $DOC" >&2
fi
