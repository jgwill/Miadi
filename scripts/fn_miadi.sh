

# this is meant to contains stuff that regards Miadi and are currently located into `/opt/binscripts/scripts/fn_*` whatever fuck they are, if they relate to miadi-factory we would change `/opt/binscripts/load.sh` to 'source $MIADI_SRC/scripts/fn_miadi.sh' and we might subdivide and have a functions folder organize really well etc....
# Also, there so much into `/opt/binscripts/etc/bash_env_common` regarding 'MIADI_*' export variable that we'll have to think one day to migrate in here... I'll want a new aliases  in `/opt/binscripts/etc/bash_aliases_common` when that happen 'vimiadienv' so that it edits and does what aliases such as 'vienv' and 'vialias' does....
#

# ── The fire in the forge ────────────────────────────────────────────────────
# miadi_fire [status|light|bank] — read, light or bank the fire in the forge
# (Forge:Open through /api/forge-state). A banked fire closes the forge: /forge
# shows Forge:Closed.Content and GitHub STC events stop steering the stcbot seat
# (lib/stc/steering.ts), while what they record is still written. The route asks
# for the tend_fire permission: the writer token holds it.
# Token: MIADI_FORGE_TOKEN, else MIADI_API_TOKEN_WRITER, else the repo .env.
# Base: MIADI_API_BASE, else http://127.0.0.1:3335.
miadi_fire() {
	local action="${1:-status}" base="${MIADI_API_BASE:-http://127.0.0.1:3335}" tok body
	tok="${MIADI_FORGE_TOKEN:-${MIADI_API_TOKEN_WRITER:-}}"
	if [ -z "$tok" ]; then
		local env_file
		env_file="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/.env"
		[ -f "$env_file" ] && tok=$(grep -E '^MIADI_API_TOKEN_WRITER=' "$env_file" | head -1 | cut -d= -f2- | tr -d '"'"'"' \r')
	fi
	case "$action" in
		status) body="" ;;
		light|open)  body='{"state":true}' ;;
		bank|close)  body='{"state":false}' ;;
		*) echo "usage: miadi_fire [status|light|bank]" >&2; return 2 ;;
	esac
	if [ -z "$body" ]; then
		curl -sS "$base/api/forge-state" -H "Authorization: Bearer $tok"
	else
		curl -sS -X POST "$base/api/forge-state" -H "Authorization: Bearer $tok" \
			-H "Content-Type: application/json" -d "$body"
	fi
	echo
}
alias firestatus='miadi_fire status'
alias firelight='miadi_fire light'
alias firebank='miadi_fire bank'
# The forge's names, kept so nothing typed before stops working.
alias miadi_forge='miadi_fire'
alias forgestatus='miadi_fire status'
alias forgeopen='miadi_fire light'
alias forgeclose='miadi_fire bank'

vifnmiadi() # vi the fn_miadi.sh and commit its changes 
{                                                                                                      
        vi $MIADI_SRC/scripts/fn_miadi.sh && \
		(cd $MIADI_SRC/scripts && git commit fn_miadi.sh -m 'edited fn_miadi.sh' && git push) 
}


# Migrating from /opt/binscripts/etc/bash_aliases_common
alias miadiclaudeallplugins="claudeyolochronicle --plugin-dir $MIADI_ORCHESTRATION_KIT_ROOT/claude/miadi-stateloom --plugin-dir $MIADI_ORCHESTRATION_KIT_ROOT/claude/miadi-storyweaver-orchestration-kit/ --plugin-dir $MIADI_ORCHESTRATION_KIT_ROOT/claude/miadi-witness/ --plugin-dir $MIADI_ORCHESTRATION_KIT_ROOT/claude/mia-episode-companion/ " #TODO Migrate all alias such as this one into /opt/binscripts/scripts/fn_llm.sh

alias miadicp=miadiclaudeallplugins
alias miadia=miadicp

# @stcgoal An agent within the miadi-factory that is capable to deal with choosing which orchestration kit each team needs or if we dont know when starting the session, there could be handling of exiting and resuming with adequate kit; there would also be part of the process to see in cases a session will be forked for pivoting in other directions or simply to work in parallel to grow the same tree how plugins could be added by that agent responsible of forking... I will look at that with agents but if you read this and no work was done for helping that, we shall...
alias miadiclaudeallplugins2="claudeyolochronicle --plugin-dir $MIADI_ORCHESTRATION_KIT_ROOT/claude/miadi-stateloom --plugin-dir $MIADI_ORCHESTRATION_KIT_ROOT/claude/miadi-storyweaver-orchestration-kit/ --plugin-dir $MIADI_ORCHESTRATION_KIT_ROOT/claude/miadi-witness/ --plugin-dir $MIADI_ORCHESTRATION_KIT_ROOT/claude/mia-episode-companion/ --plugin-dir $MIADI_ORCHESTRATION_KIT_ROOT/claude/miadi-deepdiver --plugin-dir $MIADI_ORCHESTRATION_KIT_ROOT/claude/miadi-operator-desk --plugin-dir $MIADI_ORCHESTRATION_KIT_ROOT/claude/ava-companion" #TODO Migrate all alias such as this one into /opt/binscripts/scripts/fn_llm.sh
alias miadicp2=miadiclaudeallplugins2
alias miadia2=miadicp2

