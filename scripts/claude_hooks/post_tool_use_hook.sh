#!/bin/bash
input=$(cat -)
session_id=$(echo "$input" | jq -r .session_id)

# Determine base directory - check for /src first, then fallback to current repo location
if [ -d "/src/_sessiondata" ]; then
    base_dir="/src"
else
    # Get script directory and go up two levels to repo root
    script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    base_dir="$(cd "$script_dir/../.." && pwd)"
fi

output_dir="$base_dir/_sessiondata/$session_id"
mkdir -p "$output_dir"
echo "$input" >> "$output_dir/_claude_PostToolUse.jsonl"
echo "$input" >  "$output_dir/last_claude_PostToolUse.json"

# Extract and save plans from ExitPlanMode (with acceptance status)
tool_name=$(echo "$input" | jq -r .tool_name)
if [ "$tool_name" = "ExitPlanMode" ]; then
    # Create plans directory
    plans_dir="$output_dir/plans"
    mkdir -p "$plans_dir"
    
    # Generate timestamp in yyMMddHHmm format
    timestamp=$(date +"%y%m%d%H%M")
    
    # Extract plan content and acceptance status
    plan_content=$(echo "$input" | jq -r '.tool_input.plan // empty')
    is_agent=$(echo "$input" | jq -r '.tool_response.isAgent // "unknown"')
    permission_mode=$(echo "$input" | jq -r '.permission_mode // "unknown"')
    
    # Only save if plan content exists
    if [ -n "$plan_content" ]; then
        plan_file="$plans_dir/session_${session_id}_${timestamp}_accepted.md"
        
        # Add metadata header
        {
            echo "---"
            echo "session_id: $session_id"
            echo "timestamp: $(date -Iseconds)"
            echo "permission_mode: $permission_mode"
            echo "is_agent: $is_agent"
            echo "---"
            echo ""
            echo "$plan_content"
        } > "$plan_file"
	#Add the content of the Plan as observation to the trace ?
	#((cd /src/miette/claude-plan-insights && \
	#	./miette_claude_plan_perspective.sh $plan_file) && echo "Plan content parsed thru Miette at $(tlid min)" >> "$output_dir/trace.log" || echo "Miette parsing failed at $(tlid min)" >> "$output_dir/trace.log" ) &


    fi
fi
