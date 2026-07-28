import { NextRequest, NextResponse } from 'next/server';
import { kv } from '@vercel/kv';

import { trace } from '@/lib/tracer';
import { claudeCodeExecutor, AgentExecutionRequest } from '@/lib/claude-code-executor';

/**
 * Agent Stream API
 *
 * GET /api/agent/stream/{executionId}
 *
 * Returns real-time status and results for an agent execution.
 * Uses Server-Sent Events (SSE) for streaming updates.
 *
 * Now directly executes the agent using AgentExecutor streaming.
 *
 * Requires a writer bearer token in production. Ref: jgwill/Miadi#564
 */

/**
 * Writer gate — same shape and same tokens as `app/api/agent/execute`.
 *
 * This route is the *second* door onto the same executor: it replays a stored
 * task through `claudeCodeExecutor.executeStreaming`. That method is a stub
 * today, so this is a latent spawn path rather than a live one — but gating
 * only `POST /api/agent/execute` would leave the day streaming lands as the day
 * the hole silently reopens, on a GET, with no body to inspect.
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

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ executionId: string }> }
) {
  if (!isAuthorizedWriter(request)) {
    if (process.env.NODE_ENV === 'production') {
      trace('agent.stream.unauthorized', { source: 'http' });
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Writer token required to stream an agent execution' },
        { status: 401, headers: { 'WWW-Authenticate': 'Bearer' } },
      );
    }
    console.warn('[agent/stream] unauthenticated agent execution accepted (NODE_ENV != production)');
  }

  const { executionId } = await params;

  if (!executionId) {
    return NextResponse.json(
      { error: 'Execution ID required' },
      { status: 400 }
    );
  }

  // Check if execution exists
  const executionDataStr = await kv.get(`Agent.Execution.${executionId}`);

  if (!executionDataStr) {
    return NextResponse.json(
      { error: 'Execution not found' },
      { status: 404 }
    );
  }

  const executionData = JSON.parse(executionDataStr as string);

  // Set up Server-Sent Events stream
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        // Send initial connection message
        const initialMessage = `data: ${JSON.stringify({
          type: 'connected',
          executionId,
          timestamp: new Date().toISOString()
        })}\n\n`;
        controller.enqueue(encoder.encode(initialMessage));

        // Build agent request from stored execution data
        const agentRequest: AgentExecutionRequest = {
          agentType: executionData.agentType,
          task: executionData.task,
          context: executionData.context,
          streaming: true,
          options: executionData.options
        };

        // Execute agent with streaming
        const streamingGenerator = claudeCodeExecutor.executeStreaming(agentRequest);

        // Stream events to client
        for await (const event of streamingGenerator) {
          const message = `data: ${JSON.stringify(event)}\n\n`;
          controller.enqueue(encoder.encode(message));

          // If error or completion, close stream
          if (event.type === 'error' || (event.type === 'status' && event.status === 'completed')) {
            // Store final result in Redis
            await kv.set(`Agent.Result.${executionId}`, JSON.stringify({
              status: event.status || 'completed',
              result: event.content || event.result,
              error: event.error,
              completedAt: new Date().toISOString()
            }), { ex: 3600 });

            break;
          }
        }

        controller.close();

      } catch (error: any) {
        const errorMessage = `data: ${JSON.stringify({
          type: 'error',
          error: error.message || 'Unknown error occurred',
          status: 'error',
          timestamp: new Date().toISOString()
        })}\n\n`;

        controller.enqueue(encoder.encode(errorMessage));

        // Store error result
        await kv.set(`Agent.Result.${executionId}`, JSON.stringify({
          status: 'error',
          error: error.message,
          completedAt: new Date().toISOString()
        }), { ex: 3600 });

        controller.close();
      }
    }
  });

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive'
    }
  });
}