# ── Sessions on a team: mct (@miadi/chronicle-tui), guide at /docs/miadi-agent/teams ──
# mct new starts its agent with MIADI_TEAM_LAUNCH: Claude with every plugin, as miadia2 has them.
export MIADI_TEAM_LAUNCH="${MIADI_TEAM_LAUNCH:-miadia2}"
# What a person may choose from in the browser's N and the cockpit's New session, after that one.
export MIADI_TEAM_LAUNCHES="${MIADI_TEAM_LAUNCHES:-claudeyolochronicle,claude}"

# The wrappers' help: what they do, then every team in a line or two (mct list).
_mct_wrapper_help() {  # <usage> <what it does>
	printf 'usage: %s\n\n%s\n\nEvery option of `mct new` works here too: mct --help.\n\n' "$1" "$2"
	mct list
}

# The model a Code Mode seat starts on when the line names none (mctgo --code, mctcode).
export MIADI_CODE_MODE_MODEL="${MIADI_CODE_MODE_MODEL:-claude-fable-5-2}"

# mctgo [-a] [--code] [--fable] [--mission <prompt>.v<N> --authorized-by <who>] <team> <session> ["primer prompt"]
# For the road: a tmux session on the team with Claude in it, named after the session and open
# to Remote Control so the Claude app on the phone can take it, the primer pasted once Claude is
# ready, or a prepared miadi-run mission. It stays detached; -a attaches.
#   mctgo T1 t1-tide-url-return-261021 "Read app/tide/AGENTS.md, then wait for me."
#   mctgo -a --mission miadiRun-2610211800-t1-x.v2 --authorized-by Guillaume T1 t1-x-261021
# --code starts the seat in Code Mode (CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1), which runs without
# Remote Control (jgwill/Miadi#1081), on $MIADI_CODE_MODE_MODEL unless the line gives --model.
# --fable is --model claude-fable-5-2. Both take no value, so tide still reads the team and the
# session from a draft's first words (a value option it does not know would be read as the team).
#   mctgo --code T8 t8-pde-ceremony-2611231700 "Read rispecs/pde-ceremony-in-circle/SPEC.md, then wait for me."
mctgo() {
	local usage='mctgo [-a] [--code] [--fable] [--mission <prompt>.v<N> --authorized-by <who>] <team> <session> ["primer prompt"]'
	local what='A tmux session on the team with Claude in it ($MIADI_TEAM_LAUNCH), named after the session and open to Remote Control, so the Claude app on a phone can take it. A primer is pasted once Claude is ready; a mission miadi-run prepared starts it instead, and miadi-run given records the seat. It stays detached; -a attaches. --code starts it in Code Mode, without Remote Control, on $MIADI_CODE_MODE_MODEL (claude-fable-5-2) unless --model names another. --fable starts it on claude-fable-5-2.'
	case "${1:-}" in
		-h|--help) _mct_wrapper_help "$usage" "$what"; return 0 ;;
		"") _mct_wrapper_help "$usage" "$what" >&2; return 2 ;;
	esac
	local code=0 fable=0 has_model=0 word
	local -a rest=()
	for word in "$@"; do
		case "$word" in
			--code) code=1 ;;
			--fable) fable=1 ;;
			--model) has_model=1; rest+=("$word") ;;
			*) rest+=("$word") ;;
		esac
	done
	if (( ! has_model )); then
		if (( fable )); then rest=(--model claude-fable-5-2 "${rest[@]}")
		elif (( code )); then rest=(--model "${MIADI_CODE_MODE_MODEL:-claude-fable-5-2}" "${rest[@]}")
		fi
	fi
	if (( code )); then
		mct new -d --no-remote --env CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 "${rest[@]}"
	else
		mct new --remote -d "${rest[@]}"
	fi
}

# mctcode [-a] [--model <id>] <team> <session> ["primer prompt"] — mctgo --code, for an agent or a
# script: one word starts a Code Mode seat on the team, on $MIADI_CODE_MODE_MODEL.
#   mctcode T8 t8-rise-system-binding-2611231700 --prompt-file ~/workspace/.pde/<folder>/EXECUTOR-PROMPT.md
mctcode() {
	local usage='mctcode [-a] [--model <id>] <team> <session> ["primer prompt"]'
	local what='mctgo --code: a tmux session on the team with Claude in Code Mode (CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1), without Remote Control, on $MIADI_CODE_MODE_MODEL (claude-fable-5-2) unless --model names another. It stays detached; -a attaches. Every other mctgo option works: a primer, --prompt-file, --mission.'
	case "${1:-}" in
		-h|--help) _mct_wrapper_help "$usage" "$what"; return 0 ;;
		"") _mct_wrapper_help "$usage" "$what" >&2; return 2 ;;
	esac
	mctgo --code "$@"
}

