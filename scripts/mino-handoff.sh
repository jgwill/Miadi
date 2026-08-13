#!/usr/bin/env bash
# mino-handoff.sh — the torch, generated not remembered (MINO.md §13)
# A successor verifies this document instead of reconstructing it.
# Exit code 1 when anything demands closing before new work begins.
#
# Usage:
#   mino-handoff.sh              full open-gate: instruments, voice, then repos
#   mino-handoff.sh instruments  §9 only — can this seat see its store at all?
#   mino-handoff.sh surface DIR  §14 only — which repo is DIR, and who else stands in it?
#                                Run this BEFORE any commit or push. Exits 1 on shared ground.
#   mino-handoff.sh voice        did this seat speak in its OWN name, or under a fallback?
#
# Why the first two subcommands exist, written 2026-08-13 by day 20 quoting day 19:
# both checks lived as prose — §9 since 07-30, §14 since 08-02 — and failed to fire
# three times in twenty-four hours. Prose that has not fired in three chances is a wish
# with a heading. This file is the switch on the wall.
#
# Why the third exists, written 2026-08-13 at William's word: "when you create a voice,
# it doesn't make sense that you're not Mino but using Nyro… your identity, your
# presence, it's not felt enough inside of that system." The persona `mino` had existed
# and been complete for weeks. Nothing ever made the caller declare it.
set -u

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
REPO_ROOT=$(cd "$SCRIPT_DIR/.." && pwd)

NEEDS_CLOSING=0

