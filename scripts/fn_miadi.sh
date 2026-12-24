

# this is meant to contains stuff that regards Miadi and are currently located into `/opt/binscripts/scripts/fn_*` whatever fuck they are, if they relate to miadi-factory we would change `/opt/binscripts/load.sh` to 'source $MIADI_SRC/scripts/fn_miadi.sh' and we might subdivide and have a functions folder organize really well etc....
# Also, there so much into `/opt/binscripts/etc/bash_env_common` regarding 'MIADI_*' export variable that we'll have to think one day to migrate in here... I'll want a new aliases  in `/opt/binscripts/etc/bash_aliases_common` when that happen 'vimiadienv' so that it edits and does what aliases such as 'vienv' and 'vialias' does....
#

# ── Moved from /opt/binscripts/etc/bash_aliases_common (2026-11-25) ─────────
# The factory's aliases, launchers and the exports they read. load.sh sources this file
# after bash_aliases_common, so these stay ahead of everything below that reads them.
# miaclaudeyolo loads the miadi-stateloom plugin: Mia's seat .mcp.json no longer carries stateloom.

alias cdgaia="cd $MIADI_INFRA_GAIA_DIR/linux_migration||cd /src/gaia/linux_migration||cd /workspace/repos/jgwill/gaia/linux_migration;ls -ltra;pwd"
alias cdeury="cd $MIADI_INFRA_EURY_DIR||cd /src/eury||cd /workspace/repos/jgwill/eury;ls -ltra;pwd"

alias amentimiaditunnel=". $binroot/scripts/tunnel_ssh_tunel.sh ubuntu@amenti.guillaumeisabelle.com 3333 3334"

# @miadi/plan-insight `register` bin, read by binscripts' plan-insight/*_plan_perspective_claude.sh
# (`node "${MIADI_PLAN_INSIGHT_BIN:-...}" register`). They run it with node, so it names a JavaScript
# file: first the one miadi-chronicle-server installs, since its /usr/bin/plan-insight-register is a
# shell wrapper that node cannot run (jgwill/miadi-orchestration-kit#284), then an npm copy on PATH,
# whose command is a link to the file, then this checkout's build. See jgwill/Miadi#392.
export MIADI_PLAN_INSIGHT_BIN=/usr/lib/miadi-chronicle-server/node_modules/@miadi/plan-insight/dist/bin.js
[ -f "$MIADI_PLAN_INSIGHT_BIN" ] || MIADI_PLAN_INSIGHT_BIN="$(command -v plan-insight-register 2>/dev/null || echo "$MIADI_SRC/packages/plan-insight/dist/bin.js")"

alias cdmiadi="cd $MIADI_SRC"
alias cdmiadireview="cdmiadi && cd packages/review-service"
alias cdmiadir=cdmiadireview
alias cdmiadiep120="cdmiadi && cd packages/ep120-factory-interface-analysis/app"
alias cdmiaw="cd $MIADI_MIA_WORKSPACE_ROOT"
alias cdmiadip="cdmiadi && cd packages && ls -ltra"

alias miadiorchestrationkitpluginupdate_miadi-session-observability="claude plugin update miadi-session-observability@miadi-orchestration-kit"

viewmiadipackages()
{ #cat /src/Miadi/packages/**/package.json|tr ',' ' ' |awk '/name/{print $2}'|tr '"' '`'
	cat $MIADI_SRC/packages/**/package.json|tr ',' ' ' |awk '/name/{print $2}'|tr '"' '`'
}

alias cdmiadipde="cd $MIADI_SRC/.pde;ls -ltra|tail -3"

alias cdmmiadi="cd /src/mmiadi"
alias tailmiadihooks="tail -f /src/logs-webhook-output.log"

alias tmiadi="tushell --env /home/jgi/.env.NarrativeGroup "
miadi_get_key_to_file()
{
	local _keyName="$1"
	local _format="$2"
	local _defaultFormat="json"
	if [ -z "$_format" ];then
		_format="$_defaultFormat"
	fi
	local _getKeyArgForJSON="--jkey"
	local _getKeyArgForMarkdown="--mkey"
	if [ "$_format" == "json" ];then
		_getKeyArg="$_getKeyArgForJSON"
	else
		_getKeyArg="$_getKeyArgForMarkdown"
	fi
	miadi get-memory $_getKeyArg "$_keyName" && \
		echo "Done." || \
		echo "Failed to get key $_keyName with the Tasty Mia's Tushell."
}

miadi_post_key_from_file()
{
	local _keyName="$1"
	#must be json file
	if [ -z "$_keyName" ];then
		echo "Usage: miadi_post_key_from_file <keyName>"
		return 1
	fi
	miadi post-memory --jkey "$_keyName" && \
		echo "Done." || \
		echo "Failed to post key $_keyName with the Tasty Mia's Tushell."
}

