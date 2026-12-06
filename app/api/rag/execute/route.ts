import { requireApiAccess } from "@/lib/api-access";
/**
 * RAG Execute API Route
 * 
 * Executes long-running research queries using Flowise RAG chatflows.
 * Returns pre-signed UUID for async status tracking.
 * 
 * Features:
 * - Flowise chatflow integration with curl
 * - Two-Eyed Seeing query structuring (sequential + holistic thinking)
 * - Langfuse trace creation for observability
 * - Session ID support for continuity
 * - Custom rephraser and responder prompts
 * - PostgreSQL vector store integration
 * 
 * Endpoint: POST /api/rag/execute
 * 
 * Request Body:
 * {
 *   query: string;              // Main research question
 *   sessionId?: string;         // Optional session for context continuity
 *   rephraserPrompt?: string;   // Custom perspective for query rephrasing
 *   responderPrompt?: string;   // Custom perspective for response generation
 *   westernPerspective?: string; // Sequential/analytical lens
 *   indigenousPerspective?: string; // Holistic/relational lens
 *   ceremonialPhase?: string;   // Ceremonial alignment (default: nindokendaan)
 *   flowiseUrl?: string;        // Custom Flowise chatflow URL
 *   maxDuration?: number;       // Max execution time in seconds (default: 300)
 * }
 * 
 * Response:
 * {
 *   uuid: string;               // Pre-signed UUID for tracking
 *   status: 'running';
 *   traceId: string;            // Langfuse trace ID
 *   estimatedDuration: number;
 *   startedAt: string;
 * }
 * 
 * @see lib/rag-service.ts
 * @ceremonialAlignment Nindokendaan (Two-Eyed Research)
 */

import { NextRequest, NextResponse } from 'next/server';
import { trace } from '@/lib/tracer';
import { Redis } from '@upstash/redis';
import { existsSync } from 'fs';
import nodePath from 'path';

// ============================================================================
// Type Definitions
// ============================================================================

interface RAGExecuteRequest {
  query: string;
  sessionId?: string;
  rephraserPrompt?: string;
  responderPrompt?: string;
  westernPerspective?: string;
  indigenousPerspective?: string;
  ceremonialPhase?: string;
  flowiseUrl?: string;
  maxDuration?: number;
  participant?: string;
}

interface RAGExecuteResponse {
  uuid: string;
  status: 'running';
  traceId: string;
  estimatedDuration: number;
  startedAt: string;
  sessionId?: string;
}

// ============================================================================
// Redis Client
// ============================================================================

const redis = Redis.fromEnv();

// ============================================================================
// UUID Generation
// ============================================================================

function generateRAGUUID(): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 10);
  return `rag-${timestamp}-${random}`;
}

// ============================================================================
// Flowise Configuration
// ============================================================================

const DEFAULT_FLOWISE_URL = process.env.FLOWISE_API_URL || 'http://localhost:3000/api/v1/prediction';
const FLOWISE_CHATFLOW_ID = process.env.FLOWISE_CHATFLOW_ID || '';

// ============================================================================
// POST Handler - Execute RAG Query
// ============================================================================