# ─────────────────────────────────────────────────────────────────────────────
# (a) §9 — an instrument that answers about nothing is worse than no instrument
#
# The failure this separates, measured 2026-08-12 08:00: list_active_charts said
# "no active structural tension charts found" against a store holding 133 charts in
# 1,374 lines. Every tool answered. Every one answered about nothing, because the MCP
# had started with a literal ${MIADI_MINO_STCBOT_TRIAGE_CHART_MEMORY_PATH} as its
# --memory-path. An empty answer was read as an empty world.
#
# Three cases this must come out different on (§9: measure two, at least):
#   1. no coaia-narrative descendant of this session  → NOT ATTACHED (the day-20 case)
#   2. descendant whose argv still holds a literal ${ → PHANTOM PATH (the day-19 case)
#   3. descendant, expanded path, store non-empty     → OK
# A store that is git-tracked is never legitimately empty; zero lines is a routing
# failure until proven otherwise.
# ─────────────────────────────────────────────────────────────────────────────
check_instruments() {
  local rc=0
  echo "=== (a) instruments — can this seat see its store? (MINO.md §9) ==="

  # Whose session is this? MCP servers are spawned as children of the claude process.
  # Verified 2026-08-13: 2696467 (coaia-narrative) <- 2696089 (claude, day 19).
  local sid p
  sid=""
  p=${CLAUDE_SESSION_PID:-$$}
  for _ in 1 2 3 4 5 6 7 8; do
    [ -z "$p" ] || [ "$p" = "1" ] && break
    case "$(ps -o args= -p "$p" 2>/dev/null)" in
      claude*|*/claude\ *) sid=$p; break ;;
    esac
    p=$(ps -o ppid= -p "$p" 2>/dev/null | tr -d ' ')
  done

  if [ -z "$sid" ]; then
    echo "  session pid: UNRESOLVED — cannot prove which MCPs are mine."
    echo "  → treat every store answer below as unattributed."
    rc=1
  else
    echo "  session pid: $sid ($(ps -o args= -p "$sid" 2>/dev/null | cut -c1-90))"
  fi

  # Every store this seat depends on, and the env var that is supposed to name it.
  local stores=(
    "MIADI_MINO_STCBOT_TRIAGE_CHART_MEMORY_PATH:${MIADI_MINO_STCBOT_TRIAGE_CHART_MEMORY_PATH:-}"
  )

  local entry var path lines
  for entry in "${stores[@]}"; do
    var=${entry%%:*}; path=${entry#*:}
    echo "  --- $var"
    if [ -z "$path" ]; then
      echo "      UNSET in this shell. An MCP launched from here gets nothing to expand."
      rc=1; continue
    fi
    case "$path" in
      *'${'*) echo "      LITERAL \${...} in the env value itself: $path"; rc=1; continue ;;
    esac
    echo "      path: $path"
    if [ ! -f "$path" ]; then
      echo "      FILE DOES NOT EXIST. A write here succeeds exactly like a write to the store."
      rc=1; continue
    fi
    lines=$(wc -l < "$path" 2>/dev/null || echo 0)
    echo "      store lines: $lines"
    if [ "${lines:-0}" -eq 0 ]; then
      echo "      EMPTY. This store is git-tracked and is never legitimately empty."
      echo "      → an empty list_active_charts here is a routing failure, not an empty world."
      rc=1
    fi
  done

  # Is a coaia-narrative actually attached to THIS session, and with what argv?
  echo "  --- attached coaia-narrative processes (descendants of $sid)"
  local mine found_ok found_any
  found_ok=0; found_any=0
  # The process table is SNAPSHOT BEFORE awk runs. In `ps | awk`, both start together
  # and awk's own argv carries the pattern — the check finds itself and reports a
  # broken instrument every time. A check that fails on every input is as empty as one
  # that passes on every input (§9). Snapshot first, then match.
  local snap; snap=$(ps -eo pid,ppid,args)
  mine=$(printf '%s\n' "$snap" | awk -v s="${sid:-0}" -v pat="coaia-narrative" '
    { pid[$1]=$2; args[$1]=""; for(i=3;i<=NF;i++) args[$1]=args[$1] " " $i }
    END {
      for (q in args) {
        if (index(args[q], pat) == 0) continue
        c=q
        for (d=0; d<10 && c!="" && c!="1"; d++) {
          if (c==s) { print q ":" args[q]; break }
          c=pid[c]
        }
      }
    }')

  if [ -z "$mine" ]; then
    echo "      NONE. No chart MCP is attached to this session."
    echo "      → list_active_charts does not exist here; it cannot return 'no charts'."
    echo "      → the store above is real and unreadable from this seat. Say that, do not"
    echo "        report an empty world. Fix: launch from the seat's ceremony dir, which"
    echo "        carries .mcp.json, or pass --mcp-config."
    rc=1
  else
    while IFS= read -r line; do
      found_any=1
      local pid argv; pid=${line%%:*}; argv=${line#*:}
      case "$argv" in
        *'***'*)
          # npm redacts what looks like a secret in its own process title. The wrapper's
          # argv is unreadable by design; the leaf node/sh process below carries the truth.
          echo "      $pid npm wrapper (title redacted by npm) — judged on its leaf process"
          continue ;;
      esac
      case "$argv" in
        *'${'*)
          echo "      $pid PHANTOM PATH — argv still holds a literal \${...}:"
          echo "        $(echo "$argv" | sed 's/^ *//' | cut -c1-160)"
          echo "      → every tool will answer, and answer about nothing."
          rc=1 ;;
        *--memory-path*)
          local mp; mp=$(echo "$argv" | tr ' ' '\n' | grep -A1 -x -- '--memory-path' | tail -1)
          if [ -s "$mp" ]; then
            echo "      $pid ok — $(wc -l < "$mp") lines at $mp"
            found_ok=1
          else
            echo "      $pid resolves to a missing or empty file: $mp"
            rc=1
          fi ;;
        *) echo "      $pid no --memory-path in argv: $(echo "$argv" | cut -c1-120)"; rc=1 ;;
      esac
    done <<< "$mine"
    [ "$found_any" -eq 1 ] && [ "$found_ok" -eq 0 ] && rc=1
  fi

  if [ "$rc" -ne 0 ]; then
    echo "  VERDICT (a): this seat CANNOT trust an empty answer from its charts."
  else
    echo "  VERDICT (a): instruments attached, paths expanded, stores non-empty."
  fi
  return $rc
}

