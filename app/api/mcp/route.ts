import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';

// This is the Next.js API route for MCP integration
// It will be accessible at: https://yourdomain.com/api/mcp

const sessions = new Map<string, any>();

// Simple JWT verification for authentication
function verifyAuthToken(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization');
  if (!authHeader) return false;
  
  const token = authHeader.replace('Bearer ', '');
  const validToken = process.env.MCP_AUTH_TOKEN || process.env.EH_TOKEN;
  
  return token === validToken;
}

// GET /api/mcp - Health check and info
export async function GET(request: NextRequest) {
  // Allow health checks without auth
  if (request.nextUrl.searchParams.get('health') === 'true') {
    return NextResponse.json({
      status: 'healthy',
      server: 'miadi-mcp-nextjs',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      endpoints: {
        mcp: '/api/mcp',
        health: '/api/mcp?health=true'
      }
    });
  }

  // Regular endpoint info requires auth
  if (!verifyAuthToken(request)) {
    return NextResponse.json(
      { error: 'Unauthorized - Bearer token required' },
      { status: 401 }
    );
  }

  return NextResponse.json({
    name: 'miadi-mcp-nextjs',
    version: '1.0.0',
    description: 'Miadi MCP Server integrated in Next.js',
    protocol: 'MCP over HTTP',
    authentication: 'Bearer token',
    endpoints: {
      mcp: '/api/mcp',
      health: '/api/mcp?health=true'
    }
  });
}

// POST /api/mcp - Main MCP endpoint
export async function POST(request: NextRequest) {
  // Verify authentication
  if (!verifyAuthToken(request)) {
    return NextResponse.json(
      { 
        jsonrpc: '2.0',
        error: {
          code: -32001,
          message: 'Unauthorized - Bearer token required in Authorization header'
        },
        id: null
      },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const sessionId = request.headers.get('mcp-session-id') || randomUUID();

    console.log('[MCP] Request:', {
      method: body.method,
      sessionId,
      hasParams: !!body.params
    });

    // Handle MCP protocol methods
    switch (body.method) {
      case 'initialize':
        return handleInitialize(body, sessionId);
      
      case 'tools/list':
        return handleToolsList(body);
      
      case 'tools/call':
        return handleToolCall(body, sessionId);
      
      case 'resources/list':
        return handleResourcesList(body);
      
      case 'prompts/list':
        return handlePromptsList(body);
      
      default:
        return NextResponse.json({
          jsonrpc: '2.0',
          error: {
            code: -32601,
            message: `Method not found: ${body.method}`
          },
          id: body.id
        });
    }
  } catch (error: any) {
    console.error('[MCP] Error:', error);
    return NextResponse.json({
      jsonrpc: '2.0',
      error: {
        code: -32603,
        message: 'Internal error',
        data: error.message
      },
      id: null
    }, { status: 500 });
  }
}

// DELETE /api/mcp - Close session
export async function DELETE(request: NextRequest) {
  if (!verifyAuthToken(request)) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  const sessionId = request.headers.get('mcp-session-id');
  if (sessionId && sessions.has(sessionId)) {
    sessions.delete(sessionId);
    console.log('[MCP] Session closed:', sessionId);
  }

  return NextResponse.json({ success: true });
}

// Handler functions
function handleInitialize(body: any, sessionId: string) {
  const session = {
    id: sessionId,
    initialized: new Date().toISOString(),
    capabilities: body.params?.capabilities || {}
  };
  
  sessions.set(sessionId, session);

  return NextResponse.json({
    jsonrpc: '2.0',
    result: {
      protocolVersion: '2024-11-05',
      capabilities: {
        tools: {},
        resources: {},
        prompts: {}
      },
      serverInfo: {
        name: 'miadi-mcp-nextjs',
        version: '1.0.0'
      }
    },
    id: body.id
  }, {
    headers: {
      'Mcp-Session-Id': sessionId
    }
  });
}

function handleToolsList(body: any) {
  // Import tool definitions from the MCP server
  const tools = [
    {
      name: 'getMemory',
      description: 'Retrieve memory data from Redis',
      inputSchema: {
        type: 'object',
        properties: {
          key: { type: 'string', description: 'The key to retrieve' },
          list: { type: 'boolean', description: 'Set to true to list all keys' },
          pattern: { type: 'string', description: 'Pattern to match when listing keys' },
          type: { 
            type: 'string', 
            enum: ['auto', 'string', 'hash', 'list', 'set', 'zset'],
            description: 'Redis data type to retrieve'
          }
        }
      }
    },
    {
      name: 'storeMemory',
      description: 'Store data in memory with TTL',
      inputSchema: {
        type: 'object',
        properties: {
          key: { type: 'string', description: 'The key to store under' },
          value: { type: 'string', description: 'The value to store' },
          ttl: { type: 'number', description: 'Time to live in seconds' },
          type: {
            type: 'string',
            enum: ['string', 'hash', 'list'],
            description: 'Type of memory to store'
          }
        },
        required: ['key', 'value']
      }
    },
    {
      name: 'scanKeys',
      description: 'Scan Redis keys',
      inputSchema: {
        type: 'object',
        properties: {
          pattern: { type: 'string', description: 'Redis glob pattern (default: "*")' },
          regex: { type: 'string', description: 'Regular expression for matching' },
          limit: { type: 'number', description: 'Maximum keys to return' }
        }
      }
    }
  ];

  return NextResponse.json({
    jsonrpc: '2.0',
    result: { tools },
    id: body.id
  });
}

async function handleToolCall(body: any, sessionId: string) {
  const { name, arguments: args } = body.params;
  
  console.log('[MCP] Tool call:', name, args);

  try {
    // Proxy to the actual API endpoints
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3335';
    const apiToken = process.env.EH_TOKEN;

    let result;
    
    // Route to appropriate API endpoint
    switch (name) {
      case 'getMemory':
      case 'scanKeys':
        const response = await fetch(`${apiUrl}/api/miadi/get-memory`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiToken}`
          },
          body: JSON.stringify(args)
        });
        result = await response.json();
        break;

      case 'storeMemory':
        const storeResponse = await fetch(`${apiUrl}/api/miadi/store-memory`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiToken}`
          },
          body: JSON.stringify(args)
        });
        result = await storeResponse.json();
        break;

      default:
        throw new Error(`Unknown tool: ${name}`);
    }

    return NextResponse.json({
      jsonrpc: '2.0',
      result: {
        content: [{
          type: 'text',
          text: JSON.stringify(result, null, 2)
        }]
      },
      id: body.id
    });

  } catch (error: any) {
    return NextResponse.json({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: `Tool execution error: ${error.message}`
      },
      id: body.id
    });
  }
}

function handleResourcesList(body: any) {
  return NextResponse.json({
    jsonrpc: '2.0',
    result: { resources: [] },
    id: body.id
  });
}

function handlePromptsList(body: any) {
  return NextResponse.json({
    jsonrpc: '2.0',
    result: { prompts: [] },
    id: body.id
  });
}
