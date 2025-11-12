import { NextRequest, NextResponse } from 'next/server';
import { kv } from '@vercel/kv';

/**
 * Agent Stream API
 *
 * GET /api/agent/stream/{executionId}
 *
 * Returns real-time status and results for an agent execution.
 * Uses Server-Sent Events (SSE) for streaming updates.
 */

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ executionId: string }> }
) {
  const { executionId } = await params;

  if (!executionId) {
    return NextResponse.json(
      { error: 'Execution ID required' },
      { status: 400 }
    );
  }

  // Check if execution exists
  const executionData = await kv.get(`Agent.Execution.${executionId}`);

  if (!executionData) {
    return NextResponse.json(
      { error: 'Execution not found' },
      { status: 404 }
    );
  }

  // Set up Server-Sent Events stream
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let lastStatus = 'pending';
      let attempts = 0;
      const maxAttempts = 60; // Poll for 60 seconds max

      const pollInterval = setInterval(async () => {
        attempts++;

        try {
          // Check result status
          const resultData = await kv.get(`Agent.Result.${executionId}`);

          if (resultData) {
            const result = JSON.parse(resultData as string);

            if (result.status !== lastStatus) {
              lastStatus = result.status;

              // Send status update
              const message = `data: ${JSON.stringify({
                type: 'status',
                status: result.status,
                timestamp: new Date().toISOString()
              })}\n\n`;

              controller.enqueue(encoder.encode(message));
            }

            // If completed or error, send final result
            if (result.status === 'completed' || result.status === 'error') {
              const finalMessage = `data: ${JSON.stringify({
                type: 'result',
                status: result.status,
                result: result.result || null,
                error: result.error || null,
                completedAt: result.completedAt
              })}\n\n`;

              controller.enqueue(encoder.encode(finalMessage));
              clearInterval(pollInterval);
              controller.close();
              return;
            }
          }

          // Timeout check
          if (attempts >= maxAttempts) {
            const timeoutMessage = `data: ${JSON.stringify({
              type: 'error',
              error: 'Execution timeout after 60 seconds',
              status: 'timeout'
            })}\n\n`;

            controller.enqueue(encoder.encode(timeoutMessage));
            clearInterval(pollInterval);
            controller.close();
          }

        } catch (error: any) {
          const errorMessage = `data: ${JSON.stringify({
            type: 'error',
            error: error.message,
            status: 'error'
          })}\n\n`;

          controller.enqueue(encoder.encode(errorMessage));
          clearInterval(pollInterval);
          controller.close();
        }
      }, 1000); // Poll every second

      // Send initial connection message
      const initialMessage = `data: ${JSON.stringify({
        type: 'connected',
        executionId,
        timestamp: new Date().toISOString()
      })}\n\n`;

      controller.enqueue(encoder.encode(initialMessage));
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
