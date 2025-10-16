# MCP Learning Notes - Official Implementation Analysis

## 🎯 Key Insight: I Completely Overcomplicated This

After studying the official MCP TypeScript SDK examples, I realize I diverged massively from the intended design patterns.

## ✅ Official MCP Server Pattern (Simple & Correct)

### Basic Structure
```typescript
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

const server = new McpServer({
  name: "my-server",
  version: "1.0.0",
});

// Register tools directly
server.registerTool(
  "tool-name",
  {
    description: "Tool description",
    inputSchema: {
      param: z.string().describe("Parameter description"),
    },
  },
  async ({ param }) => {
    // Tool implementation
    return {
      content: [{
        type: 'text',
        text: `Result: ${param}`
      }]
    };
  }
);

// Connect transport
const transport = new StdioServerTransport();
await server.connect(transport);
```

### For HTTP (Remote Servers)
```typescript
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

const transport = new StreamableHTTPServerTransport({
  sessionIdGenerator: () => randomUUID(),
});

await server.connect(transport);
```

## ❌ What I Did Wrong

### 1. Custom HTTP Transport Layer
- **Wrong**: Built custom Express.js HTTP handling with manual JSON-RPC parsing
- **Right**: Use `StreamableHTTPServerTransport` from the SDK

### 2. Complex Tool Registry System  
- **Wrong**: Created elaborate `ToolRegistry` class with environment-based selection
- **Right**: Register tools directly on the server instance

### 3. Manual OAuth Implementation
- **Wrong**: Built custom OAuth 2.1 Resource Server with JWT middleware
- **Right**: Use SDK's built-in OAuth support with `requireBearerAuth` middleware

### 4. Custom Authorization Logic
- **Wrong**: Custom bearer token validation and user access control
- **Right**: Use official OAuth metadata and auth routers from SDK

## ✅ Correct MCP OAuth Pattern

```typescript
import { requireBearerAuth } from "@modelcontextprotocol/sdk/server/auth/middleware/bearerAuth.js";
import { mcpAuthMetadataRouter } from "@modelcontextprotocol/sdk/server/auth/router.js";

// Set up OAuth metadata routes
app.use(mcpAuthMetadataRouter({
  oauthMetadata,
  resourceServerUrl: mcpServerUrl,
  scopesSupported: ['mcp:tools'],
  resourceName: 'My MCP Server',
}));

// Add auth middleware
const authMiddleware = requireBearerAuth({
  verifier: tokenVerifier,
  requiredScopes: [],
  resourceMetadataUrl: getOAuthProtectedResourceMetadataUrl(mcpServerUrl),
});

app.post('/mcp', authMiddleware, mcpPostHandler);
```

## 🔍 MCP Specification Insights

### Third-Party Authorization Flow Requirements:

1. **Session Binding**: MCP server must maintain secure mapping between third-party tokens and MCP tokens
2. **Token Validation**: Validate third-party token status before honoring MCP tokens  
3. **Lifecycle Management**: Handle token expiration and renewal
4. **Security**: Validate redirect URIs, securely store credentials, implement timeouts

### Key Point: Claude.ai as Third-Party
When Claude.ai connects to MCP servers, it acts as the third-party authorization provider. The MCP server should:
- Accept Claude.ai's OAuth tokens
- Validate them against Claude.ai's auth endpoints
- Map them to internal session state

## 🚀 Correct Implementation Strategy

### For Miadi MCP Server:

1. **Use SDK's StreamableHTTPServerTransport**
   - Handles HTTP/JSON-RPC protocol correctly
   - Supports session management and resumability
   - Built-in SSE (Server-Sent Events) support

2. **Register Tools Directly**
   ```typescript
   server.registerTool("miadi-get-memory", {
     description: "Retrieve memory from Miadi API",
     inputSchema: { key: z.string() }
   }, async ({ key }) => {
     const result = await miadiAPI.getMemory(key);
     return { content: [{ type: 'text', text: JSON.stringify(result) }] };
   });
   ```

3. **Use Official OAuth Integration**
   - SDK provides `mcpAuthMetadataRouter` for OAuth discovery
   - `requireBearerAuth` middleware for token validation
   - Built-in resource server metadata generation

4. **Simple Express Setup**
   ```typescript
   const app = express();
   app.use(cors({ origin: ['https://claude.ai'] }));
   
   // OAuth metadata routes
   app.use(mcpAuthMetadataRouter(...));
   
   // MCP endpoint with auth
   app.post('/mcp', authMiddleware, async (req, res) => {
     await transport.handleRequest(req, res, req.body);
   });
   ```

## 📊 Complexity Comparison

| Aspect | My Implementation | Official Pattern |
|--------|------------------|------------------|
| HTTP Transport | 400+ lines custom | Use SDK transport |
| Tool Registration | Complex registry system | Direct registration |
| OAuth | Custom JWT middleware | SDK auth middleware |
| JSON-RPC | Manual parsing/handling | SDK handles automatically |
| Session Management | Custom implementation | Built-in with transport |
| Error Handling | Custom error responses | SDK standard responses |

## 🎯 Next Actions

1. **Rebuild using official patterns**
2. **Use StreamableHTTPServerTransport** 
3. **Register Miadi tools directly**
4. **Implement OAuth using SDK middleware**
5. **Test with Claude.ai connectors**

## 💡 Key Learnings

1. **Follow the SDK patterns** - Don't reinvent the wheel
2. **MCP handles transport complexity** - Focus on tool logic
3. **OAuth is standardized** - Use provided middleware
4. **Simplicity wins** - Official examples are ~200 lines total
5. **Trust the framework** - MCP SDK handles protocol details correctly

The official examples show that a working MCP server should be **simple, focused, and leverage the SDK's built-in capabilities** rather than building custom infrastructure.