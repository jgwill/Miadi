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

geminiresumelatest()
{
	gemini --resume latest --model $GEMINII_DEFAULT_MODEL
}


export SESSION_ID_PREFIX="session_id_"
export SESSION_ROOT_DIR="/src/_sessiondata"

newsessionuuid() {
#	echo "debug...$(tlid min)."
    local _namespace=""
    local _claude_prompt="<prompt>" # Default prompt
    local _mcp_configs_array=()     # Use array to store multiple paths
    local _add_dirs_array=()        # Use array to store multiple paths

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
    local _session_id=$(uuidgen)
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
    

    #------ FUTURE Calling Webhook for announcing sessions intentions with context and whatever will happen, somehow setup some next steps published of events or something
    # ------
    SESSION_WEBHOOK_URL="http://localhost:5005/webhooks/session/events" #example webhook url
    #curl -X POST -H "Content-Type: application/json" -d "{\"event\": \"new_session\", \"namespace\": \"$_namespace\", \"session_id\": \"$_session_id\", \"prompt\": \"${_claude_prompt}\"}" $SESSION_WEBHOOK_URL
	# 	------
	# 	END FUTURE Calling Webhook for announcing sessions intentions with context and whatever will happen, somehow setup some next steps published of events or something
	#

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
    echo "Usage: newsessionuuid <namespace> [--prompt \"<claude prompt>\"] [--mcp <mcp config paths>] [--add-dir <additional directories>] [--help]"
    echo ""
    echo "  <namespace>          : Required. A unique identifier for the session, used in variable names."
    echo "  --prompt \"<prompt>\" : Optional. The prompt to use for the claude command. Default is \"<prompt>\". "
    echo "                         Must be quoted if it contains spaces."
    echo "  --mcp <paths>      : Optional. Space-separated paths to MCP config files. Default is \"/src/.mcp.coaiapy.env.aetherial.json\"."
    echo "                         Provide multiple paths unquoted (e.g., --mcp path1 path2)."
    echo "  --add-dir <dirs>   : Optional. Space-separated paths to additional directories to include."
    echo "                         Default is the session directory."
    echo "                         Provide multiple directories unquoted (e.g., --add-dir dir1 dir2)."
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



