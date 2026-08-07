#!/bin/bash


export GEMINI_SYSTEM_MD=/etc/claude-code/CLAUDE.md #@stcgoal We have the same system wide bootstrap for all agents except copilot-cli (Microsoft is always last to comply to what user's truely need ;) hahahah)

_GEMINI_ALLOWED_TOOLS="coaia_tash coaia_fetch coaia_fuse_trace_create coaia_fuse_add_observation coaia_fuse_trace_view coaia_fuse_traces_session_view coaia_fuse_prompts_list coaia_fuse_prompts_get coaia_fuse_datasets_list coaia_fuse_datasets_get coaia_fuse_score_configs_list coaia_fuse_score_configs_get coaia_fuse_comments_list coaia_fuse_comments_get coaia_fuse_comments_create ls pwd miadi_get_memory miadi_store_memory miadi_scan_keys start_chrome_and_connect" #--allowed-tools (we will use that with claude also, we would build something that any llms (claude,gemini,copilot) when running can run these tools (ex. command to also allow: ls, pwd, cd, cat,...) which are non-destructive

export GEMINII_DEFAULT_MODEL="gemini-3-flash-preview"
_GEMINII_DEFAULT_MODEL_set()
{
        #set and export globally so we have a new model setup.  Support short names like "pro" -> "gemini-2.5-pro"
        local _m="$1"
        if [ "$_m" == "" ];then echo "Usage: _GEMINII_DEFAULT_MODEL_set <model>";return;fi
        if [ "$_m" == "flash" ];then _m="gemini-3-flash-preview";fi
        if [ "$_m" == "pro" ];then _m="gemini-3-pro-preview";fi
        if [ "$_m" == "ultra" ];then _m="gemini-2.5-ultra";fi
	#alternative direct names : gemini-3-pro-preview,gemini-2.5-flash,gemini-2.5-pro,gemini-2.5-ultra,gemini-3-flash-preview
        if [ "$_m" == "gemini-2.5-flash" ] || [ "$_m" == "gemini-2.5-pro" ] || [ "$_m" == "gemini-2.5-ultra" ] || [ "$_m" == "gemini-3-pro-preview" ] || [ "$_m" == "gemini-3-flash-preview" ];then
                export GEMINII_DEFAULT_MODEL="$_m"
                echo "GEMINII_DEFAULT_MODEL set to $_m"
        else
                echo "Model $_m not recognized. Supported models: flash, pro, ultra, gemini-2.5-flash, gemini-2.5-pro, gemini-2.5-ultra,gemini-3-pro-preview,gemini-3-flash-preview"
        fi
}

__geminibootstrap() #simply launch gemini with always having folders we want (system
{
	gemini  "$@" --include-directories /etc/claude-code
}
alias geminin=__geminibootstrap

geminii()
{
        #@ 'gemini [options] -i "prompt"' - updated to use -i for interactive mode at the end
        if [ "$1" == "" ];then echo "Usage: geminii <prompt>";return;fi
        local _prompt="$1"

        shift

        gemini --model "$GEMINII_DEFAULT_MODEL" "$@" --include-directories /etc/claude-code -i "$_prompt"
}

geminiiyolo()
{
	geminii "$@" --yolo
}

#geminicli (same as geminii but without the --prompt-interactive which will make it run in the CLI without interacting
geminicli()
{
	#@ 'gemini [options] -p "prompt"' - uses -p for non-interactive mode at the end
	if [ "$1" == "" ];then echo "Usage: geminicli <prompt>";return;fi
	local _prompt="$1"

	shift

	gemini --model "$GEMINII_DEFAULT_MODEL" "$@" --include-directories /etc/claude-code -p "$_prompt"
}
#geminicliyolo
geminicliyolo()
{
	geminicli "$@" --yolo
}

WHAT_IS_NEW_PROMPT="git log and study the differences between now and where we were 4-5 weeks (Max 20 commits) ago and create/update WHAT_IS_NEW.md then git add JUST THAT FILE and commit/push it. Obviously that should be something amazing of what is new in this special repo about the project so you might have to learn about it a little before you do it impulsively without analyzing"
whatisnew_geminicliyolo() 
{
	geminicliyolo "$WHAT_IS_NEW_PROMPT" 
}



_geminii_build_dirs()
{
        local _dirs=""
        for d in "$@";do
                if [ -d "$d" ];then
                        if [ "$_dirs" == "" ];then
                                _dirs="$d"
                        else
                                _dirs="$_dirs,$d"
                        fi
                fi
        done
        echo "$_dirs"
}

geminiid()
{
        #use geminii with '--include-directories <dir1>,<dir2>' comma-separated
        if [ "$1" == "" ];then echo "Usage: geminiid <prompt> <dir1> <dir2> ...";return;fi
        local _prompt="$1"
        shift
        local _dirs=$(_geminii_build_dirs "$@")
        if [ "$_dirs" == "" ];then echo "Usage: geminiid <prompt> <dir1> <dir2> ...";return;fi
        geminii "$_prompt" --include-directories "$_dirs"
}    

geminiidyolo()
{
        #use geminii with '--include-directories <dir1>,<dir2>' comma-separated
        if [ "$1" == "" ];then echo "Usage: geminiidyolo <prompt> <dir1> <dir2> ...";return;fi
        local _prompt="$1"
        shift
        local _dirs=$(_geminii_build_dirs "$@")
        if [ "$_dirs" == "" ];then echo "Usage: geminiidyolo <prompt> <dir1> <dir2> ...";return;fi
        geminii "$_prompt" --include-directories "$_dirs" --yolo
}

geminiresumelatest()
{
	gemini --resume latest --model "$GEMINII_DEFAULT_MODEL" --include-directories /etc/claude-code
}


export SESSION_ID_PREFIX="session_id_"
export SESSION_ROOT_DIR="/src/_sessiondata"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Threeway Event Hub Webhook Functions
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

# Call the Threeway Event Hub webhook with JSON payload
# Usage: _threeway_eh_call_webhook <endpoint> <json_payload>
# Environment: THREEWAY_EH_API_URL, MIADI_API_TOKEN_READER
_threeway_eh_call_webhook() {
    local _endpoint="$1"
    local _payload="$2"
    
    if [ -z "$THREEWAY_EH_API_URL" ]; then
        echo "Warning: THREEWAY_EH_API_URL not set, skipping webhook call" >&2
        return 1
    fi
    if [ -z "$MIADI_API_TOKEN_READER" ]; then
        echo "Warning: MIADI_API_TOKEN_READER not set, skipping webhook call" >&2
        return 1
    fi
    
    local _url="${THREEWAY_EH_API_URL}${_endpoint}"
    
    curl -s -X POST "$_url" \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $MIADI_API_TOKEN_READER" \
        -d "$_payload" 2>/dev/null || {
        echo "Warning: Webhook call to $_url failed" >&2
        return 1
    }
}

# Send a newsession event to the event hub
# Usage: _threeway_eh_newsession <session_id> <namespace> <prompt> <mcp_configs_json> <add_dirs_json> <executed_in> <launcher_path> <session_dir>
_threeway_eh_newsession() {
    local _session_id="$1"
    local _namespace="$2"
    local _prompt="$3"
    local _mcp_configs_json="$4"
    local _add_dirs_json="$5"
    local _executed_in="$6"
    local _launcher_path="$7"
    local _session_dir="$8"
    local _created_at=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
    
    # Escape prompt for JSON (handle quotes and newlines)
    local _prompt_escaped=$(echo -n "$_prompt" | jq -aRs . | sed 's/^"//;s/"$//' | head -c 500)
    
    local _payload=$(cat <<EOF
{
  "event": "new_session",
  "session_id": "$_session_id",
  "namespace": "$_namespace",
  "prompt": "$_prompt_escaped",
  "mcp_configs": $_mcp_configs_json,
  "add_dirs": $_add_dirs_json,
  "executed_in_folder": "$_executed_in",
  "created_at": "$_created_at",
  "launcher_path": "$_launcher_path",
  "session_dir": "$_session_dir"
}
EOF
)
    
    _threeway_eh_call_webhook "/api/session/newsession" "$_payload"
}

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
playnarrativebeats()
{
	local _session_id="$1"
	if [ "$_session_id" == ""];then
		cdlsess #getting to our latest session_id aliase
	else
		cd $SESSION_DATA_ROOT 
	fi 

	if [ -e "../scripts/manual_watch_tool_input.sh" ];then #we are in a session directory
		. ../scripts/manual_watch_tool_input.sh --read --trace
	fi
}


