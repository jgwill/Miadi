#!/bin/bash
# Deploy MCP-enabled Miadi to Vercel with proper configuration

set -e

echo "🚀 Deploying Miadi MCP to Vercel..."
echo ""

# Check if vercel CLI is installed
if ! command -v vercel &> /dev/null; then
    echo "❌ Vercel CLI not found. Install with: npm i -g vercel"
    exit 1
fi

# Check if .env.local exists
if [ ! -f .env.local ]; then
    echo "❌ .env.local not found. Run: pnpm mcp:setup"
    exit 1
fi

# Extract tokens from .env.local
MCP_TOKEN=$(grep "^MCP_AUTH_TOKEN=" .env.local | cut -d'=' -f2)
MIADI_API_TOKEN_WRITER=$(grep "^MIADI_API_TOKEN_WRITER=" .env.local | cut -d'=' -f2)

if [ -z "$MCP_TOKEN" ] || [ -z "$MIADI_API_TOKEN_WRITER" ]; then
    echo "❌ Missing tokens in .env.local"
    exit 1
fi

echo "📋 Configuration found:"
echo "   MCP_AUTH_TOKEN: ${MCP_TOKEN:0:20}..."
echo "   MIADI_API_TOKEN_WRITER: ${MIADI_API_TOKEN_WRITER:0:20}..."
echo ""

# Ask for confirmation
read -p "Deploy to production? (y/N) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "❌ Deployment cancelled"
    exit 1
fi

echo ""
echo "🔧 Setting Vercel environment variables..."

# Set environment variables in Vercel
vercel env add MCP_AUTH_TOKEN production <<< "$MCP_TOKEN" 2>/dev/null || true
vercel env add MIADI_API_TOKEN_WRITER production <<< "$MIADI_API_TOKEN_WRITER" 2>/dev/null || true

echo "✅ Environment variables configured"
echo ""

# Deploy
echo "🚀 Deploying to Vercel..."
DEPLOY_URL=$(vercel --prod --yes | grep -o 'https://[^[:space:]]*' | tail -1)

echo ""
echo "✅ Deployment complete!"
echo ""
echo "📍 Your MCP endpoint:"
echo "   ${DEPLOY_URL}/api/mcp"
echo ""
echo "🔐 Authentication token:"
echo "   Bearer $MCP_TOKEN"
echo ""
echo "📝 Claude.ai Configuration:"
echo '{
  "mcpServers": {
    "miadi": {
      "url": "'${DEPLOY_URL}'/api/mcp",
      "headers": {
        "Authorization": "Bearer '${MCP_TOKEN}'"
      }
    }
  }
}'
echo ""
echo "🧪 Test your endpoint:"
echo "   curl ${DEPLOY_URL}/api/mcp?health=true"
echo ""
echo "✨ Setup complete! Add the configuration above to Claude.ai"
