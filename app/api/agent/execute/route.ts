import { NextRequest, NextResponse, after } from 'next/server';
import { kv } from '@vercel/kv';
import { claudeCodeExecutor, AgentExecutionRequest, AgentExecutionResponse, AGENT_TYPE_TO_PERSONA } from '@/lib/claude-code-executor';
import { harvestExchange, isHonchoEnabled, recallForPersona, sessionContext } from '@/lib/honcho-memory';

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
 *     "allowedTools": string[] (default: ["Read", "Write", "Bash", "Grep"])
 *   }
 * }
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

// Validate request
function validateRequest(body: any): AgentExecutionRequest | null {
  if (!body.agentType || !VALID_AGENT_TYPES.includes(body.agentType)) {
    return null;
  }
  if (!body.task || typeof body.task !== 'string' || body.task.trim().length === 0) {
    return null;
  }
  return body as AgentExecutionRequest;
}

// Generate execution ID
function generateExecutionId(): string {
  return `agent-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

// No longer needed - AgentExecutor handles execution

export async function POST(request: NextRequest) {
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
    const personaId = AGENT_TYPE_TO_PERSONA[agentType] || 'mia-recursive-architect';

    // Session-resume injection: surface remembered context before execution.
    // Default path is session.context() (no LLM); HONCHO_RECALL_MODE=dialectic
    // switches to a dialectic query at minimal reasoning.
    if (isHonchoEnabled() && context?.sessionId) {
      const memory =
        process.env.HONCHO_RECALL_MODE === 'dialectic'
          ? (await recallForPersona(personaId, task, {
              sessionId: context.sessionId,
              reasoningLevel: 'minimal',
            }))?.content
          : await sessionContext(context.sessionId, { tokens: 1500 });
      if (memory) {
        validatedRequest.context = { ...context, memoryContext: memory };
      }
    }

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

      // Exchange harvest: persist the task/output pair to Honcho after the
      // response is sent (never delays the caller; fail-open inside)
      if (executionResponse.status === 'completed' && context?.sessionId) {
        const sessionId = context.sessionId;
        after(() =>
          harvestExchange({
            agentSessionId: sessionId,
            personaId,
            task,
            output: executionResponse.result?.output ?? '',
            metadata: { executionId: executionResponse.executionId, agentType },
          })
        );
      }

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