# mctsh [-d] <team> <session> — a shell alone on the team, attached: start the agent yourself.
mctsh() {
	local usage='mctsh [-d] <team> <session>'
	local what='A tmux session on the team with a shell alone, attached (-d stays here). The team is declared on the session, so an agent you start in it is on that team.'
	case "${1:-}" in
		-h|--help) _mct_wrapper_help "$usage" "$what"; return 0 ;;
		"") _mct_wrapper_help "$usage" "$what" >&2; return 2 ;;
	esac
	mct new --no-launch "$@"
}

# mctdraft — a session of its own to draft a mctgo line in: mctgo-<yyMMddHHmm>, attached, with
# `mctgo T` typed at its prompt and `-<yyMMddHHmm>` after the cursor, no Enter: write the team, a
# space, the session's name, and the minute is already its end (D9). The session gets its agent's
# id now, MIADI_DRAFT_SESSION_ID, which mct new passes as --session-id (D7). tide keeps the unsent
# line, parks and versions it, and types it back after a reboot (tide drafts list). Episode 548.
# mctdraft --code types `mctgo --code T` instead, so the line it drafts starts a Code Mode seat.
mctdraft() {
	local usage='mctdraft [--code]'
	local what='A tmux session of its own to draft a mctgo line in, mctgo-<yyMMddHHmm>, with `mctgo T` typed at its prompt and `-<yyMMddHHmm>` after the cursor, no Enter, attached. Write the team (8), a space and the name (t8-topic): mctgo T8 t8-topic-<yyMMddHHmm>. The session id of the agent it starts is chosen now (MIADI_DRAFT_SESSION_ID, given to claude --session-id by mct new). tide keeps the unsent line across a reboot (tide drafts list). A second call in the same minute returns to that session. --code types `mctgo --code T`: the seat starts in Code Mode on $MIADI_CODE_MODE_MODEL (mctcodedraft is the same).'
	local prefill='mctgo T'
	case "${1:-}" in
		-h|--help) _mct_wrapper_help "$usage" "$what"; return 0 ;;
		--code) prefill='mctgo --code T' ;;
	esac
	local minute name id suffix
	minute=$(tlid min 2>/dev/null) || minute=$(date +%y%m%d%H%M)
	[[ $minute =~ ^[0-9]{10}$ ]] || minute=$(date +%y%m%d%H%M)
	name="mctgo-$minute"
	if ! tmux has-session -t "=$name" 2>/dev/null; then
		id=$(cat /proc/sys/kernel/random/uuid)
		tmux new-session -d -s "$name" -e "MIADI_DRAFT_SESSION_ID=$id" || return
		suffix="-$minute"
		# Type once the shell shows its prompt: a login shell can take seconds (a banner, conda).
		( for _ in $(seq 120); do
			if tmux capture-pane -p -t "=$name:" 2>/dev/null | grep -v '^$' | tail -1 | grep -qE '[$#] ?$'; then
				tmux send-keys -t "=$name:" -l "$prefill$suffix"
				tmux send-keys -t "=$name:" -N "${#suffix}" Left
				break
			fi
			sleep 0.25
		done ) >/dev/null 2>&1 &
		disown 2>/dev/null
	fi
	if [ -n "${TMUX:-}" ]; then tmux switch-client -t "=$name"; else tmux attach -t "=$name"; fi
}

# mctcodedraft — mctdraft --code: the draft session with `mctgo --code T` typed, so the line
# written there starts a Code Mode seat on $MIADI_CODE_MODE_MODEL (claude-fable-5-2).
mctcodedraft() { mctdraft --code "$@"; }


alias cdmiadis="cd $MIADI_SRC/runtime/swarmclaw-miadi && ls -ltra"
alias okupdate="claude plugin update miadi-session-observability@miadi-orchestration-kit"


# Moved from /opt/binscripts/etc/bash_aliases_common on 2026-11-07 (jgwill/Miadi#691).
# miadi-session-issue plugin: the first prompt opens a GitHub issue in $MIADI_SESSION_ISSUE_REPO, each /exit comments on it (jgwill/miadi-orchestration-kit#89)
alias claudeissue="MIADI_LAUNCH_ALIAS=\${MIADI_LAUNCH_ALIAS:-claudeissue} MIADI_SESSION_ISSUE=1 claude "

#if MIACO_DEFAULT_ENGINE, export, otherwise default to claude
if [ -z "${MIACO_DEFAULT_ENGINE:-}" ]; then
    export MIACO_DEFAULT_ENGINE="claude"
fi