export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  const traceId = crypto.randomUUID();
  
  // lib/tracer.ts trace() is a fire-and-forget logger, not a span wrapper.
  // Called as one, the handler body never ran and this route answered 500 with
  // an empty body. The body now runs directly; trace() logs beside it.
  const traceAttrs: Record<string, unknown> = {};
  try {
      // Parse request body
      const body: RAGExecuteRequest = await request.json();
      
      // Validate required fields
      if (!body.query) {
        return NextResponse.json(
          { error: 'Query is required' },
          { status: 400 }
        );
      }
      
      // Generate UUID for tracking
      const uuid = generateRAGUUID();
      const sessionId = body.sessionId || crypto.randomUUID();
      const startedAt = new Date().toISOString();
      const ceremonialPhase = body.ceremonialPhase || 'nindokendaan';
      const maxDuration = body.maxDuration || 300; // Default 5 minutes
      
      // Structure Two-Eyed Seeing query
      const westernLens = body.westernPerspective || 'Sequential, analytical, and technical analysis';
      const indigenousLens = body.indigenousPerspective || 'Holistic, relational, and circular understanding';
      
      // Build query context
      const queryContext = {
        query: body.query,
        sessionId,
        westernPerspective: westernLens,
        indigenousPerspective: indigenousLens,
        rephraserPrompt: body.rephraserPrompt,
        responderPrompt: body.responderPrompt,
        ceremonialPhase,
      };
      
      // Store initial status in Redis
      const statusKey = `RAG.Status.${uuid}`;
      const progressKey = `RAG.Progress.${uuid}`;
      const contextKey = `RAG.Context.${uuid}`;
      
      await redis.setex(statusKey, 86400, JSON.stringify({
        uuid,
        status: 'running',
        traceId,
        startedAt,
        sessionId,
        query: body.query,
      }));
      
      await redis.setex(progressKey, 86400, JSON.stringify({
        progress: 0,
        currentPhase: 'initializing',
        message: 'Preparing Two-Eyed Seeing research...',
      }));
      
      await redis.setex(contextKey, 86400, JSON.stringify(queryContext));
      
      // Execute RAG query asynchronously via bash script.
      // The path used to be hardcoded to /home/runner/work/Miadi/Miadi/… — a
      // GitHub Actions checkout directory that exists on no real host. Resolve
      // it from this process's own working directory, and say so plainly when
      // the script is absent rather than spawning into nothing.
      const flowiseUrl = body.flowiseUrl || DEFAULT_FLOWISE_URL;
      const scriptPath = process.env.RAG_QUERY_SCRIPT
        || nodePath.join(process.cwd(), 'scripts', 'rag', 'flowise-query.sh');

      if (!existsSync(/*turbopackIgnore: true*/ scriptPath)) {
        return NextResponse.json(
          {
            error: 'RAG worker unavailable',
            message: `The query script is not present at ${scriptPath}. Set RAG_QUERY_SCRIPT to its location.`,
            uuid,
          },
          { status: 503 }
        );
      }

      // Build script arguments. They are passed as an ARRAY — the previous
      // version quoted them into one string and split it on spaces again, which
      // tore every multi-word argument (the query itself, both lenses, both
      // prompts) into separate argv entries.
      const scriptArgs = [
        uuid,
        sessionId,
        body.query,
        flowiseUrl,
        FLOWISE_CHATFLOW_ID,
        traceId,
        westernLens,
        indigenousLens,
        body.rephraserPrompt || '',
        body.responderPrompt || '',
        maxDuration.toString(),
      ];

      // Execute script in background (fire and forget).
      // Named `child`, not `process`: a `const process` here shadows the global
      // one for the whole block, and every process.env / process.cwd read above
      // it would hit the temporal dead zone.
      const { spawn } = require('child_process');
      const child = spawn('bash', [scriptPath, ...scriptArgs], {
        detached: true,
        stdio: 'ignore',
      });
      child.on('error', (spawnError: Error) => {
        console.error('RAG worker failed to start:', spawnError.message);
      });
      child.unref();

      // Log to span
      traceAttrs['rag.uuid'] = uuid;
      traceAttrs['rag.traceId'] = traceId;
      traceAttrs['rag.sessionId'] = sessionId;
      traceAttrs['rag.query'] = body.query;
      traceAttrs['rag.ceremonialPhase'] = ceremonialPhase;
      // Return response
      const response: RAGExecuteResponse = {
        uuid,
        status: 'running',
        traceId,
        estimatedDuration: 180, // Estimate 3 minutes
        startedAt,
        sessionId,
      };
      
      return NextResponse.json(response, {
        status: 202, // Accepted
        headers: {
          'Content-Type': 'application/json',
        },
      });
      
    } catch (error: any) {
      console.error('RAG execute error:', error);
      traceAttrs['error'] = true;
      traceAttrs['error.message'] = error.message;
      return NextResponse.json(
        { error: 'Failed to execute RAG query', details: error.message },
        { status: 500 }
      );
    }
  finally {
    trace('rag.execute', traceAttrs);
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
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
