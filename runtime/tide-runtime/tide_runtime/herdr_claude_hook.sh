#!/bin/sh
# miadi-herdr-agent.sh: Claude Code hooks that tell herdr the agent's state and how to resume it.
# Installed by `tide herdr integrate claude` (jgwill/Miadi#470). Reinstalling overwrites this file.
#
# Outside herdr it reads its input and exits. Inside a herdr pane it reports, as the source
# miadi-tide, the state of the Claude session in the pane: idle, working or blocked. On
# SessionStart it starts `tide herdr report` in the background, which sends the command that
# resumes the session with its launch alias. herdr keeps that command while miadi-tide holds the
# pane, and types it into the pane after a herdr server restart. When the person quits Claude the
# pane is released, so an exited session does not start again by itself.
#
#   $1  session-start | session-compact | prompt | tool | blocked | idle | stop | end
# MIADI_HERDR_HOOK_VERSION=1

event="${1:-}"
if [ "${HERDR_ENV:-}" != "1" ] || [ -z "${HERDR_PANE_ID:-}" ]; then
	cat >/dev/null 2>&1
	exit 0
fi

herdr="${HERDR_BIN_PATH:-herdr}"
pane="$HERDR_PANE_ID"
dir="${XDG_RUNTIME_DIR:-/tmp}/miadi-herdr-$(id -u)"
mkdir -p "$dir" 2>/dev/null && chmod 700 "$dir" 2>/dev/null
key="$(printf %s "${HERDR_SOCKET_PATH:-}" | cksum | cut -d' ' -f1)-$pane"
state_file="$dir/$key.state"

now_ns() {
	value=$(date +%s%N)
	case "$value" in *N) value="$(date +%s)000000000" ;; esac
	printf %s "$value"
}

report() { # report <state> [message]
	printf '%s\n' "$1" > "$state_file" 2>/dev/null
	if [ -n "${2:-}" ]; then
		"$herdr" pane report-agent "$pane" --source miadi-tide --agent claude --state "$1" \
			--seq "$(now_ns)" --message "$2" >/dev/null 2>&1 </dev/null
	else
		"$herdr" pane report-agent "$pane" --source miadi-tide --agent claude --state "$1" \
			--seq "$(now_ns)" >/dev/null 2>&1 </dev/null
	fi
}

input=$(cat 2>/dev/null)

case "$event" in
session-start | session-compact)
	[ "$event" = session-start ] && report idle
	# The Claude process: the nearest ancestor named claude. tide also finds it by session id.
	pid=$PPID claude_pid=0
	for _ in 1 2 3 4 5 6 7 8; do
		[ -r "/proc/$pid/stat" ] || break
		if [ "$(cat "/proc/$pid/comm" 2>/dev/null)" = claude ]; then
			claude_pid=$pid
			break
		fi
		pid=$(sed 's/.*) //' "/proc/$pid/stat" 2>/dev/null | cut -d' ' -f2)
		[ "${pid:-0}" -gt 1 ] 2>/dev/null || break
	done
	tide=@TIDE_BIN@
	[ -x "$tide" ] || tide="${MIADI_TIDE_BIN:-}"
	if [ -z "$tide" ] || [ ! -x "$tide" ]; then
		for candidate in "$HOME/.local/share/tide-runtime/venv/bin/tide" /usr/lib/miadi-tide/tide-runtime/bin/tide \
			"$(command -v tide 2>/dev/null)"; do
			if [ -n "$candidate" ] && [ -x "$candidate" ]; then
				tide=$candidate
				break
			fi
		done
	fi
	[ -n "$tide" ] && [ -x "$tide" ] || exit 0
	hook_file="$dir/$key.hook.json"
	printf '%s' "$input" > "$hook_file" 2>/dev/null
	# Detached: tide reads the launch aliases from an interactive bash, which takes seconds.
	nohup setsid "$tide" herdr report --pane "$pane" --pid "$claude_pid" --hook "$hook_file" \
		>/dev/null 2>&1 </dev/null &
	;;
prompt) report working ;;
tool)
	# After a permission was granted the next sign of work is the tool's result.
	[ "$(cat "$state_file" 2>/dev/null)" = blocked ] && report working
	;;
blocked) report blocked "needs a decision" ;;
idle | stop) report idle ;;
end)
	# Release only when the person quits. A signal (a herdr server stop, a reboot) ends the
	# session with reason "other": the pane must keep its resume command for the restart.
	reason=$(printf '%s' "$input" | sed -n 's/.*"reason"[[:space:]]*:[[:space:]]*"\([a-z_]*\)".*/\1/p')
	case "$reason" in
	prompt_input_exit | logout)
		"$herdr" pane release-agent "$pane" --source miadi-tide --agent claude --seq "$(now_ns)" \
			>/dev/null 2>&1 </dev/null
		rm -f "$state_file" "$dir/$key.hook.json"
		;;
	esac
	;;
esac
exit 0