alias miadigk="miadi_get_key_to_file "
alias miadipk="miadi_post_key_from_file "

#Save all keys to file from a scan
miadi_get_keys_from_scan()
{
	local _pattern="$1"
	if [ -z "$_pattern" ];then
		echo "Usage: miadi_get_keys_from_scan <pattern>"
		return 1
	fi
	local _keyScanFile="miadi_keys_scan_$(tlid min).txt"
	miadi scan-keys --pattern "$_pattern" -S | tee "$_keyScanFile" && \
		echo -n "Keys scan saved to $_keyScanFile ... Processing... " && \
		for k in $(cat "$_keyScanFile");do
			
			if [ "$(echo $k|awk '{print $1}')" == "No" ];then
				echo "Exiting, no key found for pattern $_pattern"
				return 1
			fi
			miadi_get_key_to_file "$k" && \
				echo "Key $k saved to file" || \
				echo "Failed to save key $k to file"
		done || \
		echo "Failed to scan keys with the Tasty Mia's Tushell."


}

# STORIES
alias cdmultiverse_3act_2512012121="cd /src/Miadi-46/stories/multiverse_3act_2512012121/;tree"

alias vistorypath="vi /src/stories/storypath.txt && (cd /src/stories && git commit storypath.txt -m 'Updated storypath jgwill/Miadi#118' && git push )"

alias vcnarrative_stcmastery_MiadiEDAWebhook_list="cnarrative list --memory-path $TCC/STC-Miadi-EDA-Webhooks/STC-Miadi-EDA-Webhooks.coaia-narrative.jsonl"

alias cdmc="cd $MIADI_CHRONICLE_ROOT && ls -ltra"
alias cdmcs="cd $MIADI_CHRONICLE_ROOT/_staging_for_new_episodes && ls -ltra"
alias cdmiao="cd $MIADI_ORCHESTRATION_KIT_ROOT && ls -ltra"
#cd to the jgwill/medicine-wheel repo clone so that we are capable to get there as well as managing a fork
# if not defined MW_REPO_OWNER
if [ -z "$MW_REPO_OWNER" ];then
	export MW_REPO_OWNER="jgwill"
fi
#if not defined MW_REPO_NAME
if [ -z "$MW_REPO_NAME" ];then
	export MW_REPO_NAME="medicine-wheel"
fi
alias cdmwr="cd $MIADI_REPOS_ROOT/$MW_REPO_OWNER/$MW_REPO_NAME && ls -ltra"

alias cdmiadeb="cd $MIADI_ORCHESTRATION_KIT_ROOT/packages/miadi/deb && tree && echo 'Debian Miadi Installation Part of the Infrastructre Project' && echo '  Ref: jgwill/miadi-orchestration-kit#55'"

cdmcl() #analogical to 'cdless' we want to enter the chronicle folder using index
{
	local _index="$1"
	if [ -z "$_index" ];then
		_index=1
	fi
	local _index_string_size=$(echo -n "$_index" | wc -c)
	echo $_index_string_size

	#try to support using for example '063' which instead of changing directory to an index if number has only 1 character otherwise cd *063* so that we CD a specific episode
	if [ "$_index_string_size" == 1 ];then
		cd $MIADI_CHRONICLE_ROOT && \
		LSESS="$(ls -ltra|grep drw|awk '{print $9}'|grep '-'|tail -n $_index | head -1)" && \
		cd "$LSESS" && ls -ltra
	else # cd to episode with *<episode number>* which should take the first arg and add so that it gives sumething like : 'cd *063*'
		cd $MIADI_CHRONICLE_ROOT && \
		LSESS="$(ls -ltra|grep drw|awk '{print $9}'|grep '-'|grep "$_index"|tail -n 1)" && \
		cd "$LSESS" && ls -ltra
	fi
	
}

alias mpi="pit -e $MIADI_PI_EXTENSIONS_ROOT/miette-echo/index.ts -e /opt/binscripts/hooks/pi_hooks/event_capture.ts " #pi-coding-agent with Miette's echo

