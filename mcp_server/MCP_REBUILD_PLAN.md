# MCP Rebuild Plan - Official SDK Implementation

## 🎯 Objective
Rebuild Miadi MCP server using **official MCP TypeScript SDK patterns** to create a working Claude.ai connector.

## 📋 Action Plan

### Phase 1: SDK-Based HTTP Server (IMMEDIATE)
**Target**: Working HTTP MCP server using official patterns
**Duration**: 2-3 hours

#### 1.1 Install Proper Dependencies
```bash
npm install express cors
# Remove unnecessary deps: jsonwebtoken, passport, etc.
```

#### 1.2 Create Official MCP HTTP Server
- **File**: `src/index-official.ts`
- **Pattern**: Use `StreamableHTTPServerTransport` from SDK
- **Reference**: `/tmp_modelcontextprotocol-typescript-sdk/src/examples/server/simpleStreamableHttp.ts`

#### 1.3 Register Miadi Tools Directly
- Import existing tool modules: `memory-tools.ts`, `session-tools.ts`, etc.
- Use `server.registerTool()` instead of complex registry
- Convert each tool to proper MCP format

#### 1.4 Simple Express Setup
- Basic Express app with CORS for Claude.ai
- Single `/mcp` endpoint using `transport.handleRequest()`
- No custom JSON-RPC parsing - let SDK handle it

### Phase 2: OAuth Integration (SECONDARY)
**Target**: Proper OAuth using SDK middleware
**Duration**: 1-2 hours

#### 2.1 SDK Auth Middleware
- Use `requireBearerAuth` from SDK
- Use `mcpAuthMetadataRouter` for OAuth discovery
- No custom JWT implementation

#### 2.2 Token Verification
- Implement simple token verifier for development
- Later: integrate with actual Claude.ai OAuth

### Phase 3: Testing & Deployment (FINAL)
**Target**: Working Claude.ai connector
**Duration**: 1 hour

#### 3.1 Test with ngrok
- Update `start-with-ngrok.sh` to use official server
- Test OAuth discovery endpoints
- Verify tool calls work

#### 3.2 Claude.ai Integration
- Add connector in Claude.ai settings
- Test actual tool calls
- Document working configuration

## 📁 File Structure (After Rebuild)

```
src/
├── index-official.ts          # Main HTTP server (SDK-based)
├── tools/                     # Existing tool implementations  
│   ├── memory-tools.ts        # (Keep as-is)
│   ├── session-tools.ts       # (Keep as-is)
│   └── ...                    # (Keep other tool files)
├── utils.ts                   # Clean utilities (keep minimal)
└── types.ts                   # API types (keep as-is)

scripts/
└── start-official.sh          # Launch script for official server

package.json                   # Clean dependencies
```

## 🚫 What We're Removing
- `src/http-transport.ts` ❌ (Custom transport)
- `src/tool-registry.ts` ❌ (Complex registry)
- `src/oauth/` directory ❌ (Custom OAuth)
- All `index-*.ts` variants ❌ (Failed attempts)
- Express middleware complexity ❌ (Use SDK)

## ✅ What We're Keeping
- `src/tools/*.ts` ✅ (Existing tool implementations)
- `src/api-client.ts` ✅ (Miadi API client)
- `src/types.ts` ✅ (Type definitions)
- `src/utils.ts` ✅ (Basic utilities only)

## 📖 Implementation Reference

### Official SDK Pattern
```typescript
// From official example
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

const server = new McpServer({
  name: 'miadi-mcp-server',
  version: '1.0.0'
});

// Register tools directly
server.registerTool('miadi-get-memory', {
  description: 'Retrieve memory from Miadi API',
  inputSchema: {
    key: z.string().describe('Memory key to retrieve'),
  }
}, async ({ key }) => {
  const result = await miadiAPI.getMemory(key);
  return {
    content: [{
      type: 'text',
      text: JSON.stringify(result, null, 2)
    }]
  };
});

// Use SDK transport
const transport = new StreamableHTTPServerTransport({
  sessionIdGenerator: () => randomUUID(),
});

await server.connect(transport);

// Simple Express setup
app.post('/mcp', async (req, res) => {
  await transport.handleRequest(req, res, req.body);
});
```

### Target Implementation Size
- **Main server file**: ~100-150 lines
- **Total implementation**: ~300 lines (vs 1,600+ before)
- **Dependencies**: Minimal (express, cors, MCP SDK)

## 🔗 Success Criteria

1. ✅ Server starts without errors
2. ✅ ngrok tunnel connects successfully 
3. ✅ Claude.ai discovers OAuth endpoints
4. ✅ Claude.ai connector adds successfully
5. ✅ At least one Miadi tool call works
6. ✅ All 26+ tools available and functional

## ⚡ Immediate Next Steps

1. **Create `src/index-official.ts`** using SDK patterns
2. **Update `package.json`** with clean scripts
3. **Create `scripts/start-official.sh`** for deployment
4. **Test basic server startup**
5. **Add tool registration**
6. **Test with ngrok + Claude.ai**

## 📚 References
- Official SDK: `/tmp_modelcontextprotocol-typescript-sdk/src/examples/server/`
- MCP Spec: https://modelcontextprotocol.io/specification/
- Learning Notes: `./MCP_LEARNING_NOTES.md`