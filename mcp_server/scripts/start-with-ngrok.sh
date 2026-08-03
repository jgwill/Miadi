#!/bin/bash

# Start Miadi MCP HTTP Server with ngrok tunnel
# Usage: ./scripts/start-with-ngrok.sh [port] [--role <role_name>]

set -e

PORT=3330
ROLE=""

show_help() {
    echo "Usage: ./scripts/start-with-ngrok.sh [port] [--role <role_name>]"
    echo ""
    echo "Options:"
    echo "  -p, --port <port>    The port to run the MCP server on (default: 3330)"
    echo "  --role <role_name>   Select a tool-limiting role for the server"
    echo "  -h, --help           Show this help message"
    echo ""
    echo "Available Roles (from ROLES.md):"
    echo "  🧠 architect    - System architecture, forge, and management"
    echo "  🌸 storyteller  - Narrative creation, performance, and monitoring"
    echo "  🌊 keeper       - Memory, spiral, and data preservation"
    echo "  ⚙️  operator     - Workflow execution and agent coordination"
    echo "  🔍 analyst      - Research, RAG, and database intelligence"
    echo "  🛠️  developer    - Full system access (all 100+ tools)"
    echo "  🌱 minimal      - Core memory operations only"
    echo ""
    echo "Example:"
    echo "  ./scripts/start-with-ngrok.sh 3335 --role architect"
    exit 0
}

# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -h|--help)
            show_help
            ;;
        --role)
            ROLE="$2"
            shift 2
            ;;
        -p|--port)
            PORT="$2"
            shift 2
            ;;
        *)
            if [[ "$1" =~ ^[0-9]+$ ]]; then
                PORT="$1"
            fi
            shift
            ;;
    esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
. .env &>/dev/null || true

echo "🚀 Starting Miadi MCP HTTP Server with ngrok tunnel"
echo "📍 Project directory: $PROJECT_DIR"
echo "🌐 Port: $PORT"
if [[ -n "$ROLE" ]]; then
    echo "🎭 Role: $ROLE"
fi

# Load environment variables.
# The token comes from mcp_server/.env (sourced above) or the process env; the
# portal reads exactly two names and the name states the tier — see
# lib/api-tokens.ts in the portal and .env.example here.
load_environment() {
    if [[ -z "${MIADI_API_TOKEN_WRITER:-}" && -z "${MIADI_API_TOKEN_READER:-}" ]] && [[ -f "$PROJECT_DIR/.env" ]]; then
        set -a
        # shellcheck disable=SC1091
        source "$PROJECT_DIR/.env"
        set +a
    fi

    if [[ -z "${MIADI_API_TOKEN_WRITER:-}" && -z "${MIADI_API_TOKEN_READER:-}" ]]; then
        echo "❌ Error: MIADI_API_TOKEN_WRITER (preferred) or MIADI_API_TOKEN_READER is required"
        echo "💡 Add it to $PROJECT_DIR/.env — see .env.example"
        exit 1
    fi

    if [[ -z "${MIADI_API_TOKEN_WRITER:-}" ]]; then
        echo "⚠️ Reader-tier token only: writes, key listing and forge-state will answer 401"
    fi

    if [[ -z "${MIADI_MCP_API_URL:-}" ]]; then
        echo "⚠️ MIADI_MCP_API_URL not set. Defaulting to http://localhost:3335"
        export MIADI_MCP_API_URL="http://localhost:3335"
    fi
}

# Load environment variables
load_environment

# Build the working server
echo "🔨 Building remote MCP server with REAL TOOLS..."
cd "$PROJECT_DIR"
npm run build

# Start the working server in background
echo "🖥️ Starting remote MCP server on port $PORT..."
export MCP_PORT="$PORT"
if [[ -n "$ROLE" ]]; then
    node dist/index-remote.js --role "$ROLE" &
else
    node dist/index-remote.js &
fi
SERVER_PID=$!

# Wait for server to start
sleep 3

# Check if server is running
if ! curl -s "http://localhost:$PORT/health" > /dev/null; then
    echo "❌ Error: HTTP server failed to start"
    kill $SERVER_PID 2>/dev/null || true
    exit 1
fi

echo "✅ HTTP server started successfully"

# Start ngrok tunnel
echo "🌍 Starting ngrok tunnel..."
if [[ -n "$NGROK_DOMAIN" ]]; then
    echo "📍 Using dedicated domain: $NGROK_DOMAIN"
    ngrok http --url="$NGROK_DOMAIN" $PORT --log=stdout --log-level=info &
else
    echo "📍 Using random domain"
    ngrok http $PORT --log=stdout --log-level=info &
fi
NGROK_PID=$!

# Wait for ngrok to start
sleep 5

# Get ngrok public URL
if [[ -n "$NGROK_DOMAIN" ]]; then
    NGROK_URL="https://$NGROK_DOMAIN"
else
    NGROK_URL=$(curl -s http://localhost:4040/api/tunnels | jq -r '.tunnels[0].public_url' 2>/dev/null || echo "")
fi

if [[ -z "$NGROK_URL" || "$NGROK_URL" == "null" ]]; then
    echo "❌ Error: Failed to get ngrok tunnel URL"
    echo "🔍 Check ngrok web interface at: http://localhost:4040"
    echo "📡 Local server: http://localhost:$PORT"
else
    echo ""
    echo "🎉 Miadi MCP Server is ready!"
    echo "📡 Local URL: http://localhost:$PORT"
    echo "🌍 Public URL: $NGROK_URL"
    echo "🔍 Ngrok Dashboard: http://localhost:4040"
    echo ""
    echo "📋 Remote MCP Client Configuration:"
    echo "   Server URL: $NGROK_URL/mcp"
    echo ""
    echo "   Claude.ai: Add as Remote MCP Server → URL: $NGROK_URL/mcp"
    echo "   VS Code:   settings.json → mcp.servers → url: $NGROK_URL/mcp"
    echo "   npx:       miadi-mcp-remote (local mode, no tunnel needed)"
    echo ""
    echo "🧪 Test:"
    echo "   curl $NGROK_URL/health"
    echo "   curl -X POST $NGROK_URL/mcp -H 'Content-Type: application/json' -d '{\"jsonrpc\":\"2.0\",\"method\":\"initialize\",\"id\":1,\"params\":{\"protocolVersion\":\"2025-03-26\",\"capabilities\":{},\"clientInfo\":{\"name\":\"test\",\"version\":\"1.0\"}}}'"
fi

# Cleanup function
cleanup() {
    echo ""
    echo "🛑 Shutting down..."
    kill $SERVER_PID 2>/dev/null || true
    kill $NGROK_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
    wait $NGROK_PID 2>/dev/null || true
    echo "✅ Cleanup complete"
}

# Handle shutdown signals
trap cleanup SIGINT SIGTERM

echo "🔄 Server running. Press Ctrl+C to stop..."

# Keep script running
wait $SERVER_PID