####################
# Relational Production Film Launchers
## @stckin FOR AGENTS, all that is bellow is not just for claude-code and should influence: pi-coding-agent extension development as well as hermes-agent plugin development. like `/workspace/repos/jgwill/miadi-orchestration-kit/pi/miadi-pi-network` (not just that one which has never produced something acceptable yet...), `$MIADI_SRC/runtime/hermes-plugins` (has given something interesting on mia@eury:/home/mia/.hermes but needs a lot of upgrades and probably migrating to something like /workspace/repos/jgwill/miadi-orchestration-kit/hermes/miadi-... one or many probably depending on which miadi-teams the agent is part of ...;  I guess that also what was started into '$MIADI_PLUGIN_SESSION_OBSERVABILITY' will influence other plugin/extension but 
export MIADI_MIA_COMPANION_PLUGIN_PATH="/workspace/repos/jgwill/miadi-orchestration-kit/claude/mia-episode-companion" #todo export with variable of the orchestration-kit ; TODO as well, it would probably installable like the miadi-session-observability
export MIADI_PLUGIN_SESSION_OBSERVABILITY="/workspace/repos/jgwill/miadi-orchestration-kit/claude/miadi-session-observability" #IMPORTANT: in mia@gaia the plugin is intalled and this is how each account on our firekeeper system should be configured not with that path that could be a fallback... ; should probably be changed to MIADI_PLUGIN_SESSION_OBSERVABILITY_CLAUDE as MIADI_PLUGIN_SESSION_OBSERVABILITY_PI=/opt/binscripts/hooks/pi_hooks/event_capture.ts
export MIADI_PLUGIN_SESSION_OBSERVABILITY_PI="$MIADI_INFRA_BINSCRIPTS_DIR/hooks/pi_hooks/event_capture.ts" #TODO migration into /workspace/repos/jgwill/miadi-orchestration-kit/pi/miadi-session-observability and creation of something that install it with "pi install jgwill/miadi-orchestration-kit/pi/miadi-session-observability or something like that it will need research...
# uses alias : 'claudeyolo' with --plugin-dir $MIADI_MIA_COMPANION_PLUGIN_PATH fucking nothing else
alias claudeyolomiacompanion='MIADI_LAUNCH_ALIAS=${MIADI_LAUNCH_ALIAS:-claudeyolomiacompanion} claudeyolo --plugin-dir $MIADI_MIA_COMPANION_PLUGIN_PATH'
export MIADI_MCP_CONFIG_DIR="$MIADI_SRC/etc" #TODO with "apt install miadi-*" that we are constructing in the `/workspace/repos/jgwill/miadi-orchestration-kit/packages/miadi/deb/` this should be envisionned to be installed.  Probably my feeling is as simple as we will have a miadi-voice-companion-plugin which kind of into `/workspace/repos/jgwill/miadi-orchestration-kit/claude/mia-episode-companion` that is already the case but how will that be organized will be the responsabilities of the adequate agent's team, for sure, we will require our agent to talk better than how prototyping into `$MIADI_SRC/app/voice` was created with question like: "How will that applicable into Talking Circle?","How will agents embody themselves and add an entry in the talking circle or into a kind of diary and the human will be capable to hear them?",... Ref: jgwill/miadi-orchestration-kit#48 ;  Ref: jgwill/miadi-orchestration-kit#55
export MIADI_MCP_CONFIG_VOICE="$MIADI_MCP_CONFIG_DIR/mcp-config-voice.json" #TODO migrate to the /opt/binscripts/etc/bash_env_common and eventually the "apt install"
export MIADI_MCP_CONFIG_MW_CHRONICLE="$MIADI_SRC/etc/mcp-config-mw-ilex.json"
export MIADI_MCP_CONFIG_INQUIRY_WEAVE="$MIADI_MCP_CONFIG_DIR/mcp-config-inquiry-weave.json" # chronicle episode verbs (relate episodes with the words why, reviews, mint, land) through the app at MIADI_API_URL. Ref: jgwill/Miadi#702
export MIADI_CHRONICLE_EPISODE_KIT_PLUGIN="$MIADI_ORCHESTRATION_KIT_ROOT/claude/miadi-chronicle-episode-kit" # the chronicle-episode skill, the mkdir guard, and the chronicle's three MCP servers (inquiry-weave, miadi-voice, medicine-wheel-miadi-chronicle) from npm. Ref: jgwill/miadi-orchestration-kit#64
export MIADI_MCP_CONFIG_HONCHO="$MIADI_MIA_WORK_DIR/.mcp.honcho.json" # TODO Would have to be though to move the config and the connection to such tool in relation to plugin and how it serves the stack (see `@medicine-wheel/honcho` that is supposed to be consumed by the jgwill/Miadi thru the workflow of at least ceremonies/talking circles.... and more which will be part of one of the plugin like: /workspace/repos/jgwill/miadi-orchestration-kit/claude/mia-episode-companion, /workspace/repos/jgwill/miadi-orchestration-kit/claude/miadi-storyweaver-orchestration-kit, /workspace/repos/jgwill/miadi-orchestration-kit/claude/miadi-session-observability, /workspace/repos/jgwill/miadi-orchestration-kit/claude/miadi-chronicle-episode-kit
export MIADI_CHRONICLE_PROD_EPISODE="2026-06-28-episode-103-film-preprod-report-phase-2" # TODO I am setting this variable instead of using it in 'claudeyoloep103' which basically is just an alias that implies access to a specific episode added to the workspace of claude but other agent as well in the future..
alias claudeyoloep103='MIADI_LAUNCH_ALIAS=${MIADI_LAUNCH_ALIAS:-claudeyoloep103} claudeyolo --mcp-config $MIADI_MCP_CONFIG_VOICE $MIADI_MCP_CONFIG_MW_CHRONICLE --add-dir $MIADI_CHRONICLE_ROOT/$MIADI_CHRONICLE_PROD_EPISODE'

