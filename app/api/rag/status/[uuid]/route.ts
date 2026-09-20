import { requireApiAccess } from "@/lib/api-access";
/**
 * RAG Status API Route
 * 
 * Polls execution status for a RAG query using its UUID.
 * Returns real-time progress and phase information.
 * 
 * Endpoint: GET /api/rag/status/{uuid}
 * 
 * Response:
 * {
 *   uuid: string;
 *   status: 'running' | 'completed' | 'failed';
 *   progress: number;            // 0-100
 *   currentPhase: string;
 *   message: string;
 *   startedAt: string;
 *   completedAt?: string;
 *   error?: string;
 * }
 * 
 * @see lib/rag-service.ts
 */

import { NextRequest, NextResponse } from 'next/server';
import { trace } from '@/lib/tracer';
import { Redis } from '@upstash/redis';

// ============================================================================
// Redis Client
// ============================================================================

const redis = Redis.fromEnv();

// ============================================================================
// GET Handler - Get RAG Status
// ============================================================================

export async function GET(
  request: NextRequest,
  { params }: { params: { uuid: string } }
) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  // lib/tracer.ts trace() is a fire-and-forget logger, not a span wrapper.
  // Called as one, the handler body never ran and this route answered 500 with
  // an empty body. The body now runs directly; trace() logs beside it.
  const traceAttrs: Record<string, unknown> = {};
  try {
      const { uuid } = params;
      
      if (!uuid || !uuid.startsWith('rag-')) {
        return NextResponse.json(
          { error: 'Invalid UUID format' },
          { status: 400 }
        );
      }
      
      // Retrieve status from Redis
      const statusKey = `RAG.Status.${uuid}`;
      const progressKey = `RAG.Progress.${uuid}`;
      
      const [statusData, progressData] = await Promise.all([
        redis.get(statusKey),
        redis.get(progressKey),
      ]);
      
      if (!statusData) {
        return NextResponse.json(
          { error: 'RAG query not found or expired' },
          { status: 404 }
        );
      }
      
      const status = typeof statusData === 'string' 
        ? JSON.parse(statusData) 
        : statusData;
      
      const progress = progressData 
        ? (typeof progressData === 'string' ? JSON.parse(progressData) : progressData)
        : { progress: 0, currentPhase: 'unknown', message: '' };
      
      // Log to span
      traceAttrs['rag.uuid'] = uuid;
      traceAttrs['rag.status'] = status.status;
      traceAttrs['rag.progress'] = progress.progress;
      // Build response
      const response = {
        uuid,
        status: status.status,
        progress: progress.progress || 0,
        currentPhase: progress.currentPhase || 'unknown',
        message: progress.message || '',
        startedAt: status.startedAt,
        sessionId: status.sessionId,
        completedAt: status.completedAt,
        error: status.error,
      };
      
      return NextResponse.json(response, {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      });
      
    } catch (error: any) {
      console.error('RAG status error:', error);
      traceAttrs['error'] = true;
      traceAttrs['error.message'] = error.message;
      return NextResponse.json(
        { error: 'Failed to retrieve RAG status', details: error.message },
        { status: 500 }
      );
    }
  finally {
    trace('rag.status', traceAttrs);
  }
}

// ============================================================================
// OPTIONS Handler - CORS Support
// ============================================================================

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