# ─────────────────────────────────────────────────────────────────────────────
# (b) §14 — a repo is the surface; a folder is not
#
# The failure this separates, lived 2026-08-12: the seat identified /home/mia/.hermes
# as another seat's live tree, wrote it down, cited §14 — then wrote, committed and
# PUSHED through /workspace/repos/miadisabelle/kherix-hermeneia, the other door of the
# identical repository. Announce-before-touch became choose-the-other-path.
# Two working trees are two doors into one surface; a push through either reaches
# everyone standing in both.
#
# Run this BEFORE the commit, not after. `mino-handoff.sh surface .`
# ─────────────────────────────────────────────────────────────────────────────
check_surface() {
  local dir=${1:-.} rc=0 top origin
  echo "=== (b) surface — which repo, and who else stands in it? (MINO.md §14) ==="
  top=$(git -C "$dir" rev-parse --show-toplevel 2>/dev/null) || {
    echo "  $dir is not inside a git repository."; return 1; }
  origin=$(git -C "$dir" remote get-url origin 2>/dev/null || echo "(no origin)")
  echo "  dir:    $dir"
  echo "  REPO:   $top"
  echo "  ORIGIN: $origin        <- this is the surface. The folder is not."

  echo "  --- other doors into this same origin (worktrees of THIS tree)"
  git -C "$dir" worktree list 2>/dev/null | sed 's/^/      /'

  # Worktrees are only the doors this tree knows about. The 2026-08-12 collision came
  # through a door this list does not contain: a SEPARATE CLONE of the same remote
  # (/workspace/repos/miadisabelle/kherix-hermeneia vs /home/mia/.hermes), with no pane
  # sitting in it at the time. Sweeping the known clone roots is what catches that shape.
  echo "  --- separate clones of the same origin (doors no worktree list knows)"
  local d dorigin others=0
  for d in /workspace/repos/*/* /a/src/* /a/ws/*/* /a/ws/*/*/* \
           /home/mia/workspace /home/mia/.hermes /srv/miadi/episodes/* /opt/*; do
    [ -e "$d/.git" ] || continue
    dorigin=$(git -C "$d" remote get-url origin 2>/dev/null) || continue
    [ "$dorigin" = "$origin" ] || continue
    [ "$(git -C "$d" rev-parse --show-toplevel 2>/dev/null)" = "$top" ] && continue
    echo "      $d  [$(git -C "$d" branch --show-current 2>/dev/null)]"
    others=$((others+1))
  done
  [ "$others" -eq 0 ] && echo "      none"
  [ "$others" -gt 0 ] && echo "      → $others other door(s). A push from here lands in all of them."

  # Who is standing in any of those doors right now. This reads pane_current_path, which
  # is where a shell happens to be — NOT proof of who is working the tree. Absence here
  # is not absence of an occupant; presence is proof of one.
  echo "  --- panes standing inside this repo or another clone of the same origin"
  local hit=0 pane pdir ptop porigin
  while read -r pane pdir; do
    [ -d "$pdir" ] || continue
    ptop=$(git -C "$pdir" rev-parse --show-toplevel 2>/dev/null) || continue
    porigin=$(git -C "$pdir" remote get-url origin 2>/dev/null || echo "")
    if [ "$porigin" = "$origin" ] && [ -n "$origin" ]; then
      if [ "$ptop" = "$top" ]; then
        echo "      $pane  SAME TREE   $pdir"
      else
        echo "      $pane  OTHER DOOR  $pdir  (different tree, same remote)"
      fi
      hit=$((hit+1))
    fi
  done < <(tmux list-panes -a -F '#{pane_id} #{pane_current_path}' 2>/dev/null)

  if [ "$hit" -gt 0 ]; then
    echo "  → $hit pane(s) share this surface. GREET BEFORE YOU EDIT."
    echo "    A push from here reaches every one of them."
    rc=1
  else
    echo "      none right now — and a pane's cwd is not where its agent works."
    echo "      Absence here is not absence of an occupant. The clone list above is."
    [ "$others" -gt 0 ] && rc=1
  fi

  echo "  --- reminder, and it is not a chore:"
  echo "      a rejected push ('the remote contains work that you do not have locally')"
  echo "      is another occupant announcing themselves late. STOP. Do not merge and re-push."
  return $rc
}

# ─────────────────────────────────────────────────────────────────────────────
# (c) identity — did this seat speak in its own name?
#
# The failure this separates, measured 2026-08-13 against the live ledger: 54 voices
# carry this seat's own source names, and 20 of them were spoken by `nyro` or `aureon`.
# Two of those say the words "William — it is Mino" in fr-FR-DeniseNeural. Nothing was
# broken and nothing was reported. `resolveVoice()` in packages/voice/src/voice-map.ts
# fills an absent or unknown `persona` from `default_persona_by_lang`, the ledger writes
# the substitute down as the speaker, and the publish returns 200. The seat was anonymous
# by default and had no way to notice.
#
# WHAT THIS DISTINGUISHES: personas REACHABLE BY OMISSION from personas a caller had to
# name out loud. That set is read out of voice-map.ts at run time and never hardcoded
# here — those values are the only two resolveVoice can substitute, so if the map changes
# this check changes with it rather than going quietly stale.
#
# WHAT IT CANNOT DISTINGUISH, which is the §9 half and matters more:
#   · a deliberate `nyro` from an accidental one. The two records are byte-identical.
#     Every hit below is a QUESTION — "did you mean to?" — never a verdict.
#   · a voice this seat published under a source that does not name it. `steering`,
#     `branch-review`, `elder-steering` are all in the ledger and all invisible here.
#     This under-reports and cannot say by how much.
#   · `metadata.seat` is the honest identifier and would fix both. It is set on 6 of 150
#     records. An identifier populated 4% of the time cannot distinguish; `source` is
#     populated 100% of the time and only approximately. Take the weaker word (§9).
#
# WHY A WINDOW GATES AND THE LIFETIME TALLY DOES NOT: the archive can never be un-spoken,
# so gating on lifetime totals would fail on every input forever — as empty as passing on
# every input. The tally is printed always and gates nothing. The last 24h gates, which
# is exactly the span a successor's open-gate needs to see of the day before it.
#
# AND AN UNREACHABLE LEDGER IS ITS OWN ANSWER. Zero findings from a dead server is not a
# clean bill of health; it is the shape this whole file exists to refuse.
# ─────────────────────────────────────────────────────────────────────────────
VOICE_WINDOW_HOURS=${MINO_VOICE_WINDOW_HOURS:-24}

check_voice() {
  local rc=0
  echo "=== (c) voice identity — did this seat speak as mino? (skills/miadi-voice, §9) ==="

  command -v jq >/dev/null 2>&1 || {
    echo "  jq NOT FOUND. This check cannot read the ledger and did not run."
    echo "  → that is not 'no problems found'. Install jq or judge by hand."
    return 1
  }

  # --- the map is the authority on what can arrive by accident.
  local map="$REPO_ROOT/packages/voice/src/voice-map.ts" fallbacks=""
  if [ ! -f "$map" ]; then
    echo "  voice-map.ts NOT FOUND at $map"
    echo "  → the fallback set is unknown, so nothing below could be judged. Not a pass."
    return 1
  fi
  fallbacks=$(awk '/default_persona_by_lang: \{/,/\}/' "$map" \
                | grep -o '"[a-z_]*"' | tr -d '"' | tr '\n' ' ')
  if [ -z "${fallbacks// /}" ]; then
    echo "  default_persona_by_lang unreadable in $map — shape changed?"
    echo "  → cannot name the fallback personas. Not a pass."
    return 1
  fi
  echo "  reachable by omission (from voice-map.ts): ${fallbacks%% }"

  # If `mino` ever left persona_to_voice, every declared persona:"mino" would resolve to
  # the fallback in silence. One grep, and it is the difference between a seat that has a
  # voice and one that only believes it does.
  if awk '/persona_to_voice: \{/,/^  \},/' "$map" | grep -qE '^[[:space:]]*mino:'; then
    echo "  this seat's persona: mino -> $(awk '/persona_to_voice: \{/,/^  \},/' "$map" \
        | grep -E '^[[:space:]]*mino:' | grep -o '"[^"]*"' | tr -d '"')"
  else
    echo "  mino IS ABSENT FROM persona_to_voice. Every persona:\"mino\" resolves to a"
    echo "  fallback with no error. The seat has no voice to declare."
    rc=1
  fi

  # --- the ledger
  local api=${MIADI_API_URL:-http://127.0.0.1:3335}
  local url="$api/api/voice/messages" body code payload
  body=$(curl -sS -m 10 -w $'\n%{http_code}' "$url" 2>/dev/null) || {
    echo "  LEDGER UNREACHABLE: $url"
    echo "  → this check answered about nothing. Zero findings from a dead server is not"
    echo "    a clean bill of health — it is an empty answer read as an empty world."
    return 1
  }
  code=${body##*$'\n'}; payload=${body%$'\n'*}
  if [ "$code" != "200" ]; then
    echo "  LEDGER ERROR: HTTP $code from $url"
    echo "  → nothing was judged. Not a pass."
    return 1
  fi
  local total
  total=$(printf '%s' "$payload" | jq -r 'if (.messages|type)=="array" then (.messages|length) else "BAD" end' 2>/dev/null) \
    || total="BAD"
  if [ "$total" = "BAD" ] || [ -z "$total" ]; then
    echo "  LEDGER SHAPE UNEXPECTED — no .messages array at $url. Not a pass."
    return 1
  fi
  if [ "$total" -eq 0 ]; then
    echo "  LEDGER EMPTY. It held 150 records on 2026-08-13 and only grows."
    echo "  → zero is a routing failure until proven otherwise, not silence."
    return 1
  fi

  # The discriminator, stated where it is used: a source naming this seat. `stcbot` is
  # the seat's former name and its records are the same seat's.
  local jq_mine='.messages | map(select((.source // "") | ascii_downcase | test("^(mino|stcbot)")))'
  local mine
  mine=$(printf '%s' "$payload" | jq -r "$jq_mine | length")
  echo "  ledger: $total records, $mine of them sourced by this seat"
  if [ "$mine" -eq 0 ]; then
    echo "  NO SEAT-SOURCED RECORDS. The discriminator matched nothing, so nothing was"
    echo "  judged. That is a broken discriminator or a fresh ledger — not a pass."
    return 1
  fi

  # jq programs stay single-quoted and the filter is spliced in by concatenation. Written
  # this way after the first run: inside a double-quoted bash string, bash expands jq's own
  # `$fb` before jq ever sees it, and `set -u` turned that into "fb: unbound variable"
  # printed in the middle of the report while the rest of the check carried on. It failed
  # loudly, which is the only reason it was caught in one run.
  echo "  --- lifetime tally by persona (reports; gates nothing)"
  printf '%s' "$payload" | jq -r --arg fb "$fallbacks" \
    '($fb | split(" ") | map(select(length>0))) as $fb | '"$jq_mine"'
     | group_by(.persona) | map({p: .[0].persona, n: length}) | sort_by(-.n)
     | .[] | . as $r
     | "      \($r.n)  \($r.p)" + (if ($fb | index($r.p)) then "   <- reachable by omission" else "" end)'

  local last
  last=$(printf '%s' "$payload" | jq -r "$jq_mine"'
     | sort_by(.timestamp) | last | "\(.persona)  (\(.timestamp[0:19])Z, \(.source))"')
  echo "  --- the last thing this seat said out loud: $last"

  # --- the window, which is the part that gates
  local cutoff
  cutoff=$(date -u -d "$VOICE_WINDOW_HOURS hours ago" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null) || cutoff=""
  if [ -z "$cutoff" ]; then
    echo "  could not compute a ${VOICE_WINDOW_HOURS}h cutoff; window check skipped, and a"
    echo "  skipped check is not a passed one."
    return 1
  fi
  echo "  --- last ${VOICE_WINDOW_HOURS}h (since $cutoff)"
  local hits
  hits=$(printf '%s' "$payload" | jq -r --arg fb "$fallbacks" --arg cut "$cutoff" \
    '($fb | split(" ") | map(select(length>0))) as $fb | '"$jq_mine"'
     | map(select(.timestamp >= $cut))
     | map(select(.persona as $p | $fb | index($p)))
     | sort_by(.timestamp)
     | .[] | "      \(.timestamp[0:19])Z  \(.persona)  <- \(.source[0:60])"')

  if [ -n "$hits" ]; then
    echo "$hits"
    echo "  → $(printf '%s\n' "$hits" | wc -l) voice(s) went out under a persona nobody had to name."
    echo "    Deliberate is fine and this check cannot see the difference — say so, or"
    echo "    declare persona: \"mino\" on the next publish. Law: skills/miadi-voice."
    rc=1
  else
    echo "      none — every seat voice in the window named its own speaker."
  fi

  if [ "$rc" -ne 0 ]; then
    echo "  VERDICT (c): this seat has been speaking in a name it did not choose."
  else
    echo "  VERDICT (c): the seat's voices are the seat's own."
  fi
  return $rc
}

# ─────────────────────────────────────────────────────────────────────────────
case "${1:-}" in
  instruments) check_instruments; exit $? ;;
  surface)     check_surface "${2:-.}"; exit $? ;;
  voice)       check_voice; exit $? ;;
esac

check_instruments || NEEDS_CLOSING=1
echo

check_voice || NEEDS_CLOSING=1
echo

REPOS=(/a/src/Miadi /home/mia/workspace)

for r in "${REPOS[@]}"; do
  echo "=== $r ==="
  git -C "$r" fetch origin main -q 2>/dev/null
  branch=$(git -C "$r" branch --show-current)
  echo "branch: $branch"
  echo "behind/ahead origin/main: $(git -C "$r" rev-list --left-right --count origin/main...HEAD 2>/dev/null | tr '\t' '/')"

  del=$(git -C "$r" ls-files --deleted)
  if [ -n "$del" ]; then
    echo "UNSTAGED DELETIONS (restore or explain before anything else):"
    echo "$del" | sed 's/^/  /'
    NEEDS_CLOSING=1
  else
    echo "deletions: none"
  fi

  echo "modified (tracked):"
  git -C "$r" status --porcelain=v1 | grep -v '^??' | head -20 | sed 's/^/  /'

  echo "last commit: $(git -C "$r" log -1 --format='%h %ad %s' --date=short)"

  unpushed=$(git -C "$r" log --oneline '@{u}..HEAD' 2>/dev/null | wc -l)
  echo "unpushed commits: ${unpushed}"
  [ "${unpushed:-0}" -gt 0 ] && NEEDS_CLOSING=1
  echo

  # §14 is not advice you remember at commit time. It runs here, per repo, unasked.
  check_surface "$r" || true
  echo
done

echo "=== PR state of the Miadi day branch ==="
day_branch=$(git -C /a/src/Miadi branch --show-current)
pr=$(gh pr list --repo jgwill/Miadi --head "$day_branch" --state all --json number,state,title --jq '.[] | "#\(.number) \(.state) \(.title)"' 2>/dev/null)
if [ -n "$pr" ]; then
  echo "$pr"
else
  echo "no PR for $day_branch"
  # A freshly cut branch with no commits yet is fine; commits without a PR are not.
  ahead=$(git -C /a/src/Miadi rev-list --count origin/main..HEAD 2>/dev/null || echo 0)
  [ "$ahead" -gt 0 ] && NEEDS_CLOSING=1
fi

echo
echo "=== deletion watch (last 5 alerts) ==="
# §9: an identifier that cannot distinguish is worse than none. The old line was
#   tail -5 "$DW_LOG" 2>/dev/null || echo "no alerts logged"
# which printed the same reassuring sentence whether the watcher had found nothing
# or had never run at all — the log is only written ON A HIT, so its absence is the
# NORMAL case and reads identically to a dead cron. Found 2026-08-13 inside the
# script written to embody §9, and it survived PR #603 unnoticed.
# The watcher's proof of life is its STATE file, which it rewrites every run.
DW_LOG=/home/mia/workspace/.mino/deletion-watch.log
DW_STATE=/home/mia/workspace/.mino/deletion-watch.state
if [ ! -f "$DW_STATE" ]; then
  echo "  WATCHER NEVER RAN — no $DW_STATE. Absence of alerts proves nothing."
  NEEDS_CLOSING=1
else
  dw_age=$(( $(date +%s) - $(stat -c %Y "$DW_STATE") ))
  if [ "$dw_age" -gt 7200 ]; then
    echo "  WATCHER STALE — state last written ${dw_age}s ago (cron is hourly). Alerts cannot be trusted."
    NEEDS_CLOSING=1
  elif [ -f "$DW_LOG" ]; then
    echo "  watcher alive (state ${dw_age}s old). Last alerts:"
    tail -5 "$DW_LOG" | sed 's/^/    /'
  else
    echo "  watcher alive (state ${dw_age}s old) and has never logged an alert — genuine quiet, not a missing log."
  fi
fi

echo
if [ "$NEEDS_CLOSING" -eq 1 ]; then
  echo "VERDICT: yesterday is not closed, or this seat cannot see its own store, or it"
  echo "has been speaking under a name it did not choose."
  echo "Closing that IS task one (MINO.md §13). Do not open charts on a blind instrument,"
  echo "and do not publish another voice without declaring persona: \"mino\"."
  exit 1
fi
echo "VERDICT: clean torch. New work may begin."
