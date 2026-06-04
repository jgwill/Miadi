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

# Load environment variables with fallback strategy
load_environment() {
    # First check if already set
    if [[ -n "$EH_TOKEN" && -n "$EH_API_URL" ]]; then
        echo "✅ Using existing environment variables"
        return 0
    fi
    
    # Try to source $HOME/.env if it exists
    if [[ -f "$HOME/.env" ]]; then
        echo "🔍 Loading environment from $HOME/.env"
        set -a  # Automatically export all variables
        source "$HOME/.env"
        set +a  # Turn off automatic export
        
        # Check again after sourcing
        if [[ -n "$EH_TOKEN" && -n "$EH_API_URL" ]]; then
            echo "✅ Environment variables loaded from $HOME/.env"
            return 0
        fi
    fi
    
    # Final validation
    if [[ -z "$EH_TOKEN" ]]; then
        echo "❌ Error: EH_TOKEN environment variable is required"
        echo "💡 Either export EH_TOKEN or add it to $HOME/.env"
        exit 1
    fi

    if [[ -z "$EH_API_URL" ]]; then
        echo "❌ Error: EH_API_URL environment variable is required"
        echo "💡 Either export EH_API_URL or add it to $HOME/.env"
        exit 1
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
    echo "   npx:       miadi-mcp-server-remote (local mode, no tunnel needed)"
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
