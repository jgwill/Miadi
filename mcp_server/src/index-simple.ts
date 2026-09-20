#!/usr/bin/env node

import express from 'express';
import cors from 'cors';
import { httpSecurity } from './http-security.js';
import { randomUUID } from 'node:crypto';
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

import { getEnvVar } from './utils.js';
import { memoryTools } from './tools/memory-tools.js';

// Validate environment variables
try {
  // One of the two supported names must carry a value; api-client resolves
  // which tier it is and says so on stderr.
  if (!process.env.MIADI_API_TOKEN_WRITER && !process.env.MIADI_API_TOKEN_READER) {
    throw new Error('MIADI_API_TOKEN_WRITER or MIADI_API_TOKEN_READER is required');
  }
  getEnvVar('EH_API_URL');
  console.log('✅ Environment variables validated');
} catch (error: any) {
  console.error('❌ Environment validation failed:', error.message);
  process.exit(1);
}

// Create MCP server instance - EXACTLY like the guide
const server = new McpServer({
  name: '@miadi/mcp',
  version: '1.4.13'
}, {
  capabilities: {
    tools: {},
    resources: {},
    prompts: {}
  }
});

// DIRECT TOOL REGISTRATION - Following the guide exactly
server.registerTool('collectMemory', {
  description: 'Collect specific memory values by keys',
  inputSchema: {
    keys: z.array(z.string()).describe('Array of memory keys to collect')
  }
}, async ({ keys }) => {
  try {
    console.log('[collectMemory] Called with keys:', keys);
    const result = await memoryTools.collectMemory(keys);
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(result, null, 2)
      }]
    };
  } catch (error: any) {
    console.error('[collectMemory] Error:', error);
    return {
      content: [{
        type: 'text',
        text: `Error: ${error.message}`
      }]
    };
  }
});

server.registerTool('getMemory', {
  description: 'Retrieve memory data from Redis storage',
  inputSchema: {
    key: z.string().describe('Memory key to retrieve'),
    list: z.boolean().optional().describe('List mode'),
    pattern: z.string().optional().describe('Pattern matching'),
    type: z.enum(['auto', 'string', 'hash', 'list', 'set', 'zset']).optional().describe('Redis data type')
  }
}, async ({ key, list, pattern, type }) => {
  try {
    const result = await memoryTools.getMemory(key, list, pattern, type);
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(result, null, 2)
      }]
    };
  } catch (error: any) {
    return {
      content: [{
        type: 'text', 
        text: `Error: ${error.message}`
      }]
    };
  }
});

server.registerTool('gatherMemoryValues', {
  description: 'Gather memory values using pattern matching',
  inputSchema: {
    pattern: z.string().optional().describe('Pattern for key matching'),
    regex: z.string().optional().describe('Regex for key matching'),
    limit: z.number().optional().describe('Maximum number of values'),
    scanLimit: z.number().optional().describe('Maximum keys to scan')
  }
}, async ({ pattern, regex, limit, scanLimit }) => {
  try {
    const result = await memoryTools.gatherMemoryValues(pattern, regex, limit, scanLimit);
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(result, null, 2)
      }]
    };
  } catch (error: any) {
    return {
      content: [{
        type: 'text',
        text: `Error: ${error.message}`
      }]
    };
  }
});

server.registerTool('scanKeys', {
  description: 'Scan Redis keys using pattern matching',
  inputSchema: {
    pattern: z.string().optional().describe('Pattern for key matching'),
    regex: z.string().optional().describe('Regex for key matching'), 
    limit: z.number().optional().describe('Maximum number of keys')
  }
}, async ({ pattern, regex, limit }) => {
  try {
    const result = await memoryTools.scanKeys(pattern, regex, limit);
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(result, null, 2)
      }]
    };
  } catch (error: any) {
    return {
      content: [{
        type: 'text',
        text: `Error: ${error.message}`
      }]
    };
  }
});

// Create Express app - EXACTLY like the guide
const security = httpSecurity();
const app = express();
// Check caller and Origin before parsing a body or allocating a session.
app.use('/mcp', security.authenticate);
const PORT = parseInt(getEnvVar('MCP_PORT', '3330'));

// Essential CORS for Claude.ai - EXACTLY like the guide
app.use(cors({
  origin: security.origins,
  credentials: true,
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Mcp-Session-Id']
}));

app.use(express.json({ limit: '10mb' }));

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    server: '@miadi/mcp',
    version: '1.4.13',
    timestamp: new Date().toISOString()
  });
});

// Session management - EXACTLY like the guide
const transports: { [sessionId: string]: StreamableHTTPServerTransport } = {};

// MCP endpoint handler - EXACTLY like the guide
const handleMcpRequest = async (req: express.Request, res: express.Response) => {
  const sessionId = req.headers['mcp-session-id'] as string | undefined;

  try {
    let currentTransport: StreamableHTTPServerTransport;

    if (sessionId && transports[sessionId]) {
      currentTransport = transports[sessionId];
    } else {
      currentTransport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (sessionId) => {
          console.log(`[MCP] Session initialized: ${sessionId}`);
          transports[sessionId] = currentTransport;
        }
      });

      currentTransport.onclose = () => {
        const sid = currentTransport.sessionId;
        if (sid && transports[sid]) {
          delete transports[sid];
          console.log(`[MCP] Session closed: ${sid}`);
        }
      };

      await server.connect(currentTransport);
    }

    // Let the SDK handle the request - DON'T PARSE JSON-RPC MANUALLY
    await currentTransport.handleRequest(req, res, req.body);

  } catch (error: any) {
    console.error('[MCP] Request error:', error);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        id: req.body?.id || null,
        error: {
          code: -32603,
          message: 'Internal server error'
        }
      });
    }
  }
};

// Set up MCP endpoints - EXACTLY like the guide
app.post('/mcp', handleMcpRequest);
app.get('/mcp', handleMcpRequest);
app.delete('/mcp', handleMcpRequest);

// Start server
app.listen(PORT, security.host, () => {
  console.log(`🚀 Simple MCP Server listening on http://${security.host}:${PORT}`);
  console.log(`📡 MCP endpoint: http://${security.host}:${PORT}/mcp`);
  console.log(`📋 Tools registered: collectMemory, getMemory, gatherMemoryValues, scanKeys`);
});
