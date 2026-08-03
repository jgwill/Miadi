#!/bin/bash
# Setup script for Miadi MCP Integration

set -e

echo "🔧 Setting up Miadi MCP Integration..."

# Check if .env.local exists
if [ ! -f .env.local ]; then
    echo "📝 Creating .env.local from .env.mcp.example..."
    cp .env.mcp.example .env.local
    
    # Generate a random token
    TOKEN=$(openssl rand -base64 32 | tr -d "=+/" | cut -c1-43)
    
    # Update the token in .env.local
    if [[ "$OSTYPE" == "darwin"* ]]; then
        sed -i '' "s/your-secure-random-token-change-this/${TOKEN}/" .env.local
    else
        sed -i "s/your-secure-random-token-change-this/${TOKEN}/" .env.local
    fi
    
    echo "✅ Created .env.local with random MCP_AUTH_TOKEN"
    echo "⚠️  Please update MIADI_API_TOKEN_WRITER with your actual Miadi API token"
else
    echo "ℹ️  .env.local already exists, skipping..."
fi

# Check if we need to prompt for MIADI_API_TOKEN_WRITER
if ! grep -q "MIADI_API_TOKEN_WRITER=your-miadi-api-token" .env.local 2>/dev/null && \
   ! grep -q "MIADI_API_TOKEN_WRITER=$" .env.local 2>/dev/null; then
    echo "✅ MIADI_API_TOKEN_WRITER appears to be configured"
else
    echo ""
    echo "⚠️  WARNING: You need to configure MIADI_API_TOKEN_WRITER in .env.local"
    echo "   Edit .env.local and replace 'your-miadi-api-token' with your actual token"
fi

echo ""
echo "✨ Setup complete!"
echo ""
echo "Next steps:"
echo "1. Review and update .env.local with your tokens"
echo "2. Start the dev server: pnpm dev"
echo "3. Test MCP endpoint: curl http://localhost:3335/api/mcp?health=true"
echo ""
echo "Your MCP endpoint will be at:"
echo "  Local:  http://localhost:3335/api/mcp"
echo "  Prod:   https://your-domain.com/api/mcp"
echo ""
echo "For Claude.ai configuration, see: app/api/mcp/README.md"
