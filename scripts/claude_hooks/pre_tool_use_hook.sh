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
echo "$input" >> "$output_dir/_claude_PreToolUse.jsonl"

# Extract and save plans from ExitPlanMode
tool_name=$(echo "$input" | jq -r .tool_name)
if [ "$tool_name" = "ExitPlanMode" ]; then
    # Create plans directory
    plans_dir="$output_dir/plans"
    mkdir -p "$plans_dir"
    
    # Generate timestamp in yyMMddHHmm format
    timestamp=$(date +"%y%m%d%H%M")
    
    # Extract plan content
    plan_content=$(echo "$input" | jq -r '.tool_input.plan // empty')
    
    # Only save if plan content exists
    if [ -n "$plan_content" ]; then
        plan_file="$plans_dir/session_${session_id}_${timestamp}.md"
        echo "$plan_content" > "$plan_file"
	 #Add the content of the Plan as observation to the trace
	 #/src/miette/claude-plan-insights/miette_claude_plan_perspective_claude.sh
	 #./miette_claude_plan_perspective.sh

        ((cd /src/miette/claude-plan-insights && \
                ./miette_claude_plan_perspective_claude.sh $plan_file) \
			&& echo "Plan content parsed thru Miette at $(tlid min)" >> "$output_dir/trace.log" || echo "Miette parsing failed at $(tlid min)" >> "$output_dir/trace.log" ) &

    fi
fi
