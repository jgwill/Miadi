# Miadi MCP Integration Quick Start

## What is this?

The Miadi MCP (Model Context Protocol) integration allows AI clients like Claude.ai to connect directly to your Miadi platform via a standardized protocol.

## Quick Start

### 1. Setup

```bash
# Run the setup script
pnpm mcp:setup

# This creates .env.local with a secure token
# Edit .env.local and add your EH_TOKEN
```

### 2. Start Server

```bash
# Development
pnpm dev

# Production
pnpm start
```

### 3. Test Connection

```bash
# Health check
pnpm mcp:test

# Or manually:
curl http://localhost:3335/api/mcp?health=true
```

### 4. Connect from Claude.ai

When your app is deployed (e.g., on Vercel):

1. Get your deployment URL: `https://your-app.vercel.app`

2. Find your MCP_AUTH_TOKEN in `.env.local` (or Vercel env vars)

3. In Claude.ai → Settings → MCP Servers → Add Server:
   ```json
   {
     "name": "Miadi",
     "url": "https://your-app.vercel.app/api/mcp",
     "headers": {
       "Authorization": "Bearer YOUR_MCP_AUTH_TOKEN"
     }
   }
   ```

## Environment Variables

Add to `.env.local` (dev) or Vercel Environment Variables (prod):

```bash
# Required
MCP_AUTH_TOKEN=<generate via pnpm mcp:setup>
EH_TOKEN=<your-miadi-api-token>
EH_API_URL=http://localhost:3335  # or your prod URL

# Optional
NEXT_PUBLIC_API_URL=http://localhost:3335
```

## Available Tools

The MCP endpoint exposes these Miadi tools:

- `getMemory` - Retrieve data from Redis
- `storeMemory` - Store data with TTL
- `scanKeys` - Search Redis keys

More tools from `mcp_server/` can be added incrementally.

## Testing with curl

```bash
# Health check (no auth)
curl http://localhost:3335/api/mcp?health=true

# Initialize session
curl -X POST http://localhost:3335/api/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "jsonrpc": "2.0",
    "method": "initialize",
    "params": {"capabilities": {}},
    "id": 1
  }'

# List tools
curl -X POST http://localhost:3335/api/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "jsonrpc": "2.0",
    "method": "tools/list",
    "params": {},
    "id": 2
  }'

# Call a tool
curl -X POST http://localhost:3335/api/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "jsonrpc": "2.0",
    "method": "tools/call",
    "params": {
      "name": "scanKeys",
      "arguments": {"pattern": "*", "limit": 10}
    },
    "id": 3
  }'
```

## Architecture

```
Claude.ai → HTTPS + Auth → /api/mcp → Miadi APIs → Redis/Services
```

The MCP endpoint acts as a protocol adapter, translating MCP calls into Miadi API calls.

## Production Deployment

### Vercel (Recommended)

1. Deploy: `vercel --prod`

2. Set environment variables in Vercel dashboard:
   - `MCP_AUTH_TOKEN`
   - `EH_TOKEN`
   - `EH_API_URL` (your production URL)

3. Your MCP endpoint: `https://your-app.vercel.app/api/mcp`

### Other Platforms

Same process - ensure environment variables are set and HTTPS is enabled.

## Security

- ✅ Bearer token authentication required
- ✅ HTTPS in production (automatic on Vercel)
- ✅ Tokens in environment variables only
- ✅ Session isolation
- ⚠️ Rotate tokens if exposed
- ⚠️ Monitor access logs

## Troubleshooting

**401 Unauthorized**
→ Check Authorization header has correct Bearer token

**Connection refused**
→ Verify server is running: `pnpm dev` or `pnpm start`

**Tool execution fails**
→ Check EH_TOKEN is set and valid
→ Check backend API is accessible

## Documentation

- Full docs: `app/api/mcp/README.md`
- Standalone MCP server: `mcp_server/README.md`
- MCP protocol: https://spec.modelcontextprotocol.io

## Next Steps

1. Deploy to production
2. Add more tools from `mcp_server/src/tools/`
3. Configure Claude.ai connection
4. Start using Miadi tools in Claude conversations!