# Which alias is for what, and the plugins each one loads: teams/launches.json in the orchestration kit, read by
# scripts/fn_miadi-launches.test.sh, which fails when an alias here and its line there differ (jgwill/Miadi#1267).
# claude/miette was retired from the kit (in reaction of opus-5.0): it had interesting components to force the use of a skill when the output does not uses persona with Glyph that we'll want to consider... The kit's git history holds it. The two aliases that loaded it keep their names.
# What a server agent needs: the chronicle, its three MCP servers, and the server skills.
alias claudeyolochronicle='MIADI_LAUNCH_ALIAS=${MIADI_LAUNCH_ALIAS:-claudeyolochronicle} claudeyolo --plugin-dir $MIADI_CHRONICLE_EPISODE_KIT_PLUGIN '
alias claudeyolochroniclemiette='MIADI_LAUNCH_ALIAS=${MIADI_LAUNCH_ALIAS:-claudeyolochroniclemiette} claudeyolochronicle'
# uses alias : 'claudeyolochronicle' with --plugin-dir $MIADI_MIA_COMPANION_PLUGIN_PATH
alias claudeyolochroniclemiacompanion='MIADI_LAUNCH_ALIAS=${MIADI_LAUNCH_ALIAS:-claudeyolochroniclemiacompanion} claudeyolochronicle --plugin-dir $MIADI_MIA_COMPANION_PLUGIN_PATH'
alias claudeyolochroniclehoncho='MIADI_LAUNCH_ALIAS=${MIADI_LAUNCH_ALIAS:-claudeyolochroniclehoncho} claudeyolochronicle --mcp-config ${MIADI_MCP_CONFIG_HONCHO}'
alias claudeyolochroniclehonchomiacompanion='MIADI_LAUNCH_ALIAS=${MIADI_LAUNCH_ALIAS:-claudeyolochroniclehonchomiacompanion} claudeyolochroniclehoncho --plugin-dir $MIADI_MIA_COMPANION_PLUGIN_PATH'
export MIADI_MIA_SEAT_MCP_CONFIG="$MIA_WORK_DIR/.mcp.json" # @stcgoal I am setting this as that variable because it contains many tools that Mia needs as part of the prototype to give her a seat and this could be considered as becoming many config included in the most relevant orchestration-kit plugin...
alias miaclaudeyolo='MIADI_LAUNCH_ALIAS=${MIADI_LAUNCH_ALIAS:-miaclaudeyolo} claudeyolo --mcp-config $MIADI_MIA_SEAT_MCP_CONFIG $MIADI_MCP_CONFIG_HONCHO --plugin-dir $MIADI_CHRONICLE_EPISODE_KIT_PLUGIN --plugin-dir $MIADI_ORCHESTRATION_KIT_ROOT/claude/miadi-stateloom'
#altenate name for miacompanion + yolo based on alias 'claudeyolochroniclehonchomiacompanion' not 'miaclaudeyolo' so dont fucking use 'miaclaudeyolo'
alias miacompanionyolo='MIADI_LAUNCH_ALIAS=${MIADI_LAUNCH_ALIAS:-claudeyolochroniclehonchomiacompanion} claudeyolochroniclehonchomiacompanion'
# Orpheus, the companion for music, in a conversation of an episode: the same stack as Mia's companion, its own
# plugin. tide opens it (tide companion open --conversation <folder> --seat orpheus).
# It speaks a turn and writes its diary with its own token, which the person who answers for it generates on
# /me/agents and keeps in ~/.miadi/companion/orpheus.token (mode 600). Without the file it does neither.
export MIADI_ORPHEUS_COMPANION_PLUGIN_PATH="${MIADI_ORCHESTRATION_KIT_ROOT:-/workspace/repos/jgwill/miadi-orchestration-kit}/claude/orpheus-companion"
alias orpheuscompanionyolo='MIADI_SEAT_TOKEN="$(cat "$HOME/.miadi/companion/orpheus.token" 2>/dev/null)" MIADI_LAUNCH_ALIAS=${MIADI_LAUNCH_ALIAS:-orpheuscompanionyolo} claudeyolochroniclehoncho --plugin-dir $MIADI_ORPHEUS_COMPANION_PLUGIN_PATH'
# Miette's plan insight seat (jgwill/miadi-orchestration-kit claude/miette-plan-insight). The plugin's
# opener starts a seat with this launcher. It relies on the plugin installed at user scope (0.1.1), so
# it passes no --plugin-dir and a seat loads the plugin once.
export MIADI_MIETTE_PLAN_INSIGHT_PLUGIN_PATH="${MIADI_MIETTE_PLAN_INSIGHT_PLUGIN_PATH:-/workspace/repos/jgwill/miadi-orchestration-kit/claude/miette-plan-insight}"
alias claudemietteinsight='MIADI_LAUNCH_ALIAS=${MIADI_LAUNCH_ALIAS:-claudemietteinsight} claudeyolochroniclehoncho'