newsessionuuid() {
#	echo "debug...$(tlid min)."
    local _namespace=""
    local _claude_prompt="<prompt>" # Default prompt
    local _mcp_configs_array=()     # Use array to store multiple paths
    local _add_dirs_array=()        # Use array to store multiple paths
    local _uuid=""

    local _args=("$@") # Copy all arguments to an array to allow easier manipulation
    local i=0

    # First, try to extract namespace if it's not a flag
    if [[ ${#_args[@]} -gt 0 && "${_args[0]}" != "--"* ]]; then
        _namespace="${_args[0]}"
        i=1 # Start parsing flags from the second argument
    fi

    # Parse flags
    while [[ $i -lt ${#_args[@]} ]]; do
        local arg="${_args[$i]}"
        case "$arg" in
            --prompt)
                if [[ $((i+1)) -ge ${#_args[@]} ]]; then
                    echo "Error: --prompt requires an argument."
                    _print_newsessionuuid_usage
                    return 1
                fi
                _claude_prompt="${_args[$((i+1))]}"
                i=$((i+2))
                ;;
            --mcp)
                i=$((i+1))
                while [[ $i -lt ${#_args[@]} && "${_args[$i]}" != "--"* ]]; do
                    _mcp_configs_array+=("${_args[$i]}")
                    i=$((i+1))
                done
                ;;
            --add-dir)
                i=$((i+1))
                while [[ $i -lt ${#_args[@]} && "${_args[$i]}" != "--"* ]]; do
                    _add_dirs_array+=("${_args[$i]}")
                    i=$((i+1))
                done
                ;;
            --uuid)
                if [[ $((i+1)) -ge ${#_args[@]} ]]; then
                    echo "Error: --uuid requires an argument."
                    _print_newsessionuuid_usage
                    return 1
                fi
                _uuid="${_args[$((i+1))]}"
                i=$((i+2))
                ;;
            --help)
                _print_newsessionuuid_usage
                return 0
                ;;
            *)
                if [[ -z "$_namespace" ]]; then # If namespace wasn't the first arg, try to set it now
                    _namespace="$arg"
                    i=$((i+1))
                else
                    echo "Error: Unknown argument or misplaced namespace: $arg"
                    _print_newsessionuuid_usage
                    return 1
                fi
                ;;
        esac
    done

    # Check if namespace is provided after all parsing
    if [ -z "$_namespace" ]; then
        _print_newsessionuuid_usage
        return 1
    fi

    local _varname="$SESSION_ID_PREFIX""_""$_namespace""_""$(date +%y%m%d%H%M)"
    # we need to safe name for variable (no dashes, no spaces)
    _varname=$(echo "$_varname" | sed 's/[^a-zA-Z0-9_]/_/g')
    local _session_id
    if [ -n "$_uuid" ]; then
        _session_id="$_uuid"
    else
        _session_id=$(uuidgen)
    fi
    local _session_dir="$SESSION_ROOT_DIR/$_session_id"
    mkdir -p "$_session_dir"
    local _session_metadata_file="$_session_dir/jsession_metadata.json"
    #capture some metadata
    local _executed_in_folder="$(pwd)"
    echo "{" > "$_session_metadata_file"
    echo "  \"namespace\": \"$_namespace\"," >> "$_session_metadata_file"
    echo "  \"session_id\": \"$_session_id\"," >> "$_session_metadata_file"
    echo "  \"created_at\": \"$(date -u +"%Y-%m-%dT%H:%M:%SZ")\"," >> "$_session_metadata_file"
    echo "  \"executed_in_folder\": \"$_executed_in_folder\"" >> "$_session_metadata_file"
    echo "}" >> "$_session_metadata_file"
    local _session_bash_func_aliases_script="$_session_dir/session_bash_func_aliases.sh"
    echo "#!/bin/bash" > "$_session_bash_func_aliases_script"
    echo "# Bash function aliases for session $_session_id in namespace $_namespace" >> "$_session_bash_func_aliases_script"
    echo "alias cd_exec_folder=\"cd '$_executed_in_folder' && ls -ltra\" " >> "$_session_bash_func_aliases_script"

    local _session_launcher="LAUNCH__${_varname}.sh"
    local _session_mcp_config_var_name="$_varname""__MCP_CONFIG"
    local _session_add_dir_var_name="$_varname""__ADD_DIR"

    echo "  ">>_env.sh #add a blank line
    echo "# Namespace: $_namespace ">>_env.sh #add a header for making sections out of it.
    echo "$_varname=$_session_id"|tee -a _env.sh
    #add an alias to navigate to the session folder
    echo "alias cd$_namespace""=\"cd $SESSION_ROOT_DIR/$_session_id && ls -ltra && . session_bash_func_aliases.sh&>/dev/null\" ">>_env.sh
    #nav to session root/plans if exist,list and ask which file to open
    echo "alias cdPlans$_namespace""='cd $SESSION_ROOT_DIR/$_session_id/plans 2>/dev/null || echo \"No plans directory found.\"; ls -ltra; echo \"Enter plan filename to open:\"; read planfile; if [ -f \"\$planfile\" ]; then nano \"\$planfile\"; else echo \"File does not exist.\"; fi' ">>_env.sh
    #playnarrativebeats
    echo " alias playnarrativebeats_$_namespace=""='playnarrativebeats $_session_id'" >>_env.sh


    # Use values from flags or defaults
    local _mcp_configs_value_str
    if [ ${#_mcp_configs_array[@]} -eq 0 ]; then
        _mcp_configs_value_str="/src/.mcp.coaiapy.env.aetherial.json"
    else
        _mcp_configs_value_str="${_mcp_configs_array[*]}"
    fi

    local _add_dirs_value_str
    if [ ${#_add_dirs_array[@]} -eq 0 ]; then
        _add_dirs_value_str="$_session_dir"
    else
        _add_dirs_value_str="${_add_dirs_array[*]}"
    fi

    echo "$_session_mcp_config_var_name=\"$_mcp_configs_value_str\"">>_env.sh
    echo "$_session_add_dir_var_name=\"$_add_dirs_value_str\"">>_env.sh

    # we want a "claude --resume $<session> --mcp-config ... --add-dir alias into the _env.sh
    local claude_command_line_resume="claude --mcp-config \$$_session_mcp_config_var_name --add-dir \$$_session_add_dir_var_name --resume \$$_varname"
    echo "alias resume_$_namespace""=\"$claude_command_line_resume\" ">>_env.sh
    local claude_command_line_fork="claude --mcp-config \$$_session_mcp_config_var_name --add-dir \$$_session_add_dir_var_name --resume \$$_varname --fork-session" 
    echo "alias fork_$_namespace""=\"$claude_command_line_fork\" ">>_env.sh
   



    echo "  ">>_env.sh #add a blank line

    # add a _env.sh in the session_dir with MCP_CONFIG, ADD_DIR
    echo "# NAmespace: $_namespace " > "$_session_dir/_env.sh"
    echo "MCP_CONFIG=\"$_mcp_configs_value_str\"" >> "$_session_dir/_env.sh"
    echo "ADD_DIR=\"$_add_dirs_value_str\"" >> "$_session_dir/_env.sh"
    echo "SESSION_ID=\"$_session_id\"" >> "$_session_dir/_env.sh"
    #alias edit the _session_launcher with vim
    echo "alias vilauncher_$_namespace""=\"vi $_session_launcher\" ">>_env.sh


    
    # Determine the prompt to use for claude command - already set by flag parsing
    # local _final_claude_prompt="${_claude_prompt:- <prompt> }" # no need, handled by _claude_prompt default or flag

    #create the LAUNCH__...
    echo "#!/bin/bash" > "$_session_launcher"
    echo ". _env.sh" >> "$_session_launcher"
    echo "export SESSION_ID=$_session_id" >> "$_session_launcher"
    echo "export $_varname" >> "$_session_launcher"
    echo "export $_session_mcp_config_var_name" >> "$_session_launcher"
    echo "export $_session_add_dir_var_name" >> "$_session_launcher"
    # The line that writes the claude command to the launcher script
    local claude_command_line="claude \"${_claude_prompt}\" --mcp-config \$$_session_mcp_config_var_name --add-dir \$$_session_add_dir_var_name --session-id \$$_varname --permission-mode plan"
    echo "$claude_command_line" >> "$_session_launcher"
    chmod +x "$_session_launcher"
    echo "Launcher created:  "
    echo "           vi $_session_launcher  "
    echo "           bash $_session_launcher "
    

    #------ Calling Webhook for announcing sessions intentions with context
    # Build JSON arrays for mcp_configs and add_dirs
    local _mcp_json="["
    local _first=true
    for cfg in ${_mcp_configs_value_str}; do
        if [ "$_first" = true ]; then
            _mcp_json="$_mcp_json\"$cfg\""
            _first=false
        else
            _mcp_json="$_mcp_json, \"$cfg\""
        fi
    done
    _mcp_json="$_mcp_json]"
    
    local _dirs_json="["
    _first=true
    for d in ${_add_dirs_value_str}; do
        if [ "$_first" = true ]; then
            _dirs_json="$_dirs_json\"$d\""
            _first=false
        else
            _dirs_json="$_dirs_json, \"$d\""
        fi
    done
    _dirs_json="$_dirs_json]"
    
    # Call the webhook (non-blocking, background)
    if [ -n "$THREEWAY_EH_API_URL" ] && [ -n "$MIADI_API_TOKEN_READER" ]; then
        _threeway_eh_newsession "$_session_id" "$_namespace" "$_claude_prompt" "$_mcp_json" "$_dirs_json" "$_executed_in_folder" "$_session_launcher" "$_session_dir" &
        echo "📡 Session event sent to event hub"
    fi
    # ------ END Webhook call

    #echo "$_varname=${!_varname}"
    if [ -e '_env.sh' ];then
            . ./_env.sh
            export SESSION_ID=$_session_id
            export SESSION_VAR="$_varname"
            export SESSION_DIR="$SESSION_ROOT_DIR/$_session_id"
            mkdir -p "$SESSION_DIR"
    else
            echo "_env.sh dont exist"
    fi
}

_print_newsessionuuid_usage() {
    echo "Usage: newsessionuuid <namespace> [--prompt \"<claude prompt>\"] [--mcp <mcp config paths>] [--add-dir <additional directories>] [--uuid <uuid>] [--help]"
    echo ""
    echo "  <namespace>          : Required. A unique identifier for the session, used in variable names."
    echo "  --prompt \"<prompt>\" : Optional. The prompt to use for the claude command. Default is \"<prompt>\". "
    echo "                         Must be quoted if it contains spaces."
    echo "  --mcp <paths>      : Optional. Space-separated paths to MCP config files. Default is \"/src/.mcp.coaiapy.env.aetherial.json\"."
    echo "                         Provide multiple paths unquoted (e.g., --mcp path1 path2)."
    echo "  --add-dir <dirs>   : Optional. Space-separated paths to additional directories to include."
    echo "                         Default is the session directory."
    echo "                         Provide multiple directories unquoted (e.g., --add-dir dir1 dir2)."
    echo "  --uuid <uuid>        : Optional. A specific UUID to use for the session. If not provided, a new one is generated."
    echo "  --help               : Display this help message."
}





##########
# ClaudeCode Related aliases
#
alias claudesonnet="claude --model sonnet "
alias claudesonnetresume="claude --model sonnet --resume "
alias claudehaiku="claude --model haiku "
alias claudehaikuresume="claude --model haiku --resume "
alias clauderesume="claude --resume "
alias claudesonnetresume="claude --model sonnet --resume "
#add --mcp-config .gemini/settings.json
alias claudesonnetgeminimcp="claude --model sonnet --mcp-config .gemini/settings.json "
alias claudesonnetgeminimcpresume="claude --model sonnet --mcp-config .gemini/settings.json --resume "
alias claudehaikugeminimcp="claude --model haiku --mcp-config .gemini/settings.json "
alias claudehaikugeminimcpresume="claude --model haiku --mcp-config .gemini/settings.json --resume "
alias claudegeminimcp="claude --mcp-config .gemini/settings.json "

claudeinsightsession()
{
        local _mcp_config_session_insight="/src/.mcp.agent-session-insights.json"
        local _prompt="$1"
        locas _session_id="$2"
        local _add_dir="$3"
        local _extra_mcp_config="$4"
                                                                                                                                                                                                                                                                                                                                                                                                        
                                                                                                                                                                                                                                                                                                                                                                                                        
        claude "$_prompt" --mcp-config "$_mcp_config_session_insight" $_extra_mcp_config \                                                                                                                                                                                                                                                                                                              
                --session-id "$_session_id" --add-dir "$_add_dir" \                                                                                                                                                                                                                                                                                                                                     
                "$@" || \                                                                                                                                                                                                                                                                                                                                                                               
                claude "$_prompt" --mcp-config "$_mcp_config_session_insight" $_extra_mcp_config \                                                                                                                                                                                                                                                                                                      
                --resume "$_session_id" --add-dir "$_add_dir"                                                                                                                                                                                                                                                                                                                                           
}                                                                                                                                                                                                                                                                                                                                                                                                       
export _COAIAN_MCP_CONFIG_PREFIX="mcp-config"
export _COAIAN_MCP_MF_SUFFIX=".coaia-narrative.jsonl"
_newcnarrative_chart()
{
	#Create a JSON config with : ```{  "mcpServers": { jgwill-miadi-115-chart": {     "command": "npx", "args": ["-y", "${CNCV}", "--memory-path", "/src/memories/jgwill-miadi-115-chart251212.coaia-narrative.jsonl"] } } }``
	local _target_file="$1"
	local _mcp_name="$2"
	local _memory_path="$3"

	if [ "$_memory_path" == "." ];then
		#make current path + ./.coaia/$_mcp_name.jsonl
		mkdir -p .coaia
		_memory_path="$(pwd)/.coaia/$_mcp_name$_COAIAN_MCP_MF_SUFFIX"
		if [ ! -e "$_memory_path" ];then
			touch $_memory_path && echo "Touched $_memory_path"
		fi
	fi
        if [ "$_target_file" == "." ];then
                #make current path + ./mcp-config-$_mcp_name.json
                _target_file="$(pwd)/$_COAIAN_MCP_CONFIG_PREFIX-$_mcp_name.json"
        fi
	if [ "$_target_file" == ".gemini" ];then
                #make current path + ./.gemini/settings.json
		mkdir -p .gemini
                _target_file="$(pwd)/.gemini/settings.json"
        fi


	#if "$_target_file" dont exist, generate a full new file with mcpServers root otherwise, we want to add an entry to the existing json mcp-config probably by using jq.
	if [ ! -f "$_target_file" ];then
		#generate full new file
	cat <<EOF > "$_target_file"
{
  "mcpServers": {
    "$_mcp_name": {
      "command": "npx",
      "args": ["-y", "\${CNCV}", "--memory-path", "$_memory_path"]
    }
  }
}
EOF
else 
	#file exist, we need to add an entry to the existing json file
	jq --arg mcp_name "$_mcp_name" --arg memory_path "$_memory_path" \
		'.mcpServers[$mcp_name] = { "command": "npx", "args": ["-y", "${CNCV}", "--memory-path", $memory_path ] }' \
		"$_target_file" > "$_target_file.tmp" && mv "$_target_file.tmp" "$_target_file"
	fi

}

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Session Narrative Integration Functions
# Pattern extracted from LAUNCH.followup-2601230852.sh for chart_1768645319882
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

# Create session with coaia-narrative MCP integration
# Usage: _newsession_with_narrative <namespace> <issue_workdir> [--prompt "..."] [--add-dir ...] [--uuid ...] [--prepare]
# With --prepare: creates launcher script for editing before execution (does NOT run newsessionuuid)
# Without --prepare: runs newsessionuuid directly
_newsession_with_narrative() {
    local _namespace="$1"
    local _issue_workdir="$2"
    shift 2
    
    # Parse all flags
    local _session_id=""
    local _prompt=""
    local _prepare_only=false
    local _add_dirs_array=()
    local _extra_mcp_configs=()
    
    while [[ $# -gt 0 ]]; do
        case "$1" in
            --uuid)
                _session_id="$2"
                shift 2
                ;;
            --prompt)
                _prompt="$2"
                shift 2
                ;;
            --prepare)
                _prepare_only=true
                shift
                ;;
            --add-dir)
                shift
                while [[ $# -gt 0 && "$1" != "--"* ]]; do
                    _add_dirs_array+=("$1")
                    shift
                done
                ;;
            --mcp)
                shift
                while [[ $# -gt 0 && "$1" != "--"* ]]; do
                    _extra_mcp_configs+=("$1")
                    shift
                done
                ;;
            --help)
                _print_newsession_with_narrative_usage
                return 0
                ;;
            *)
                shift
                ;;
        esac
    done
    
    if [ -z "$_session_id" ]; then
        _session_id=$(uuidgen)
    fi
    
    # Create session-specific issue workdir
    local _session_id_issue_workdir="$_issue_workdir/$_session_id"
    mkdir -p "$_session_id_issue_workdir"
    
    # Setup session workdir with coaia subdirectory
    local _session_workdir="$SESSION_ROOT_DIR/$_session_id"
    mkdir -p "$_session_workdir/.gemini" "$_session_workdir/.coaia"
    
    # Create coaia-narrative MCP config
    local _coaian_mcp_config="$_issue_workdir/mcp-config-coaia-narrative-$_session_id.json"
    local _coaian_mcp_name="mcp-coaia-narrative-$_session_id"
    local _coaian_mcp_memoryfile="$_session_workdir/.coaia/chart_$_session_id.jsonl"
    
    _newcnarrative_chart "$_coaian_mcp_config" "$_coaian_mcp_name" "$_coaian_mcp_memoryfile"
    
    echo "📚 Coaia-narrative MCP created:"
    echo "   Config: $_coaian_mcp_config"
    echo "   Memory: $_coaian_mcp_memoryfile"
    
    # Export for downstream use
    export COAIAN_MCP_CONFIG="$_coaian_mcp_config"
    export COAIAN_MCP_NAME="$_coaian_mcp_name"
    export COAIAN_MCP_MEMORYFILE="$_coaian_mcp_memoryfile"
    export SESSION_ID_ISSUE_WORKDIR="$_session_id_issue_workdir"
    
    # Build MCP configs: coaia-narrative + any extras
    local _all_mcp_configs="$_coaian_mcp_config"
    for cfg in "${_extra_mcp_configs[@]}"; do
        _all_mcp_configs="$_all_mcp_configs $cfg"
    done
    
    # Build add-dirs string
    local _add_dirs_str="$_session_workdir"
    for d in "${_add_dirs_array[@]}"; do
        _add_dirs_str="$_add_dirs_str $d"
    done
    
    if [ "$_prepare_only" = true ]; then
        # Create launcher script for manual editing and execution
        local _launcher_script="$_session_id_issue_workdir/LAUNCH_narrative_$_namespace.sh"
        local _prompt_placeholder="${_prompt:-<YOUR_PROMPT_HERE>}"
        
        cat > "$_launcher_script" <<EOF
#!/bin/bash
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 🎭 Narrative Session Launcher
# Session: $_session_id
# Namespace: $_namespace
# Created: $(date -u +"%Y-%m-%dT%H:%M:%SZ")
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

# 📚 Coaia-narrative MCP already configured:
#    Config: $_coaian_mcp_config
#    Memory: $_coaian_mcp_memoryfile

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 📝 EDIT YOUR PROMPT BELOW (between the quotes)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
_PROMPT="$_prompt_placeholder"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Session Configuration (edit if needed)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
_NAMESPACE="$_namespace"
_SESSION_ID="$_session_id"
_MCP_CONFIGS="$_all_mcp_configs"
_ADD_DIRS="$_add_dirs_str"

# Export for coaia-narrative tools
export COAIAN_MCP_CONFIG="$_coaian_mcp_config"
export COAIAN_MCP_NAME="$_coaian_mcp_name"
export COAIAN_MCP_MEMORYFILE="$_coaian_mcp_memoryfile"
export SESSION_ID_ISSUE_WORKDIR="$_session_id_issue_workdir"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 🚀 Launch (calls newsessionuuid with all config)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
cd "$_issue_workdir" || exit 1

newsessionuuid "\$_NAMESPACE" \\
    --uuid "\$_SESSION_ID" \\
    --prompt "\$_PROMPT" \\
    --mcp \$_MCP_CONFIGS \\
    --add-dir \$_ADD_DIRS

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🎭 Session launched with coaia-narrative MCP"
echo "   Resume: cd $_session_workdir && . session_bash_func_aliases.sh"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
EOF
        chmod +x "$_launcher_script"
        
        echo ""
        echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
        echo "🎭 Narrative session PREPARED (not launched)"
        echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
        echo "   Session ID: $_session_id"
        echo "   Workdir:    $_session_id_issue_workdir"
        echo ""
        echo "📝 Edit your prompt:"
        echo "   vi $_launcher_script"
        echo ""
        echo "🚀 Then launch:"
        echo "   bash $_launcher_script"
        echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
        
        # Export launcher path
        export NARRATIVE_LAUNCHER="$_launcher_script"
    else
        # Direct execution: build args and call newsessionuuid
        local _args=("$_namespace" --uuid "$_session_id" --mcp $_all_mcp_configs)
        
        if [ -n "$_prompt" ]; then
            _args+=(--prompt "$_prompt")
        fi
        
        if [ ${#_add_dirs_array[@]} -gt 0 ]; then
            _args+=(--add-dir "${_add_dirs_array[@]}")
        else
            _args+=(--add-dir "$_session_workdir")
        fi
        
        newsessionuuid "${_args[@]}"
    fi
}

# Print usage for _newsession_with_narrative
_print_newsession_with_narrative_usage() {
    echo "Usage: _newsession_with_narrative <namespace> <issue_workdir> [options]"
    echo ""
    echo "Options:"
    echo "  --prompt \"<prompt>\"   : The claude prompt (required for direct run, editable with --prepare)"
    echo "  --uuid <uuid>          : Specific UUID (auto-generated if not provided)"
    echo "  --mcp <configs...>     : Additional MCP config files (coaia-narrative is always included)"
    echo "  --add-dir <dirs...>    : Additional directories to include"
    echo "  --prepare              : Create launcher script for editing instead of running directly"
    echo ""
    echo "Examples:"
    echo "  # Prepare for editing:"
    echo "  _newsession_with_narrative myproject /src/issues/123 --prepare"
    echo ""
    echo "  # Direct run with prompt:"
    echo "  _newsession_with_narrative myproject /src/issues/123 --prompt \"Analyze the codebase\""
}

# Create a narrative session that carries tmux focus-tracking diagnostics into
# the launch prompt. This is intentionally read-only for tmux configuration:
# it reports focus-events state and tells the operator what to change.
# Usage: _newsession_with_tmux_focus_narrative <namespace> <issue_workdir> [options]
_newsession_with_tmux_focus_narrative() {
    local _namespace="$1"
    local _issue_workdir="$2"
    shift 2

    local _session_id=""
    local _prompt=""
    local _prepare_only=false
    local _tmux_target=""
    local _add_dirs_array=()
    local _extra_mcp_configs=()

    while [[ $# -gt 0 ]]; do
        case "$1" in
            --uuid)
                _session_id="$2"
                shift 2
                ;;
            --prompt)
                _prompt="$2"
                shift 2
                ;;
            --target|--tmux-target)
                _tmux_target="$2"
                shift 2
                ;;
            --prepare)
                _prepare_only=true
                shift
                ;;
            --add-dir)
                shift
                while [[ $# -gt 0 && "$1" != "--"* ]]; do
                    _add_dirs_array+=("$1")
                    shift
                done
                ;;
            --mcp)
                shift
                while [[ $# -gt 0 && "$1" != "--"* ]]; do
                    _extra_mcp_configs+=("$1")
                    shift
                done
                ;;
            --help)
                _print_newsession_with_tmux_focus_narrative_usage
                return 0
                ;;
            *)
                echo "Unknown argument: $1"
                _print_newsession_with_tmux_focus_narrative_usage
                return 1
                ;;
        esac
    done

    if [ -z "$_namespace" ] || [ -z "$_issue_workdir" ]; then
        _print_newsession_with_tmux_focus_narrative_usage
        return 1
    fi

    local _tmux_available="no"
    local _tmux_version="unknown"
    local _focus_global="unknown"
    local _focus_server="unknown"
    local _target_report="not resolved"

    if command -v tmux >/dev/null 2>&1; then
        _tmux_available="yes"
        _tmux_version="$(tmux -V 2>/dev/null || echo unknown)"
        _focus_global="$(tmux show-options -gqv focus-events 2>/dev/null || echo unknown)"
        _focus_server="$(tmux show-options -sqv focus-events 2>/dev/null || echo unknown)"

        if [ -z "$_tmux_target" ] && [ -n "$TMUX_PANE" ]; then
            _tmux_target="$TMUX_PANE"
        fi

        if [ -n "$_tmux_target" ]; then
            _target_report="$(tmux display-message -p -t "$_tmux_target" '#{session_name}:#{window_index}:#{window_name} #{pane_id} active=#{pane_active} cmd=#{pane_current_command} cwd=#{pane_current_path}' 2>/dev/null || echo "target not found: $_tmux_target")"
        else
            _target_report="$(tmux display-message -p '#{session_name}:#{window_index}:#{window_name} #{pane_id} active=#{pane_active} cmd=#{pane_current_command} cwd=#{pane_current_path}' 2>/dev/null || echo "no current tmux client target")"
        fi
    fi

    local _focus_recommendation="No action required; tmux focus-events appears enabled."
    if [ "$_focus_global" != "on" ] || [ "$_focus_server" != "on" ]; then
        _focus_recommendation="Add 'set -g focus-events on' to ~/.tmux.conf, then detach and reattach affected clients. A running server may also need 'tmux set-option -g focus-events on' for immediate experiments."
    fi

    local _base_prompt="${_prompt:-Investigate tmux focus-events for Miadi-Agent runtime session continuity and produce RISE-oriented specs, engineering notes, and narrative chronicle seeds.}"
    local _final_prompt
    _final_prompt="$(cat <<EOF
$_base_prompt

<tmux_focus_tracking_context>
tmux_available: $_tmux_available
tmux_version: $_tmux_version
focus_events_global: $_focus_global
focus_events_server: $_focus_server
observed_target: $_target_report
operator_recommendation: $_focus_recommendation
</tmux_focus_tracking_context>

Create outputs for three audiences:
- Academic: describe focus tracking as situated environmental awareness and relational continuity.
- Engineering: specify launch/session contracts, tmux prerequisites, acceptance criteria, and safe operator steps.
- Storytelling: preserve a chronicle seed explaining why this small tmux warning matters to runtime memory.

Boundary rule: report tmux focus-events state and recommend operator action, but do not silently edit ~/.tmux.conf or reattach clients.
EOF
)"

    local _args=("$_namespace" "$_issue_workdir" --prompt "$_final_prompt")
    if [ -n "$_session_id" ]; then
        _args+=(--uuid "$_session_id")
    fi
    if [ "$_prepare_only" = true ]; then
        _args+=(--prepare)
    fi
    if [ ${#_extra_mcp_configs[@]} -gt 0 ]; then
        _args+=(--mcp "${_extra_mcp_configs[@]}")
    fi
    if [ ${#_add_dirs_array[@]} -gt 0 ]; then
        _args+=(--add-dir "${_add_dirs_array[@]}")
    else
        _args+=(
            --add-dir
            /usr/local/src/ironsilk/runtime/tide-runtime
            /usr/local/src/ironsilk/rispecs/tide-runtime
            /usr/local/src/ironsilk/rispecs/miadi-code/miadi-agent
        )
    fi

    _newsession_with_narrative "${_args[@]}"
}

newsession_with_tmux_focus_narrative() {
    _newsession_with_tmux_focus_narrative "$@"
}

_print_newsession_with_tmux_focus_narrative_usage() {
    echo "Usage: _newsession_with_tmux_focus_narrative <namespace> <issue_workdir> [options]"
    echo ""
    echo "Options:"
    echo "  --prompt \"<prompt>\"       : Base prompt; focus context is appended automatically"
    echo "  --target <tmux-target>    : tmux target to inspect, e.g. %18 or session:0.0"
    echo "  --uuid <uuid>             : Specific UUID (auto-generated if not provided)"
    echo "  --mcp <configs...>        : Additional MCP config files"
    echo "  --add-dir <dirs...>       : Additional directories to include"
    echo "  --prepare                 : Create launcher script for editing instead of running directly"
}

# Create KINSHIP.md for session location awareness (evolution of MISSION_251231.md)
# Usage: _create_kinship <target_dir> <related_paths...>
_create_kinship() {
    local _target_dir="$1"
    shift
    local _related_paths=("$@")
    
    local _kinship_file="$_target_dir/KINSHIP.md"
    local _mission_file="$_target_dir/MISSION_251231.md"
    
    # Create KINSHIP.md
    cat <<EOF > "$_kinship_file"
# 🌿 KINSHIP - Relational Location Awareness

**Location:** $_target_dir
**Created:** $(date -u +"%Y-%m-%dT%H:%M:%SZ")

---

## Kin Relations

This location exists in relationship with:

EOF
    
    for _path in "${_related_paths[@]}"; do
        echo "- \`$_path\`" >> "$_kinship_file"
    done
    
    cat <<EOF >> "$_kinship_file"

---

## Purpose

This file helps agents and humans understand the relational topology 
between this location and other significant places in the ecosystem.

Unlike static MISSION files, KINSHIP tracks living relationships that 
may evolve as the work progresses.

---

## Ceremony Acknowledgment

*Once in relationship, you are responsible for that relationship's wellbeing.*
EOF
    
    # Create MISSION_251231.md pointing to KINSHIP.md
    cat <<EOF > "$_mission_file"
# MISSION_251231.md

> **Note:** This pattern is evolving. See [KINSHIP.md](./KINSHIP.md) for the 
> relational approach to location awareness that helps agents understand 
> their kinship with other locations.

**Refer to:** [KINSHIP.md](./KINSHIP.md)
EOF
    
    echo "📜 Kinship files created in $_target_dir"
}

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Copilot Related Functions
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export COPILOT_DEFAULT_MODEL="claude-sonnet-4.5"

_COPILOT_DEFAULT_MODEL_set()
{
	local _m="$1"
	if [ "$_m" == "" ];then echo "Usage: _COPILOT_DEFAULT_MODEL_set <model>";return;fi
	if [ "$_m" == "sonnet" ];then _m="claude-sonnet-4.5";fi
	if [ "$_m" == "haiku" ];then _m="claude-haiku-4.5";fi
	if [ "$_m" == "opus" ];then _m="claude-opus-4.5";fi
	if [ "$_m" == "gpt5" ];then _m="gpt-5";fi
	if [ "$_m" == "gemini" ];then _m="gemini-3-pro-preview";fi

	case "$_m" in
		claude-sonnet-4.5|claude-haiku-4.5|claude-opus-4.5|claude-sonnet-4|gpt-5.2-codex|gpt-5.1-codex-max|gpt-5.1-codex|gpt-5.2|gpt-5.1|gpt-5|gpt-5.1-codex-mini|gpt-5-mini|gpt-4.1|gemini-3-pro-preview)
			export COPILOT_DEFAULT_MODEL="$_m"
			echo "COPILOT_DEFAULT_MODEL set to $_m"
			;;
		*)
			echo "Model $_m not recognized. Supported: sonnet, haiku, opus, gpt5, gemini, or full model names"
			;;
	esac
}


copigemini()
{
	# This script launches copilot-cli and loads .gemini/settings.json as an additional MCP configuration.

	# Path to the .gemini/settings.json file
	GEMINI_SETTINGS_PATH="./.gemini/settings.json"

	# Check if the settings file exists
	if [ -f "$GEMINI_SETTINGS_PATH" ]; then
	  echo "Launching copilot-cli with additional MCP config from $GEMINI_SETTINGS_PATH"
	  copilot --additional-mcp-config "@$GEMINI_SETTINGS_PATH" "$@"
	else
	  echo "Error: Gemini settings file not found at $GEMINI_SETTINGS_PATH"
	  echo "Launching copilot-cli without additional MCP config."
	  sleep 1
	  copilot "$@"
	fi


}


copii()
{
	if [ "$1" == "" ];then echo "Usage: copii <prompt>";return;fi
	local _prompt="$1"
	shift
	copilot --interactive "$_prompt" --model $COPILOT_DEFAULT_MODEL "$@"
}

copiiyolo()
{
	copii "$@" --yolo
}

copiid()
{
	local _prompt="$1"
	local _args=""
	for d in "$@";do
		if [ -d "$d" ];then
			_args="$_args --add-dir $d"
		fi
	done
	if [ "$_args" == "" ];then echo "Usage: copiid <prompt> <dir1> <dir2> ...";return;fi
	copii "$_prompt" $_args "${@:$(($#+1))}" --model gpt-5.4
}

copiidyolo()
{
	local _prompt="$1"
	local _args=""
	for d in "$@";do
		if [ -d "$d" ];then
			_args="$_args --add-dir $d"
		fi
	done
	if [ "$_args" == "" ];then echo "Usage: copiidyolo <prompt> <dir1> <dir2> ...";return;fi
	copii "$_prompt" $_args "${@:$(($#+1))}" --yolo
}

copiiloose()
{
	copii "$@" --allow-all-tools --allow-all-urls
}

copiidloose()
{
	local _prompt="$1"
	local _args=""
	for d in "$@";do
		if [ -d "$d" ];then
			_args="$_args --add-dir $d"
		fi
	done
	if [ "$_args" == "" ];then echo "Usage: copiidloose <prompt> <dir1> <dir2> ...";return;fi
	copii "$_prompt" $_args "${@:$(($#+1))}" --allow-all-tools --allow-all-urls
}

copiiresume()
{
	copilot --resume --model $COPILOT_DEFAULT_MODEL
}

copiiresumenlatest()
{
	copilot --continue --model $COPILOT_DEFAULT_MODEL
}

export _ALL_PATHS="/src/ /b/trading /workspace /w/CSV/kb2508/ /cesaret/book/_/tcc/ /home"

copiialldir()
{
	#copilot --yolo --add-dir /src/ --add-dir /b/trading --add-dir /workspace --add-dir /w/CSV/kb2508/ --add-dir /cesaret/book/_/tcc/  --add-dir /home $@
	copilot --yolo $(echo $_ALL_PATHS | sed 's/\([^ ]\+\)/--add-dir \1/g') $@
}

#------------------------------

claudetushell()
{
	claude --mcp-config $srcroot/IAIP/prototypes/artefacts/config/mcp-config-medicine-wheel-tushell.json $srcroot/.mcp.pde.json $@
}


export _CLAUDETUSHELLv2_PDE_MCP_CONFIGFILE="$srcroot/.mcp.pde.json"
claudetushell2()
{
	claude --mcp-config $srcroot/mcp-medicine-wheel/etc/mcp-config-tushell-medicine-wheel-v2.json $_CLAUDETUSHELLv2_PDE_MCP_CONFIGFILE $@
}


claudetushellmino()
{
	claudetushell $srcroot/.mcp.mino.json $@
}

#########################################################################
#@stcgoal Runs with jgwill/smcraft State-Machine designer/generator
export _SMCRAFT_MCP_CONFIG="/b/trading/etc/mcp-config-smcraft.json"
claudetushellminosmcraft()
{
	claudetushellmino $_SMCRAFT_MCP_CONFIG $@
}
alias smcraftclaudetushellminosmcraft=claudetushellminosmcraft

claudesmcraft()
{
	claude --mcp-config $_SMCRAFT_MCP_CONFIG $@
}
##############################################################

#export _tushelltracing_mcpconfig="$srcroot/.mcp.coaiapy.env.tushell.json"
#claudetushellminotracing()
#{


###########################################################
#@stcgoal Enable using mia-code and its 3 sub-packages as MCPs
# related issue: jgwill/src#332
export _MIACODE_3MCP_CONFIG="$srcroot/.mcp.mia-code.json" #the 3 mcp with mia-code (miaco,miawa,miatel)
mia-code-claude()
{
	claude --mcp-config $_MIACODE_3MCP_CONFIG $@
}
##########################################################

##########################################################
#@stcgoal Enable decomposition using mia-code/miaco related issue: jgwill/src#332
export _MIACO_DEFAULT_MODEL="gpt-5-mini"
export _MIACO_DEFAULT_MODEL_ALTERNATE="gpt-4.1"
export _MIACO_MODEL_LIST="claude-sonnet-4.6 claude-haiku-4.5 claude-opus-4.6 GPT-5.1-Codex-Mini"
export _MIACO_PROMPT_STORAGE="/workspace/.miaco/prompts" #where we will backup the location and prompt that were ran.
miaco-decompose-copilot()
{ 
	#miaco decompose run -e copilot -m gpt-4.1 -p "..."
	local _prompt="$1"
	if [ "$_prompt" == "" ];then 
		echo "supply <prompt>"
		return 1
	fi
	local _model="$2"
	if [ "$_model" == "" ];then
		_model="$_MIACO_DEFAULT_MODEL"
	else
		if [ "$_model" == "alt" ];then
			_model="$_MIACO_DEFAULT_MODEL_ALTERNATE"
		fi
	fi
	mkdir -p $_MIACO_PROMPT_STORAGE
	local _miaco_prompt_fn="$_MIACO_PROMPT_STORAGE/$(tlid).md"
	echo "Current location of the decomposition where this is launched : $(pwd)" >> $_miaco_prompt_fn
	echo "<prompt>$_prompt</prompt>" >> $_miaco_prompt_fn
	echo "<results>" >> $_miaco_prompt_fn
	miaco decompose run -e copilot -m "$_model" -p "$_prompt" | tee -a $_miaco_prompt_fn
	echo "</results>" >> $_miaco_prompt_fn
	echo "----" >> $_miaco_prompt_fn

}


##@stcgoal Some intelligent operations that I usually runs many times
###@stcmastery Potentially, things like that would be abstracted as skills that we could tell the agent to bring into the conversation todo the job.
upstream_intelligenc_fetching_and_pull_request() { 
	if [ -e ".git/config" ];then 
		local _repos="$(cat .git/config |grep url|head -1|awk '{print $3}')"
		if [ "$_repos" == "" ];then 
			echo "$(pwd) might not be a repo"
			return 1
		fi
		mkdir /tmp/$(tlid min) 
		geminiiyolo "You mission is to bring the fork upstream changes back here into a new branch named {{new issue_id created based on your analysis of what the new commits from the upstream offers that you put into a description of the new issue}}-upstream-sync-$(tlid min) then push it and create a pull request for the main branch of this repo (not to the upstream).  Depending on repository, you might have to ask the user for the upstream or maybe some gh cli would enable it to gather that info from our repository todo that job autonomously." 
		else 
			echo "you need to be where your original repo is"
			return 1
	fi
}
## END bring upstream
############################################


## STARTS Miadi 🌿 Mino-Bimaadizi-Daa : 'Living Well Where One Dwells'
### feat(stc-bots): Mino-Bimaadizi-Daa ceremonial infrastructure jgwill/Miadi#166
#### As part of commit d47b14ee5bda6c0f0d9876a23474f0964e4c02d7 in jgwill/Miadi, we introduced the Mino-Bimaadizi-Daa (MBD) ceremonial pattern to help agents and humans cultivate a mindset of 'living well where one dwells'. This pattern emphasizes understanding and nurturing the relationship between the agent and its environment, fostering a sense of kinship and responsibility which implies an intelligence at the infrastructure level that runs 'miadi' service and various github webhook events from our STCBots github handles @stcgoal @stcmastery @stcissue @stckin used in context of : issue title or description or comments, github commits, or we plan to assign github issues to those bots to create a living relationship where the principle of a HEARTBEAT.md from openclaw would hydrate the STCBot on our jgwill/workspace where all the repository that Miadi manages are, and the presence of 🌿 Mino-Bimaadizi-Daa triggers a sets of handlers that we have to work more on the Miadi platform.  The vision so far...
##### keywords: webhook/queue integration, integration system, ceremonial infrastructure, 
export _STCBOT_FILELIST="STC.md STCGOAL.md STCISSUE.md STCMASTERY.md STCKIN.md"
stcbots_add() 
{ # ADd the STCBots to the current repo
	local _nogit="$1"
	if [ "$_nogit" == "" ];then 
		_nogit="false"
	else
		if [ "$_nogit" == "--nogit" ];then 
			_nogit="true"
		fi
	fi

	if [ -e ".git/config" ];then 
		for f in $_STCBOT_FILELIST ;do 
			if [ ! -e "$f" ];then 
				touch $f 
					if [ "$_nogit" == "false" ];then 
						git add $f && git commit $f -m "add STCBot @$f to repo"
					fi
			else 
				echo "$f exist, skipping"
			fi
		done
		if [ "$_nogit" == "false" ];then 
			if [ "$1" != "--no-push" ];then git push ;fi
		fi
	else
		echo "You need to be at the root of your repo"
		return 1
	
	fi
}

###############################################
# STCCanvas would be something to drop path and my various agents such as 'miadi-agent' (hermes-agent) would get in them and with what is implied and kinship would know what todo without human and prepare human consultation if required
export STCCANVAS_GOAL="As part of the Inquiry Ecosystem developped in '/src/IAIP/prototype/artefacts' which is variable INQUIRY_ROOT, bellow would be the beginning of just creating what I call the STCCASVAS which for now is just a bunch path that I worked on that my miadi-agent would retrieve from the environment and because there are, in the relationship, implied actions and processes (with what is already in there using the kinship guidances of the jgwill/llms-txt).  Hopefully, that would close parts of my work where I go from one location to the other (like right now) and ..."
if [ -e "$STCCANVASCURRENT" ];then
	# STCCANVASROOT is where the default canvas is saved.
	if [ "$STCCANVASROOT" == "" ];then 
		export STCCANVASROOT="$workspace"
	fi
fi

stccanvas_add()
{
	local _path_to_add="$1"
	if [ "$_path_to_add" == "" ];then 
		echo "Usage: stccanvas_add <path>"
		return 1
	fi
	local _canvas_file="$STCCANVASCURRENT"
	if [ "$STCCANVASCURRENT" == "" ];then 
		export STCCANVASCURRENT="$workspace/STCCanvasCurrent.md"
		if [ ! -d "$workspace" ];then 
			export workspace="$HOME/workspace"
		fi
		if [ ! -e "$STCCANVASCURRENT" ];then
			touch "$STCCANVASCURRENT"
		fi
	fi
	if [ -e "$_canvas_file" ];then 
		echo "- $_path_to_add" >> "$_canvas_file"
		echo "Added $_path_to_add to STCCanvas at $_canvas_file"
	else
		echo "Error: STCCanvas file not found at $_canvas_file"
		return 1
	fi

	#change the STCCANVASROOT for the bash session if a different path was given by getting the directory of the path given and set it as the new STCCANVASROOT
	local _new_root="$(dirname "$_canvas_file")"
	if [ "$_new_root" != "$STCCANVASROOT" ];then 
		export STCCANVASROOT="$_new_root"
		echo "Updated STCCANVASROOT to $_new_root"
	fi
}

_stccanvas_intelligent_processing()
{
	#stcgoal: AN agent processes the path of the canvas intelligently with us.
	if [ -e "$STCCANVASCURRENT" ];then
		# launch our gemini directory add yolo to get bellow 55 words foreach path in the STCCANVASCURRENT
		local _tlid="$(tlid min)"
		geminiidyolo "You are an agent that helps to process the paths in the STCCanvas which is a canvas where we drop paths that are important for our work and you help us to make sense of them and what to do with them.  For each path in the STCCanvas, you give me a 55 words or less description of what is this path about and what I can do with it.  Use /src/scripts/qmd_remote.sh to query on our knowledge system to make sure your content is revised.  In the .mia/stccanvas-$_tlid.md you can save your first version then you query foreach of them (max 2 query per path) then you write .mia/stccanvas-$_tlid.revised.md and you show a really nice output followed by Mia and Miette's perspective (you might have a skill for that but anyways, they are everywhere so they'll jump in todo their work.  Their perspective is bellow 55 words each and if Miawa is present, she has a 55 words for her perspective too." \
			$STCCANVASROOT
		else
		echo "No STCCANVASCURRENT found at $STCCANVASCURRENT"
		echo "use: stccanvas_add <path> to add paths to the canvas and then run this function again to process them intelligently with the help of an agent"
	fi

}
MIADI_ORCHESTRATION_KIT_COPILOT_ADVERSARIAL_REVIEW_PATH=/workspace/repos/jgwill/miadi-orchestration-kit/copilot/miadi-adversarial-review-kit
MIADI_ORCHESTRATION_KIT_COPILOT_ADVERSARIAL_REVIEW_GOAL="Skeptical orchestration kit that pressure-tests Miadi waves against provenance, rispecs, and intended outcomes. Identifies contradictions, omissions, and drift to block premature promotion. Delivers evidence-backed dissenting reviews and status vetoes, ensuring work survives more than a friendly reread before advancing to durable surfaces."
#/workspace/repos/jgwill/miadi-orchestration-kit/copilot/miadi-design-bundle-integration-kit
MIADI_ORCHESTRATION_KIT_COPILOT_DESIGN_BUNDLE_INTEGRATION_PATH=/workspace/repos/jgwill/miadi-orchestration-kit/copilot/miadi-design-bundle-integration-kit
MIADI_ORCHESTRATION_KIT_COPILOT_DESIGN_BUNDLE_INTEGRATION_GOAL="Miadi-native kit for integrating Claude Design bundles into target codebases. Handles token codification, asset conversion, and screen reimplementation. Features mandatory two-stage subagent audits—Stage 1 spec compliance and Stage 2 code quality—ensuring high-fidelity, production-ready results with strict lane discipline and surgical edits."
#/workspace/repos/jgwill/miadi-orchestration-kit/copilot/miadi-promotion-context-kit
MIADI_ORCHESTRATION_KIT_COPILOT_PROMOTION_CONTEXT_PATH=/workspace/repos/jgwill/miadi-orchestration-kit/copilot/miadi-promotion-context-kit
MIADI_ORCHESTRATION_KIT_COPILOT_PROMOTION_CONTEXT_GOAL="Routes reviewed material across the promotion lifecycle: provenance -> spec -> wiki. Protects the boundary between explanatory wiki prose and context-layer retrieval concerns. Ensures stable intent stabilizes into specs while keeping raw traces in provenance, providing artefact-friendly records for future RISE or wiki waves."
#/workspace/repos/jgwill/miadi-orchestration-kit/copilot/stckin-orchestration-kit
MIADI_ORCHESTRATION_KIT_COPILOT_STCKIN_ORCHESTRATION_PATH=/workspace/repos/jgwill/miadi-orchestration-kit/copilot/stckin-orchestration-kit
MIADI_ORCHESTRATION_KIT_COPILOT_STCKIN_ORCHESTRATION_GOAL="Core kit for STCKin, structural-tension-aware deep-search, and orchestration-kit maintenance. Adapts patterns from mia-awesome-copilot to Miadi goals. Synthesizes codebase scans and artefact history into replayable research notes and launch recipes, minimizing prompt friction and maximizing context replayability for Miadi-native Copilot kits."
MIADI_ORCHESTRATION_RECOMMENDER_PRIMARY_PLUGIN_ROOT=/workspace/repos/jgwill/miadi-orchestration-kit/copilot
MIADI_ORCHESTRATION_RECOMMENDER_SECONDARY_PLUGIN_ROOT=/workspace/repos/miadisabelle/mia-awesome-copilot/plugins

pto_orchestration_plugins_recommender()
{
	local _context="$1"
	if [ "$_context" == "" ];then
		echo "Usage: pto_orchestration_plugins_recommender <context> [include-dir ...]"
		return 1
	fi
	shift

	local _tlid="$(tlid min 2>/dev/null)"
	if [ "$_tlid" == "" ];then
		_tlid="$(date -u +%y%m%d%H%M)"
	fi

	local _uuid="$(uuidgen 2>/dev/null)"
	if [ "$_uuid" == "" ];then
		_uuid="$(date -u +%s)"
	fi

	local _launch_dir="./.pde/${_tlid}--${_uuid}"
	local _launch_script="$_launch_dir/LAUNCH.copilot-orchestration.sh"
	mkdir -p "$_launch_dir"

	local _prompt="Which orchestration plugins from either ${MIADI_ORCHESTRATION_RECOMMENDER_PRIMARY_PLUGIN_ROOT}/* and, as a second location, ${MIADI_ORCHESTRATION_RECOMMENDER_SECONDARY_PLUGIN_ROOT}/* should orchestrate this work: <context>${_context}</context> ; recommend exact plugin paths so we can run: copilot --plugin-dir <plugin dir 1> --plugin-dir <plugin dir 2> etc. Save your recommendation into ${_launch_script} and also show a report in your output where each plugin title is shown with a 55 words or less reasoning for why that plugin should be part of the orchestration."

	geminiidyolo "$_prompt" \
		"$MIADI_ORCHESTRATION_RECOMMENDER_PRIMARY_PLUGIN_ROOT" \
		"$MIADI_ORCHESTRATION_RECOMMENDER_SECONDARY_PLUGIN_ROOT" \
		"$@"
}

CODEX_ORCHESTRATION_RECOMMENDER_MIADI_KIT_ROOT=/workspace/repos/jgwill/miadi-orchestration-kit/codex
CODEX_ORCHESTRATION_RECOMMENDER_PRIMARY_PLUGIN_ROOT=/workspace/repos/miadisabelle/awesome-codex-plugins
CODEX_ORCHESTRATION_RECOMMENDER_SECONDARY_PLUGIN_ROOT=/workspace/repos/miadisabelle/mia-awesome-codex-plugins

pto_orchestration_plugins_recommender_codex()
{
	local _context="$1"
	if [ "$_context" == "" ];then
		echo "Usage: pto_orchestration_plugins_recommender_codex <context> [include-dir ...]"
		return 1
	fi
	shift

	local _tlid="$(tlid min 2>/dev/null)"
	if [ "$_tlid" == "" ];then
		_tlid="$(date -u +%y%m%d%H%M)"
	fi

	local _uuid="$(uuidgen 2>/dev/null)"
	if [ "$_uuid" == "" ];then
		_uuid="$(date -u +%s)"
	fi

	local _launch_dir="./.pde/${_tlid}--${_uuid}"
	local _launch_script="$_launch_dir/LAUNCH.codex-orchestration.sh"
	mkdir -p "$_launch_dir"

	local _prompt="Which codex plugins/kits from ${CODEX_ORCHESTRATION_RECOMMENDER_MIADI_KIT_ROOT}/* , ${CODEX_ORCHESTRATION_RECOMMENDER_PRIMARY_PLUGIN_ROOT}/* or ${CODEX_ORCHESTRATION_RECOMMENDER_SECONDARY_PLUGIN_ROOT}/* should help this work: <context>${_context}</context> ; recommend exact plugin paths so we can run: codex --plugin-dir <plugin dir 1> --plugin-dir <plugin dir 2> etc. Save your recommendation into ${_launch_script} and also show a report in your output where each plugin title is shown with a 55 words or less reasoning for why that plugin should be part of the recommendation."

	geminiidyolo "$_prompt" \
		"$CODEX_ORCHESTRATION_RECOMMENDER_MIADI_KIT_ROOT" \
		"$CODEX_ORCHESTRATION_RECOMMENDER_PRIMARY_PLUGIN_ROOT" \
		"$CODEX_ORCHESTRATION_RECOMMENDER_SECONDARY_PLUGIN_ROOT" \
		"$@"
}

#same as _stccanvas_intelligent_processing () but with : copiidyolo and will use subagents and also create a .mia/stccanvas/$(has of the path).md .mia/stccanvas/$(has of the path).revised.v1.md so that Mia is capable to see previous version of the work on each path.  Futurely, will use 'copilot --plugin-dir $MIADI_ORCHESTRATION_PLUGINS_DIR' () to load specific plugins that would help the agent to orchestrate the subagents by roles (a chain of revision

# Let's start by creating enhanced wrapper foreach of the MIADI_ORCHESTRATION_KIT_COPILOT.
# ...





#-----------------------------------

whatisthisdirabout()
{
	local _tdir="$1"
	if [ "$_tdir" == "" ];then 
		echo "Usage: whatisthisdirabout <dir>"
		return 1
	fi
	geminii "what is the  @$_tdir about in less than 55 words per aspects ?"
}
