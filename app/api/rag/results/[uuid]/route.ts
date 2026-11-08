import { requireApiAccess } from "@/lib/api-access";
/**
 * RAG Results API Route
 * 
 * Retrieves completed RAG research results with Two-Eyed Seeing synthesis.
 * Auto-stores results in spiral memory and creates diary entries.
 * 
 * Endpoint: GET /api/rag/results/{uuid}
 * 
 * Response:
 * {
 *   uuid: string;
 *   status: 'completed';
 *   results: {
 *     synthesis: string;
 *     westernFindings: string[];
 *     indigenousFindings: string[];
 *     twoEyedAnalysis: string;
 *     sources: Array<{
 *       title: string;
 *       url?: string;
 *       content?: string;
 *       vectorScore?: number;
 *     }>;
 *     recommendations: string[];
 *     attachedDocuments?: any[];   // From Flowise retriever
 *   };
 *   spiralKey: string;
 *   diaryEntryId?: string;
 *   completedAt: string;
 *   sessionId: string;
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
// GET Handler - Get RAG Results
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
      
      // Retrieve results from Redis
      const statusKey = `RAG.Status.${uuid}`;
      const resultsKey = `RAG.Results.${uuid}`;
      const contextKey = `RAG.Context.${uuid}`;
      
      const [statusData, resultsData, contextData] = await Promise.all([
        redis.get(statusKey),
        redis.get(resultsKey),
        redis.get(contextKey),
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
      
      if (status.status !== 'completed') {
        return NextResponse.json(
          { 
            error: 'Results not yet available', 
            status: status.status,
            message: 'Query is still running. Poll /api/rag/status/{uuid} for updates.'
          },
          { status: 425 } // Too Early
        );
      }
      
      if (!resultsData) {
        return NextResponse.json(
          { error: 'Results not found' },
          { status: 404 }
        );
      }
      
      const results = typeof resultsData === 'string' 
        ? JSON.parse(resultsData) 
        : resultsData;
      
      const context = contextData 
        ? (typeof contextData === 'string' ? JSON.parse(contextData) : contextData)
        : {};
      
      // Log to span
      traceAttrs['rag.uuid'] = uuid;
      traceAttrs['rag.spiralKey'] = results.spiralKey || '';
      traceAttrs['rag.hasAttachedDocuments'] = !!results.results?.attachedDocuments;
      // Build response
      const response = {
        uuid,
        status: 'completed' as const,
        results: {
          synthesis: results.results?.synthesis || '',
          westernFindings: results.results?.westernFindings || [],
          indigenousFindings: results.results?.indigenousFindings || [],
          twoEyedAnalysis: results.results?.twoEyedAnalysis || '',
          sources: results.results?.sources || [],
          recommendations: results.results?.recommendations || [],
          attachedDocuments: results.results?.attachedDocuments || [],
        },
        spiralKey: results.spiralKey,
        diaryEntryId: results.diaryEntryId,
        completedAt: status.completedAt || new Date().toISOString(),
        sessionId: status.sessionId,
        query: context.query || '',
      };
      
      return NextResponse.json(response, {
        headers: {
          'Content-Type': 'application/json',
        },
      });
      
    } catch (error: any) {
      console.error('RAG results error:', error);
      traceAttrs['error'] = true;
      traceAttrs['error.message'] = error.message;
      return NextResponse.json(
        { error: 'Failed to retrieve RAG results', details: error.message },
        { status: 500 }
      );
    }
  finally {
    trace('rag.results', traceAttrs);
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