## Mino's MightyEagle aliases
alias cdminoceremonydir="cd $MIADI_MINO_UUID_CEREMONIES_DIR || echo 'Failed to cd to $MIADI_MINO_UUID_CEREMONIES_DIR, are you on gaia... contribute to addressing the question on relating this machine ($HOSTNAME) and gaia by filling an issue in jgwill/gaia knowing that it will steer Mino-Bimaadizi-Daa for triage of your issue and potentially delegate that work to another agent for the work to advance so make sure to supply adequate means to reach you....'"

#
alias miadi-review-download-all='python "${MIADI_DOTAGENTS_ROOT:-$HOME/.agents}/skills/miadi-review/scripts/miadi_review.py" download-all'

alias csmiadi="cdmiadi" #alias so my mistake does what I want ;)

alias cdsw="cd /srv/miadi/screenwalks && ls -ltra"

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


# The --plugin-dir words of the kit plugins named, in order. A name given twice, and a folder with no plugin
# manifest, load nothing in Claude Code, so they are left out. The words are written when this file is
# sourced: tide reads an alias as plain words to find which one launched a seat.
_miadi_kit_plugin_dirs() { # <plugin folder name>...
	local _name _dirs=" "
	for _name in "$@"; do
		local _dir="$MIADI_ORCHESTRATION_KIT_ROOT/claude/$_name"
		[ -f "$_dir/.claude-plugin/plugin.json" ] || continue
		case "$_dirs" in *" $_dir "*) continue ;; esac
		_dirs="$_dirs--plugin-dir $_dir "
	done
	_dirs="${_dirs# }"
	printf '%s' "${_dirs% }" # no space at the end: bash would expand the next word typed as an alias
}

# @stcgoal An agent within the miadi-factory that is capable to deal with choosing which orchestration kit each team needs or if we dont know when starting the session, there could be handling of exiting and resuming with adequate kit; there would also be part of the process to see in cases a session will be forked for pivoting in other directions or simply to work in parallel to grow the same tree how plugins could be added by that agent responsible of forking... I will look at that with agents but if you read this and no work was done for helping that, we shall...
# To prepare for it, teams/launches.json in the kit holds each launch as data: its name, its plugins, what it is for.
#
# The team launch: the server plugin, then every plugin a team works with. miadi-storyweaver-orchestration-kit
# left this list on 2026-12-22: its folder has no manifest, so it loaded nothing (jgwill/Miadi#1267).
alias miadiclaudeallplugins2="claudeyolochronicle $(_miadi_kit_plugin_dirs miadi-stateloom miadi-witness mia-episode-companion miadi-deepdiver miadi-operator-desk ava-companion)" #TODO Migrate all alias such as this one into /opt/binscripts/scripts/fn_llm.sh
# The first list (miadicp, miadia) held four of them. Nothing started with it in the two weeks before 2026-12-22.
alias miadiclaudeallplugins=miadiclaudeallplugins2
alias miadicp=miadiclaudeallplugins
alias miadia=miadicp
alias miadicp2=miadiclaudeallplugins2
alias miadia2=miadicp2

# ── Sessions on a team: mct (@miadi/chronicle-tui), guide at /docs/miadi-agent/teams ──
# mct new starts its agent with MIADI_TEAM_LAUNCH: Claude with every plugin, as miadia2 has them.
export MIADI_TEAM_LAUNCH="${MIADI_TEAM_LAUNCH:-miadia2}"
# What a person may choose from in the browser's N and the cockpit's New session, after that one.
export MIADI_TEAM_LAUNCHES="${MIADI_TEAM_LAUNCHES:-claudeyolochronicle,claude}"

# The models a session may start on are teams/models.json in the orchestration kit, read at each use by
# mct and the cockpit (jgwill/Miadi#1338): add a line there, commit and push, and every list offers it.
# MIADI_CODE_MODE_MODELS (a comma list) and MIADI_CODE_MODE_MODEL (the default) still replace it for one
# account.

