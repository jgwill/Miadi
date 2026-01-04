# Miadi MCP Integration for Next.js

This directory contains the MCP (Model Context Protocol) server integration for the Miadi platform, running as a Next.js API route.

## Overview

The MCP endpoint is accessible at: `https://yourdomain.com/api/mcp`

This integrates the standalone MCP server (`mcp_server/`) into the main Next.js application, allowing AI clients like Claude.ai to connect directly to your deployed Miadi instance.

## Authentication

The endpoint requires Bearer token authentication:

```bash
Authorization: Bearer <your-token>
```

The token should be set in your environment variables:
- `MCP_AUTH_TOKEN` (preferred) or
- `EH_TOKEN` (fallback)

## Endpoints

### GET /api/mcp?health=true
Health check endpoint (no auth required)

**Response:**
```json
{
  "status": "healthy",
  "server": "miadi-mcp-nextjs",
  "version": "1.0.0",
  "timestamp": "2026-01-04T07:43:20.457Z"
}
```

### GET /api/mcp
Server information (requires auth)

**Response:**
```json
{
  "name": "miadi-mcp-nextjs",
  "version": "1.0.0",
  "description": "Miadi MCP Server integrated in Next.js",
  "protocol": "MCP over HTTP"
}
```

### POST /api/mcp
Main MCP protocol endpoint (requires auth)

Handles MCP protocol methods:
- `initialize` - Initialize MCP session
- `tools/list` - List available tools
- `tools/call` - Execute a tool
- `resources/list` - List resources
- `prompts/list` - List prompts

### DELETE /api/mcp
Close MCP session (requires auth)

## Connecting from Claude.ai

1. Deploy your Next.js app to a public URL (Vercel, Railway, etc.)

2. Get your MCP endpoint URL:
   ```
   https://your-app.vercel.app/api/mcp
   ```

3. Set up environment variables:
   ```bash
   MCP_AUTH_TOKEN=your-secret-token
   EH_TOKEN=your-miadi-api-token
   ```

4. In Claude.ai settings, add a new MCP server:
   ```json
   {
     "name": "Miadi",
     "url": "https://your-app.vercel.app/api/mcp",
     "headers": {
       "Authorization": "Bearer your-secret-token"
     }
   }
   ```

## Environment Variables

Required:
- `MCP_AUTH_TOKEN` or `EH_TOKEN` - Authentication token for MCP access
- `EH_TOKEN` - Miadi API token for backend calls

Optional:
- `NEXT_PUBLIC_API_URL` - Override API URL (defaults to localhost:3335 in dev)

## Development

Test locally:
```bash
# Start the Next.js dev server
pnpm dev

# Test health check
curl http://localhost:3335/api/mcp?health=true

# Test with auth
curl -X POST http://localhost:3335/api/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-token" \
  -d '{"jsonrpc":"2.0","method":"initialize","params":{},"id":1}'
```

## Architecture

```
┌─────────────────┐
│   Claude.ai     │
│  or AI Client   │
└────────┬────────┘
         │ HTTPS + Bearer Token
         ▼
┌─────────────────────────┐
│  Next.js API Route      │
│  /api/mcp/route.ts      │
├─────────────────────────┤
│  • Auth verification    │
│  • MCP protocol handler │
│  • Session management   │
└────────┬────────────────┘
         │ Internal API calls
         ▼
┌─────────────────────────┐
│  Miadi API Endpoints    │
│  /api/miadi/*           │
├─────────────────────────┤
│  • get-memory           │
│  • store-memory         │
│  • etc.                 │
└─────────────────────────┘
```

## Security Notes

1. **Always use HTTPS in production** - MCP connections must be encrypted
2. **Keep tokens secret** - Never commit tokens to version control
3. **Rotate tokens regularly** - Especially if they may have been exposed
4. **Use environment variables** - Never hardcode credentials
5. **Monitor access logs** - Watch for unusual patterns

## Migrating from Standalone MCP Server

The standalone server in `mcp_server/` can still be used independently via stdio or HTTP on port 3330. This Next.js integration provides:

- **Same deployment** - No separate server needed
- **Unified authentication** - Uses same token system
- **Better scaling** - Leverages Next.js/Vercel infrastructure
- **Simpler ops** - One service to manage

To continue using standalone:
```bash
cd mcp_server
npm run start:remote  # Port 3330
```

## Troubleshooting

**401 Unauthorized**
- Check `Authorization: Bearer <token>` header is present
- Verify `MCP_AUTH_TOKEN` or `EH_TOKEN` is set in environment

**500 Internal Error**
- Check backend API is running and accessible
- Verify `EH_TOKEN` is valid for API calls
- Check logs for detailed error messages

**Connection timeout**
- Verify your deployment is publicly accessible
- Check firewall/security group settings
- Test health endpoint first

## Next Steps

1. Add more tool implementations from `mcp_server/src/tools/`
2. Implement streaming responses for long-running operations
3. Add rate limiting and usage tracking
4. Implement tool categories/filtering
5. Add comprehensive error handling and retry logic
