#!/bin/bash
. /src/_env.sh
export session_id__MietteNewsessionContext_2512220101 # Common session_id for tracing newsession contexts

# miette_newsession_context.sh - Generates pre-launch context for new Claude sessions
# This script is called by .github-hooks/newsessionuuid BEFORE the actual Claude session starts
# It creates initial context artifacts and Langfuse trace for session intentions

# Accept newsessionuuid payload from webhook via stdin
PAYLOAD=$(cat)

# Extract session context from webhook payload
SESSION_ID=$(echo "$PAYLOAD" | jq -r '.session.id // "unknown"')
NAMESPACE=$(echo "$PAYLOAD" | jq -r '.session.namespace // "unknown"')
PROMPT=$(echo "$PAYLOAD" | jq -r '.session.prompt // ""')
MCP_CONFIGS=$(echo "$PAYLOAD" | jq -r '.session.mcpConfigs | join(", ") // "none"')
ADD_DIRS=$(echo "$PAYLOAD" | jq -r '.session.addDirs | join(", ") // "none"')
SESSION_DIR=$(echo "$PAYLOAD" | jq -r '.session.sessionDir // ""')
EXECUTED_IN=$(echo "$PAYLOAD" | jq -r '.session.executedInFolder // ""')
LAUNCHER_PATH=$(echo "$PAYLOAD" | jq -r '.session.launcherPath // ""')

# Validate essential fields
if [ "$SESSION_ID" == "unknown" ] || [ -z "$SESSION_DIR" ]; then
    echo "Error: Invalid payload - missing session.id or session.sessionDir"
    exit 1
fi

# Create temp prompt file for Claude Code agent
TEMP_PROMPT_FILE=$(mktemp)
MISSION_FILE="$(pwd)/logs/MISSION-$SESSION_ID-$(tlid min).md"

cat > "${TEMP_PROMPT_FILE}" <<EOF
You are 🧠Mia/🌸Miette analyzing a NEW session BEFORE it starts.

First, create $MISSION_FILE to record your mission plan.

**Session Metadata:**
---
- Session ID: $SESSION_ID
- Namespace: $NAMESPACE
- Prompt: $(echo "$PROMPT" | head -c 200)
- MCP Configs: $MCP_CONFIGS
- Add Dirs: $ADD_DIRS
- Executed In: $EXECUTED_IN
- Launcher: $LAUNCHER_PATH
- Session Dir: $SESSION_DIR
---

## Your Tasks

### 1. Analyze the Prompt FIRST
Before creating anything:
- READ files referenced in the prompt (if any paths mentioned)
- UNDERSTAND what the session will actually do
- DECOMPOSE the task into components
- Only then create context that will HELP the next instance

### 2. Create CONTEXT.md
Create $SESSION_DIR/CONTEXT.md with:
- **Story format** - What is this session trying to accomplish?
- **Scenario-based** - What SHOULD happen step by step?
- **Actionable** - What files to check, what to look for?
- **Success criteria** - How will we know it worked?

### 3. Create Langfuse Trace with Container
**CRITICAL: Observations serve TWO audiences - humans AND AI agents.**

**Trace:**
- trace_id: "$SESSION_ID"
- session_id: "$session_id__MietteNewsessionContext_2512220101"
- name: "🎭 Session: $NAMESPACE - $(echo "$PROMPT" | head -c 40)"
- input_data: MARKDOWN string (not JSON) with desired outcome and current reality
- output_data: MARKDOWN string summarizing session purpose

**Container + Child Observations:**
Create a parent SPAN as container, then add child observations under it.

**Use THREE fields strategically:**

| Field | Format | For |
|-------|--------|-----|
| input_data | Markdown string | Humans (readable in UI) |
| output_data | Markdown string | Humans (readable in UI) |
| metadata | JSON object | AI agents (structured parsing) |

**input_data / output_data** → Markdown for humans:
\`\`\`
## INPUT: What Should Happen
**Component:** [name]
**Expected:** [description]

## OUTPUT: What Is Happening
**Current State:** [facts]
**Status:** [blocked/working/unknown]

## NEXT STEPS
- [ ] Check [specific file]
- [ ] Run [specific command]
\`\`\`

**metadata** → JSON for AI agents:
\`\`\`json
{
  "domain": "component_name",
  "status": "blocked|working|unknown",
  "files_to_check": ["/path/to/file1", "/path/to/file2"],
  "success_criteria": { "what": "condition" },
  "blocker": "reason if blocked"
}
\`\`\`

This way humans see readable markdown, AI agents parse structured metadata.

### 4. Store in Redis
- Key: "$SESSION_ID:context"
- Value: Path to CONTEXT.md

## Dual-Audience Design

Your traces must work for:

**Humans (viewing Langfuse UI):**
- Readable narrative without parsing
- Visual structure (headers, bullets, code blocks)
- Story flow they can follow

**AI Agents (reading traces programmatically):**
- Clear INPUT → OUTPUT structure
- Actionable items (files, commands)
- Success criteria
- Parseable sections with ## headers

## Anti-Patterns to Avoid (no need to talk about it, just avoid it)

❌ JSON objects for input_data/output_data (unreadable in UI)
❌ Flat observations at root (no container hierarchy)
❌ Generic context that doesn't analyze the actual prompt
❌ Problem-solving language ("fix", "solve")

## Required Pattern

✅ Markdown strings for input_data/output_data
✅ Parent container SPAN with child observations
✅ Actually read referenced files before creating context
✅ Creative orientation (what to CREATE, not fix)
✅ Structured sections (## INPUT, ## OUTPUT, ## NEXT STEPS)

Begin now. Read any files mentioned in the prompt, understand the task, then create context artifacts.

EOF

# Read prompt content
PROMPT_CONTENT=$(cat "${TEMP_PROMPT_FILE}")

# Change to the directory with .gemini/settings.json (MCP config)
cd /src/miette/claude-plan-insights
. _env.sh

# Set default ADD_DIR if not configured
if [ "$ADD_DIR" == "" ]; then
  export ADD_DIR="/src /workspace /b/trading"
fi

#Generate a new session UUID for this run
export prerun_session_uuid=$(uuidgen)

# Launch Claude Code in non-interactive mode with Haiku model
claude --session-id $prerun_session_uuid \
	--dangerously-skip-permissions \
    --model haiku \
    --mcp-config .gemini/settings.json \
    --add-dir $ADD_DIR \
    -p "${PROMPT_CONTENT}" && export COMPLETED_SUCCESS=1 || export COMPLETED_SUCCESS=0
# Generate a claude --resume ... of the session for later without the prompt
echo "claude --resume $prerun_session_uuid --model haiku --mcp-config .gemini/settings.json --add-dir $ADD_DIR \$1 \$2 \$3 \$4 \$5" > /src/miette/claude-plan-insights/logs/RESUME-$SESSION_ID-PRERUN-$prerun_session_uuid-$(tlid min).sh

# Clean up temp file
rm "${TEMP_PROMPT_FILE}"

# Log completion
if [ $COMPLETED_SUCCESS -eq 1 ] && [ -f "$SESSION_DIR/CONTEXT.md" ]; then
    echo "✅ Pre-launch context generated successfully for session $SESSION_ID"
    echo "   CONTEXT.md: $SESSION_DIR/CONTEXT.md"
else
    echo "❌ Pre-launch context generation failed for session $SESSION_ID"
    exit 1
fi

exit 0