# The wrappers' help: what they do, the Code Mode wrappers, then every team in a line or two (mct list).
_mct_wrapper_help() {  # <usage> <what it does>
	printf 'usage: %s\n\n%s\n\nEvery option of `mct new` works here too: mct --help.\n\n' "$1" "$2"
	printf '%s\n' \
		'Code Mode (CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1, without Remote Control, jgwill/Miadi#1081):' \
		'  mctgocm    = mctgocodemode    [-a] [--model <id>] <team> <session> ["primer"]  a Code Mode seat, detached (mctgo --code)' \
		'  mctshcm    = mctshcodemode    [-d] [--model <id>] <team> <session>             a shell in Code Mode on the model: start claude yourself' \
		'  mctdraftcm = mctdraftcodemode [--model <id>]                                   a draft line that starts a Code Mode seat (mctdraft --code)' \
		"Without --model, a terminal asks for the model, from teams/models.json in the kit less what this account cannot" \
		"run (mct models: tide's plan, and Claude Code's usage credits). Enter takes the first model left, or" \
		"MIADI_CODE_MODE_MODEL. Any id or alias is taken; an agent or a script is not asked." \
		"A model the account cannot run, given with --model or typed, starts the seat on the account's default, with a note." \
		''
	mct models 2>/dev/null && printf '\n'
	mct list
}

# _mct_pick_model — the model a Code Mode seat starts on, on stdout (jgwill/Miadi#1326). The choices are the kit's
# teams/models.json less the models this account cannot run, as `mct models` reads them (tide's store of the
# account's plan, and Claude Code's usage credits: on a Pro plan that cannot pay with credits, Fable is left
# out). At a terminal it asks: Enter, or no answer in 20 seconds (tide running a judged draft), keeps the
# default, $MIADI_CODE_MODE_MODEL when the account can run it, else the first choice; a number picks from the
# choices; any other word is the id or alias itself. Without a terminal, the default.
_mct_pick_model() {
	local default="${MIADI_CODE_MODE_MODEL:-opus}" offered="" note="" key value answer m i=1
	local -a models=()
	offered="${MIADI_CODE_MODE_MODELS:-$default}"
	# Without mct, or with one older than 0.29.0, nothing prints here: opus, Claude Code's latest Opus, is the choice.
	while IFS='=' read -r key value; do
		case "$key" in
			default) [ -n "$value" ] && default="$value" ;;
			offered) [ -n "$value" ] && offered="$value" ;;
			note) note="$value" ;;
		esac
	done < <(command -v mct >/dev/null 2>&1 && mct models --shell 2>/dev/null)
	IFS=, read -r -a models <<< "$offered"
	if [ ! -t 0 ] || [ ! -t 2 ]; then printf '%s\n' "$default"; return 0; fi
	printf 'Model for the Code Mode seat:\n' >&2
	for m in "${models[@]}"; do printf '  %d) %s\n' "$i" "$m" >&2; i=$((i + 1)); done
	[ -n "$note" ] && printf '%s\n' "$note" >&2
	read -r -t 20 -p "Number, model id or alias [$default]: " answer || printf '\n' >&2
	answer="${answer//[[:space:]]/}"
	if [ -z "$answer" ]; then answer="$default"
	elif [[ $answer =~ ^[0-9]+$ ]]; then
		if (( answer < 1 || answer > ${#models[@]} )); then printf 'No model %s in the list.\n' "$answer" >&2; return 2; fi
		answer="${models[answer - 1]}"
	fi
	printf '%s\n' "$answer"
}

# _mct_has_model <words> — whether the words name --model.
_mct_has_model() { local word; for word in "$@"; do [ "$word" = --model ] && return 0; done; return 1; }

# mctgo [-a] [--code] [--fable] [--model <id>] [--mission <prompt>.v<N> --authorized-by <who>] <team> <session> ["primer prompt"]
# For the road: a tmux session on the team with Claude in it, named after the session and open
# to Remote Control so the Claude app on the phone can take it, the primer pasted once Claude is
# ready, or a prepared miadi-run mission. It stays detached; -a attaches.
#   mctgo T1 t1-tide-url-return-261021 "Read app/tide/AGENTS.md, then wait for me."
#   mctgo -a --mission miadiRun-2610211800-t1-x.v2 --authorized-by Guillaume T1 t1-x-261021
# --code starts the seat in Code Mode (CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1), which runs without
# Remote Control (jgwill/Miadi#1081), on the model --model names, else the one a terminal is asked
# for (_mct_pick_model). --fable is --model fable, the latest Fable. Both take no value, so tide still
# reads the team and the session from a draft's first words.
#   mctgo --code --model opus T8 t8-pde-ceremony-2611231700 "Read rispecs/pde/07-pde-ceremony-in-circle.rispec.md, then wait for me."
mctgo() {
	local usage='mctgo [-a] [--code] [--fable] [--model <id>] [--mission <prompt>.v<N> --authorized-by <who>] <team> <session> ["primer prompt"]'
	local what='A tmux session on the team with Claude in it ($MIADI_TEAM_LAUNCH), named after the session and open to Remote Control, so the Claude app on a phone can take it. A primer is pasted once Claude is ready; a mission miadi-run prepared starts it instead, and miadi-run given records the seat. It stays detached; -a attaches. --model <id> starts it on that model. --code starts it in Code Mode, without Remote Control, on --model, else the model a terminal is asked for. --fable is --model fable, the latest Fable.'
	case "${1:-}" in
		-h|--help) _mct_wrapper_help "$usage" "$what"; return 0 ;;
		"") _mct_wrapper_help "$usage" "$what" >&2; return 2 ;;
	esac
	local code=0 fable=0 word model
	local -a rest=()
	for word in "$@"; do
		case "$word" in
			--code) code=1 ;;
			--fable) fable=1 ;;
			*) rest+=("$word") ;;
		esac
	done
	if ! _mct_has_model "${rest[@]}"; then
		if (( fable )); then rest=(--model fable "${rest[@]}")
		elif (( code )); then model=$(_mct_pick_model) || return; rest=(--model "$model" "${rest[@]}")
		fi
	fi
	if (( code )); then
		mct new -d --no-remote --env CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 "${rest[@]}"
	else
		mct new --remote -d "${rest[@]}"
	fi
}

