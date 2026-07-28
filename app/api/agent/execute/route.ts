import { NextRequest, NextResponse } from 'next/server';
import { kv } from '@vercel/kv';

import { trace } from '@/lib/tracer';
import { claudeCodeExecutor, AgentExecutionRequest, AgentExecutionResponse } from '@/lib/claude-code-executor';

// Vercel Pro plan allows max 60 seconds for API routes
export const maxDuration = 60;

/**
 * Agent Execution API
 *
 * Allows agents to execute tasks on the server using Claude Agent SDK
 *
 * POST /api/agent/execute
 *
 * Request Body:
 * {
 *   "agentType": "storytelling" | "research" | "analysis" | "code-review",
 *   "task": "Description of the task to execute",
 *   "context": {
 *     "storyId": "optional story ID for context",
 *     "diaryId": "optional diary entry ID",
 *     "spiralKey": "optional spiral memory key"
 *   },
 *   "streaming": boolean (default: false),
 *   "options": {
 *     "maxTurns": number (default: 10),
 *     "temperature": number (default: 1.0),
 *     "mcpServers": string[] (which MCP servers to enable)
 *   }
 * }
 *
 * `allowedTools` is NOT part of this contract. The tool set handed to the
 * spawned CLI is decided server-side — see SERVER_ALLOWED_TOOLS in
 * lib/claude-code-executor.ts. Ref: jgwill/Miadi#564
 *
 * Requires a writer bearer token in production. Ref: jgwill/Miadi#564
 *
 * Response:
 * {
 *   "executionId": "uuid",
 *   "status": "pending" | "running" | "completed" | "error",
 *   "result": { ... } (when completed),
 *   "error": "..." (if error),
 *   "streamUrl": "/api/agent/stream/{executionId}" (if streaming)
 * }
 */

// Types now imported from lib/agent-executor.ts

// System prompts now handled in AgentExecutor class with full persona mapping

// Valid agent types
const VALID_AGENT_TYPES = ['storytelling', 'research', 'analysis', 'code-review'];

/**
 * Writer gate. Same shape as `app/api/stc/steer` and `app/api/tide/steer`:
 * enforced in production, loud warning and continue outside it so local
 * development keeps working. Accepts the same tokens as `lib/auth-utils.ts`.
 *
 * This is the sharpest edge in the whole app. POST here reaches
 * `spawn('claude', ['--print', …, task])` with a caller-supplied prompt, and
 * port 3335 is published through an ngrok tunnel — so an ungated POST is remote
 * command execution by way of an agent. It is inert today only because `claude`
 * is absent from the server's PATH, which is an accident, not a control.
 *
 * The gate runs before the body is read: the checked property must not depend
 * on attacker-supplied input.
 *
 * Ref: jgwill/Miadi#564
 */
function isAuthorizedWriter(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : undefined;
  return Boolean(
    token && (token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN),
  );
}

/**
 * Validate and *reconstruct* the request.
 *
 * The old implementation ended in `return body as AgentExecutionRequest`, which
 * handed the raw parsed body straight to the executor — every field a caller
 * invented travelled with it. Two of those fields mattered: `options.allowedTools`
 * (the CLI's permission grant, now decided server-side) and arbitrary `context`
 * keys, which `getSystemPrompt` interpolates into the system prompt verbatim.
 *
 * Rebuilding field by field means an unknown key cannot reach the CLI at all.
 * Ref: jgwill/Miadi#564
 */
