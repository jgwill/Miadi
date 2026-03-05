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
  const traceId = crypto.randomUUID();
  
  return trace('rag.execute', async (span) => {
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
      
      // Execute RAG query asynchronously via bash script
      const flowiseUrl = body.flowiseUrl || DEFAULT_FLOWISE_URL;
      const scriptPath = '/home/runner/work/Miadi/Miadi/scripts/rag/flowise-query.sh';
      
      // Build script arguments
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
      ].map(arg => `"${arg.replace(/"/g, '\\"')}"`).join(' ');
      
      // Execute script in background (fire and forget)
      const { spawn } = require('child_process');
      const process = spawn('bash', [scriptPath, ...scriptArgs.split(' ')], {
        detached: true,
        stdio: 'ignore',
      });
      process.unref();
      
      // Log to span
      span.setAttribute('rag.uuid', uuid);
      span.setAttribute('rag.traceId', traceId);
      span.setAttribute('rag.sessionId', sessionId);
      span.setAttribute('rag.query', body.query);
      span.setAttribute('rag.ceremonialPhase', ceremonialPhase);
      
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
      span.setAttribute('error', true);
      span.setAttribute('error.message', error.message);
      
      return NextResponse.json(
        { error: 'Failed to execute RAG query', details: error.message },
        { status: 500 }
      );
    }
  }, { traceId });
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
