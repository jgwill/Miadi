#!/bin/bash

_GEMINI_ALLOWED_TOOLS="coaia_tash coaia_fetch coaia_fuse_trace_create coaia_fuse_add_observation coaia_fuse_trace_view coaia_fuse_traces_session_view coaia_fuse_prompts_list coaia_fuse_prompts_get coaia_fuse_datasets_list coaia_fuse_datasets_get coaia_fuse_score_configs_list coaia_fuse_score_configs_get coaia_fuse_comments_list coaia_fuse_comments_get coaia_fuse_comments_create ls pwd miadi_get_memory miadi_store_memory miadi_scan_keys start_chrome_and_connect" #--allowed-tools (we will use that with claude also, we would build something that any llms (claude,gemini,copilot) when running can run these tools (ex. command to also allow: ls, pwd, cd, cat,...) which are non-destructive

export GEMINII_DEFAULT_MODEL="gemini-2.5-flash"
_GEMINII_DEFAULT_MODEL_set()
{
        #set and export globally so we have a new model setup.  Support short names like "pro" -> "gemini-2.5-pro"
        local _m="$1"
        if [ "$_m" == "" ];then echo "Usage: _GEMINII_DEFAULT_MODEL_set <model>";return;fi
        if [ "$_m" == "flash" ];then _m="gemini-2.5-flash";fi
        if [ "$_m" == "pro" ];then _m="gemini-2.5-pro";fi
        if [ "$_m" == "ultra" ];then _m="gemini-2.5-ultra";fi
        if [ "$_m" == "gemini-2.5-flash" ] || [ "$_m" == "gemini-2.5-pro" ] || [ "$_m" == "gemini-2.5-ultra" ];then
                export GEMINII_DEFAULT_MODEL="$_m"
                echo "GEMINII_DEFAULT_MODEL set to $_m"
        else
                echo "Model $_m not recognized. Supported models: flash, pro, ultra, gemini-2.5-flash, gemini-2.5-pro, gemini-2.5-ultra"
        fi
}

geminii()
{
        #@ 'gemini --prompt-interactive "prompt" --model gemini-2.5-flash' we would deal in wrapping that up with appending additional args
        if [ "$1" == "" ];then echo "Usage: geminii <prompt>";return;fi
        local _prompt="$1"

        shift

        gemini --prompt-interactive "$_prompt" --model $GEMINII_DEFAULT_MODEL  "$@"
}

geminiiyolo()
{
	geminii "$@" --yolo
}

#geminicli (same as geminii but without the --prompt-interactive which will make it run in the CLI without interacting
geminicli()
{
	#@ 'gemini --prompt "prompt" --model gemini-2.5-flash' we would deal in wrapping that up with appending additional args
	if [ "$1" == "" ];then echo "Usage: geminicli <prompt>";return;fi
	local _prompt="$1"

	shift

	gemini "$_prompt" --model $GEMINII_DEFAULT_MODEL  "$@"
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



geminiid()
{

        #use geminii with the '--include-directories <dir1>' it needs to be repeated foreach directories specified
        local _prompt="$1"
        local _args=""
        for d in "$@";do
                if [ -d "$d" ];then
                        _args="$_args --include-directories $d"
                #else
                        #echo "Directory $d does not exist, skipping"
                fi
        done
        if [ "$_args" == "" ];then echo "Usage: geminiid <dir1> <dir2> ...";return;fi
        #supports additional args after the directories to pass to the function 'geminii'
        geminii "$_prompt" $_args "${@:$(($#+1))}"

}    
geminiidyolo()
{
	   #use geminii with the '--include-directories <dir1>' it needs to be repeated foreach directories specified
        local _prompt="$1"
        local _args=""
        for d in "$@";do
                if [ -d "$d" ];then
                        _args="$_args --include-directories $d"
                #else
                        #echo "Directory $d does not exist, skipping"
                fi
        done
        if [ "$_args" == "" ];then echo "Usage: geminiid <dir1> <dir2> ...";return;fi
        #supports additional args after the directories to pass to the function 'geminii'
        geminii "$_prompt" $_args "${@:$(($#+1))}" --yolo
}

geminiresumelatest()
{
	gemini --resume latest --model $GEMINII_DEFAULT_MODEL
}


export SESSION_ID_PREFIX="session_id_"
export SESSION_ROOT_DIR="/src/_sessiondata"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Threeway Event Hub Webhook Functions
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

# Call the Threeway Event Hub webhook with JSON payload
# Usage: _threeway_eh_call_webhook <endpoint> <json_payload>
# Environment: THREEWAY_EH_API_URL, THREEWAY_EH_TOKEN
_threeway_eh_call_webhook() {
    local _endpoint="$1"
    local _payload="$2"
    
    if [ -z "$THREEWAY_EH_API_URL" ]; then
        echo "Warning: THREEWAY_EH_API_URL not set, skipping webhook call" >&2
        return 1
    fi
    if [ -z "$THREEWAY_EH_TOKEN" ]; then
        echo "Warning: THREEWAY_EH_TOKEN not set, skipping webhook call" >&2
        return 1
    fi
    
    local _url="${THREEWAY_EH_API_URL}${_endpoint}"
    
    curl -s -X POST "$_url" \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $THREEWAY_EH_TOKEN" \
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
    if [ -n "$THREEWAY_EH_API_URL" ] && [ -n "$THREEWAY_EH_TOKEN" ]; then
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
_newcnarrative_chart()
{
	#Create a JSON config with : ```{  "mcpServers": { jgwill-miadi-115-chart": {     "command": "npx", "args": ["-y", "${CNCV}", "--memory-path", "/src/memories/jgwill-miadi-115-chart251212.coaia-narrative.jsonl"] } } }``
	local _target_file="$1"
	local _mcp_name="$2"
	local _memory_path="$3"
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
	copii "$_prompt" $_args "${@:$(($#+1))}"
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