function validateRequest(body: any): AgentExecutionRequest | null {
  if (!body || typeof body !== 'object') {
    return null;
  }
  if (!body.agentType || !VALID_AGENT_TYPES.includes(body.agentType)) {
    return null;
  }
  if (!body.task || typeof body.task !== 'string' || body.task.trim().length === 0) {
    return null;
  }

  const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
  const num = (v: unknown): number | undefined => (typeof v === 'number' ? v : undefined);

  const rawContext = body.context && typeof body.context === 'object' ? body.context : undefined;
  const rawOptions = body.options && typeof body.options === 'object' ? body.options : undefined;

  return {
    agentType: body.agentType,
    task: body.task,
    context: rawContext && {
      storyId: str(rawContext.storyId),
      diaryId: str(rawContext.diaryId),
      spiralKey: str(rawContext.spiralKey),
      sessionId: str(rawContext.sessionId),
    },
    streaming: Boolean(body.streaming),
    options: rawOptions && {
      maxTurns: num(rawOptions.maxTurns),
      temperature: num(rawOptions.temperature),
      mcpServers: Array.isArray(rawOptions.mcpServers)
        ? rawOptions.mcpServers.filter((s: unknown): s is string => typeof s === 'string')
        : undefined,
    },
  };
}

// Generate execution ID
function generateExecutionId(): string {
  return `agent-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

// No longer needed - AgentExecutor handles execution

export async function POST(request: NextRequest) {
  if (!isAuthorizedWriter(request)) {
    if (process.env.NODE_ENV === 'production') {
      trace('agent.execute.unauthorized', { source: 'http' });
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Writer token required to execute an agent' },
        { status: 401, headers: { 'WWW-Authenticate': 'Bearer' } },
      );
    }
    // Outside production, serve the request but make the gap audible rather
    // than silent — this is the line that tells us a caller needs the header.
    console.warn('[agent/execute] unauthenticated agent execution accepted (NODE_ENV != production)');
  }

  try {
    const body = await request.json();
    const validatedRequest = validateRequest(body);

    if (!validatedRequest) {
      return NextResponse.json(
        { error: 'Invalid request. Required: agentType, task' },
        { status: 400 }
      );
    }

    const { agentType, task, context, streaming, options } = validatedRequest;

    // If streaming requested, return stream URL immediately
    if (streaming) {
      const executionId = generateExecutionId();

      // Store execution metadata in Redis
      await kv.set(`Agent.Execution.${executionId}`, JSON.stringify({
        executionId,
        agentType,
        task,
        context,
        status: 'pending',
        createdAt: new Date().toISOString(),
        streaming: true
      }), { ex: 3600 }); // Expire after 1 hour

      // Start execution in background (will be handled by stream endpoint)
      // The stream endpoint will actually execute the agent
      return NextResponse.json({
        executionId,
        status: 'pending',
        streamUrl: `/api/agent/stream/${executionId}`
      } as AgentExecutionResponse);
    }

    // Synchronous execution using ClaudeCodeExecutor
    try {
      const executionResponse = await claudeCodeExecutor.execute(validatedRequest);

      // Store result in Redis for potential later retrieval
      await kv.set(`Agent.Result.${executionResponse.executionId}`, JSON.stringify({
        status: executionResponse.status,
        result: executionResponse.result,
        error: executionResponse.error,
        completedAt: new Date().toISOString()
      }), { ex: 3600 });

      // Return response
      if (executionResponse.status === 'error') {
        return NextResponse.json(executionResponse, { status: 500 });
      }

      return NextResponse.json(executionResponse);

    } catch (error: any) {
      console.error('Agent execution error:', error);
      return NextResponse.json({
        executionId: 'unknown',
        status: 'error',
        error: error.message || 'Unknown error occurred'
      } as AgentExecutionResponse, { status: 500 });
    }

  } catch (error: any) {
    return NextResponse.json(
      { error: `Server error: ${error.message}` },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return NextResponse.json({
    message: 'Agent Execution API',
    version: '2.0.0',
    architecture: 'TypeScript SDK with MCP support',
    endpoints: {
      execute: 'POST /api/agent/execute',
      stream: 'GET /api/agent/stream/{executionId}',
      status: 'GET /api/agent/status/{executionId}'
    },
    agentTypes: VALID_AGENT_TYPES,
    personas: {
      storytelling: 'ava-companion',
      research: 'william-sourcewalker',
      analysis: 'mia-recursive-architect',
      'code-review': 'linka-sparkweaver'
    },
    mcpServers: ['coaiapy', 'session-insights', 'miadi'],
    documentation: '/docs/apis/agent-execution.yml'
  });
}