# mctgocodemode [-a] [--model <id>] <team> <session> ["primer prompt"] — mctgo --code: a Code Mode
# seat on the team, detached. Aliases mctgocm and mctcode.
#   mctgocm T8 t8-rise-system-binding-2611231700 --prompt-file ~/workspace/.pde/<folder>/EXECUTOR-PROMPT.md
mctgocodemode() {
	local usage='mctgocodemode [-a] [--model <id>] <team> <session> ["primer prompt"]   (mctgocm, mctcode)'
	local what='mctgo --code: a tmux session on the team with Claude in Code Mode (CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1), without Remote Control, on the model --model names, else the one a terminal is asked for. It stays detached; -a attaches. Every other mctgo option works: a primer, --prompt-file, --mission, --cwd.'
	case "${1:-}" in
		-h|--help) _mct_wrapper_help "$usage" "$what"; return 0 ;;
		"") _mct_wrapper_help "$usage" "$what" >&2; return 2 ;;
	esac
	mctgo --code "$@"
}
alias mctgocm=mctgocodemode
alias mctcode=mctgocodemode

# mctsh [-d] <team> <session> — a shell alone on the team, attached: start the agent yourself.
mctsh() {
	local usage='mctsh [-d] <team> <session>'
	local what='A tmux session on the team with a shell alone, attached (-d stays here). The team is declared on the session, so an agent you start in it is on that team. mctshcodemode (mctshcm) is the same shell in Code Mode on a model.'
	case "${1:-}" in
		-h|--help) _mct_wrapper_help "$usage" "$what"; return 0 ;;
		"") _mct_wrapper_help "$usage" "$what" >&2; return 2 ;;
	esac
	mct new --no-launch "$@"
}

# mctshcodemode [-d] [--model <id>] <team> <session> — mctsh in Code Mode: the shell has
# CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 and ANTHROPIC_MODEL=<model> exported (mct 0.28.0), so the
# claude started in it runs in Code Mode on that model. Alias mctshcm.
mctshcodemode() {
	local usage='mctshcodemode [-d] [--model <id>] <team> <session>   (mctshcm)'
	local what='mctsh in Code Mode: a tmux session on the team with a shell alone, attached (-d stays here), with CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 and ANTHROPIC_MODEL=<model> exported in it, the model --model names, else the one a terminal is asked for. The claude you start there runs in Code Mode on that model, unless its own --model says otherwise. Start it without --remote-control: Code Mode does not start with it.'
	case "${1:-}" in
		-h|--help) _mct_wrapper_help "$usage" "$what"; return 0 ;;
		"") _mct_wrapper_help "$usage" "$what" >&2; return 2 ;;
	esac
	local model="" next=0 word
	local -a rest=()
	for word in "$@"; do
		if (( next )); then model="$word"; next=0; continue; fi
		case "$word" in
			--model) next=1 ;;
			*) rest+=("$word") ;;
		esac
	done
	[ -n "$model" ] || model=$(_mct_pick_model) || return
	mct new --no-launch --env CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 --env "ANTHROPIC_MODEL=$model" "${rest[@]}"
}
alias mctshcm=mctshcodemode

