import { requireApiAccess } from "@/lib/api-access";
import { NextRequest, NextResponse } from 'next/server';
import { kv } from '@vercel/kv';

/**
 * Agent Status API
 *
 * GET /api/agent/status/{executionId}
 *
 * Returns current status and result for an agent execution.
 */

export async function GET(
  request: NextRequest,
  { params }: { params: { executionId: string } }
) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  const { executionId } = params;

  if (!executionId) {
    return NextResponse.json(
      { error: 'Execution ID required' },
      { status: 400 }
    );
  }

  try {
    // Get execution metadata
    const executionData = await kv.get(`Agent.Execution.${executionId}`);

    if (!executionData) {
      return NextResponse.json(
        { error: 'Execution not found' },
        { status: 404 }
      );
    }

    const execution = JSON.parse(executionData as string);

    // Get result if available
    const resultData = await kv.get(`Agent.Result.${executionId}`);
    let result = null;

    if (resultData) {
      result = JSON.parse(resultData as string);
    }

    return NextResponse.json({
      executionId,
      agentType: execution.agentType,
      task: execution.task,
      status: result?.status || execution.status || 'pending',
      result: result?.result || null,
      error: result?.error || null,
      createdAt: execution.createdAt,
      startedAt: execution.startedAt || null,
      completedAt: result?.completedAt || null
    });

  } catch (error: any) {
    return NextResponse.json(
      { error: `Server error: ${error.message}` },
      { status: 500 }
    );
  }
}
