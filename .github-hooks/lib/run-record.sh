# .github-hooks/lib/run-record.sh
# Sourced by every hook script, before it reads its payload. Leaves one line that says what started the run,
# in the trace log (label hook.run) and in the hooks' output log. (jgwill/Miadi#1516)
#
#   started_by  github  a delivery the server received, with its id
#               server  the server itself: a polled reaction, a new session, a decomposition
#               hook    another hook script
#               test    a test runner, with the test's file
#               hand    anything else: a shell, a script, an agent
#
# The script writes it, and not the program that starts it, so a run that goes around the server is recorded too.
# It reads /proc and never the payload. Of a command line it keeps script names only, never an argument.
# It never stops a hook.

_miadi_hook_run_record() {
  local hook pid=$PPID name parent line word words chain="" script="" by=hand from="" i
  hook="$(basename "$0")"
  for ((i = 0; i < 12 && pid > 1; i++)); do
    name="" parent=""
    while IFS= read -r line; do
      case "$line" in
        Name:*) name="${line#Name:}"; name="${name#[[:space:]]}" ;;
        PPid:*) parent="${line#PPid:}"; parent="${parent//[[:space:]]/}"; break ;;
      esac
    done 2>/dev/null < "/proc/$pid/status"
    [ -n "$parent" ] || break
    words=()
    mapfile -d '' -t words 2>/dev/null < "/proc/$pid/cmdline"
    script=""
    for word in ${words[@]+"${words[@]}"}; do
      if [[ "$word" =~ ^[A-Za-z0-9_@%+./-]+\.(test\.)?(mjs|cjs|js|ts|sh|py)$ ]]; then script="${word##*/}"; break; fi
    done
    [ "${words[0]:-}" != "${words[0]#next-server}" ] && name="next-server"
    chain="$chain${chain:+ < }$name${script:+ $script}"
    # What started the server is not what started this run.
    case "$name" in next-server*) by=server; break ;; esac
    if [ "$pid" = "${MIADI_HOOK_RUN_PID:-}" ]; then by=hook; from="${MIADI_HOOK_RUN_NAME:-}"; break; fi
    [ -z "$from" ] && [[ "$script" == *.test.* ]] && from="$script"
    pid="$parent"
  done
  if [ "$by" != hook ]; then
    if [ -n "${NODE_TEST_CONTEXT:-}" ] || [[ "$from" == *.test.* ]]; then by=test
    elif [ "$by" = server ] && [ -n "${WEBHOOK_DELIVERY:-}" ]; then by=github; from="$WEBHOOK_DELIVERY"
    fi
  fi
  # A server's own environment can carry the session that once started it, so a session is named for a test or a hand only.
  local session=""
  case "$by" in test | hand) session="${CLAUDE_CODE_SESSION_ID:-${CODEX_THREAD_ID:-}}" ;; esac

  local account; account="$(id -un 2>/dev/null)"
  jq -nc --arg ts "$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)" --arg hook "$hook" --arg by "$by" --arg from "$from" \
    --arg event "${WEBHOOK_EVENT_TYPE:-}" --arg repo "${WEBHOOK_REPOSITORY:-}" --arg account "$account" --arg cwd "$PWD" \
    --arg pid "$$" --arg chain "$chain" --arg session "$session" --arg pane "${TMUX_PANE:-}" \
    '{ts:$ts,label:"hook.run",data:({hook:$hook,started_by:$by,from:$from,event:$event,repo:$repo,account:$account,cwd:$cwd,pid:($pid|tonumber),chain:$chain,session:$session,pane:(if $by=="test" or $by=="hand" then $pane else "" end)}|with_entries(select(.value!="")))}' \
    >> "${TRACE_LOG_PATH:-/src/logs.miadi.log}"
  echo "▶ $hook · started by $by${from:+ $from} · account $account · process $$ · $PWD${session:+ · session $session}" \
    >> "${WEBHOOK_OUTPUT_LOG:-/src/logs-webhook-output.log}"
  export MIADI_HOOK_RUN_PID=$$ MIADI_HOOK_RUN_NAME="$hook"
}
_miadi_hook_run_record 2>/dev/null < /dev/null || true
unset -f _miadi_hook_run_record