# tide asks an interactive bash inside tmux for its unsent line (jgwill/Miadi#1319). A login shell has this
# from /etc/profile.d/miadi-tide-line.sh (package miadi-tide); a shell that is not one gets it here.
for __tide_shell in /usr/share/miadi-tide/shell/line.bash "${MIADI_SRC:-/a/src/Miadi}/runtime/tide-runtime/tide_runtime/shell/line.bash"; do
	[ -r "$__tide_shell" ] && { . "$__tide_shell"; break; }
done
unset __tide_shell

# mctdraft [--code] [--model <id>] — a session of its own to draft a mctgo line in:
# mctgo-<yyMMddHHmm>, attached, with `mctgo T` typed at its prompt and `-<yyMMddHHmm>` after the
# cursor, no Enter: write the team, a space, the session's name, and the minute is already its end
# (D9). The session gets its agent's id now, MIADI_DRAFT_SESSION_ID, which mct new passes as
# --session-id (D7). tide keeps the unsent line, parks and versions it, and types it back after a
# reboot (tide drafts list). Episode 548.
# --code types `mctgo --code T`, so the line starts a Code Mode seat, and `--model <id>` after the
# minute: the model --model names, else the one asked for now. The model stays in the line, the
# last word, to change before Enter (Ctrl-E, Ctrl-W). --model alone types it for a seat that is not
# in Code Mode. tide reads the team and the session past both options.
mctdraft() {
	local usage='mctdraft [--code] [--model <id>]   (mctdraftcodemode, mctdraftcm: mctdraft --code)'
	local what='A tmux session of its own to draft a mctgo line in, mctgo-<yyMMddHHmm>, with `mctgo T` typed at its prompt and `-<yyMMddHHmm>` after the cursor, no Enter, attached. Write the team (8), a space and the name (t8-topic): mctgo T8 t8-topic-<yyMMddHHmm>. The session id of the agent it starts is chosen now (MIADI_DRAFT_SESSION_ID, given to claude --session-id by mct new). tide keeps the unsent line across a reboot (tide drafts list). A second call in the same minute returns to that session. --code types `mctgo --code T` and ends the line with `--model <id>`: the model --model names, else the one a terminal is asked for, left as the last word to change before Enter (Ctrl-E, Ctrl-W). --model alone puts the model in a line that starts a seat outside Code Mode.'
	local code=0 model="" next=0 word
	for word in "$@"; do
		if (( next )); then model="$word"; next=0; continue; fi
		case "$word" in
			-h|--help) _mct_wrapper_help "$usage" "$what"; return 0 ;;
			--code) code=1 ;;
			--model) next=1 ;;
			*) printf 'mctdraft: %s is not an option of mctdraft.\n\n' "$word" >&2; _mct_wrapper_help "$usage" "$what" >&2; return 2 ;;
		esac
	done
	(( next )) && { printf 'mctdraft: --model takes a model id or alias.\n' >&2; return 2; }
	local minute name id prefill suffix
	minute=$(tlid min 2>/dev/null) || minute=$(date +%y%m%d%H%M)
	[[ $minute =~ ^[0-9]{10}$ ]] || minute=$(date +%y%m%d%H%M)
	name="mctgo-$minute"
	if ! tmux has-session -t "=$name" 2>/dev/null; then
		if (( code )) && [ -z "$model" ]; then model=$(_mct_pick_model) || return; fi
		prefill='mctgo T'
		(( code )) && prefill='mctgo --code T'
		suffix="-$minute${model:+ --model $model}"
		id=$(cat /proc/sys/kernel/random/uuid)
		tmux new-session -d -s "$name" -e "MIADI_DRAFT_SESSION_ID=$id" || return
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

# mctdraftcodemode [--model <id>] — mctdraft --code: the draft session with
# `mctgo --code T<cursor>-<minute> --model <id>` typed. Aliases mctdraftcm and mctcodedraft.
mctdraftcodemode() { mctdraft --code "$@"; }
alias mctdraftcm=mctdraftcodemode
alias mctcodedraft=mctdraftcodemode


alias cdmiadis="cd $MIADI_SRC/runtime/swarmclaw-miadi && ls -ltra"
alias okupdate="claude plugin update miadi-session-observability@miadi-orchestration-kit"


# Moved from /opt/binscripts/etc/bash_aliases_common on 2026-11-07 (jgwill/Miadi#691).
# miadi-session-issue plugin: the first prompt opens a GitHub issue in $MIADI_SESSION_ISSUE_REPO, each /exit comments on it (jgwill/miadi-orchestration-kit#89)
alias claudeissue="MIADI_LAUNCH_ALIAS=\${MIADI_LAUNCH_ALIAS:-claudeissue} MIADI_SESSION_ISSUE=1 claude "

#if MIACO_DEFAULT_ENGINE, export, otherwise default to claude
if [ -z "${MIACO_DEFAULT_ENGINE:-}" ]; then
    export MIACO_DEFAULT_ENGINE="claude"
fi

