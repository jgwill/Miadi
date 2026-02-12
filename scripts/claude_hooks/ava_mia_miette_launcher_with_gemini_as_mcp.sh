#!/bin/bash

# scripts/ava_mia_miette_launcher_with_gemini_as_mcp.sh
# This script launches Claude with Gemini as a stdio-based Micro-Controller Platform (MCP)
# for the purpose of advanced narrative tracing.

set -e

# --- Configuration ---
SRC_DIR="/a/src"
GEMINI_MCP_SERVER_DIR="$SRC_DIR/mcpfuse/gemini-as-mcp-in-claude/exercise_1_mcp_server_from_openapi_specs"
SERVER_ENTRYPOINT="$GEMINI_MCP_SERVER_DIR/dist/index.js"
TEMP_MCP_CONFIG=""

# --- Cleanup Function ---
cleanup() {
    echo "Performing cleanup..."
    if [ -f "$TEMP_MCP_CONFIG" ];
    then
        echo "Removing temporary MCP config: $TEMP_MCP_CONFIG"
        rm -f "$TEMP_MCP_CONFIG"
    fi
    echo "Cleanup complete."
}

# Trap EXIT signal to ensure cleanup runs.
trap cleanup EXIT

# --- Main Script ---

# 1. Build the Gemini MCP Server
echo "Navigating to $GEMINI_MCP_SERVER_DIR to build the server..."
cd "$GEMINI_MCP_SERVER_DIR" || { echo "Failed to navigate to server directory. Aborting."; exit 1; }

if [ ! -f "$SERVER_ENTRYPOINT" ]; then
    echo "Server entrypoint not found at $SERVER_ENTRYPOINT. Running 'npm run build'..."
    npm install # Ensure dependencies are installed
    npm run build
    if [ ! -f "$SERVER_ENTRYPOINT" ]; then
        echo "Server build failed. Aborting."
        exit 1
    fi
    echo "Server built successfully."
else
    echo "Server entrypoint already exists. Skipping build."
fi


# 2. Generate Dynamic MCP Configuration for stdio transport
echo "Generating temporary MCP configuration for stdio transport..."
TEMP_MCP_CONFIG=$(mktemp)
# The server name 'gemini_mcp' is how we will reference it in prompts.
cat > "$TEMP_MCP_CONFIG" <<EOF
{
  "mcpServers": {
    "gemini_mcp": {
      "type": "stdio",
      "command": "node",
      "args": [
        "$SERVER_ENTRYPOINT"
      ],
      "env": {}
    }
  }
}
EOF
echo "Dynamic MCP config created at: $TEMP_MCP_CONFIG"
# Adding a cat here for debugging purposes
echo "--- MCP Config Content ---"
cat "$TEMP_MCP_CONFIG"
echo "--------------------------"


# 3. Launch Claude with Gemini MCP
# This section prepares and launches Claude with a prompt aimed at narrative tracing.
# This prompt is a placeholder and would be made more dynamic in a real integration.
CLAUDE_PROMPT="You are an agent of narrative insight. Your goal is to analyze session data and produce a rich, narrative trace. You have access to a toolset via the 'gemini_mcp' server. Your first step is to interrogate this MCP to understand its capabilities. Use the 'mcp_list_tools' command on the 'gemini_mcp' server and show the result."

echo "Launching Claude with the Gemini MCP for narrative tracing..."

# The actual claude command invocation.
# This will launch the MCP server as a subprocess.
claude --model haiku \
       --mcp-config "$TEMP_MCP_CONFIG" \
       -p "$CLAUDE_PROMPT"

echo "Claude session finished."


# 4. Future Integration with Claude Hooks
# This script can be triggered by a Claude hook (e.g., 'post_tool_use_hook.sh').
# The hook would pass context (like a session_id or file paths) as arguments to this script.
# This script would then use that context to generate a more specific, dynamic prompt for Claude,
# enabling automated analysis and tracing of specific events in a parent Claude session.

# The script will now exit, and the 'trap' will trigger the cleanup function.
echo "Script finished. Exiting."
