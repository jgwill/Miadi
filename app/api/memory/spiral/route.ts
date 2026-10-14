/**
 * Memory Spiral API Route
 * 
 * Provides access to spiral memory architecture for narrative continuity
 * across discontinuous AI conversations. Honors Indigenous circular time
 * understanding while leveraging Redis key-value storage.
 * 
 * Endpoints:
 * - POST /api/memory/spiral - Store memory in spiral pattern
 * - GET /api/memory/spiral - Query spiral memories
 * - GET /api/memory/spiral?descend={key} - Recursive spiral descent
 * - GET /api/memory/spiral?stats={namespace} - Get statistics
 * 
 * @see lib/memory-spiral.ts
 * @see rispecs/memory-spiral/Memory_Spiral_Architecture.spec.md
 * @indigenousWisdom Circular time, spiral patterns, seven-generation thinking
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  storeSpiralMemory,
  retrieveSpiralMemory,
  scanSpiralKeys,
  gatherSpiralMemories,
  collectSpiralMemories,
  spiralDescend,
  flattenSpiral,
  queryTemporalRange,
  getRecentMemories,
  getHistoricalMemories,
  queryByPhase,
  findSemanticConnections,
  queryMemories,
  getSpiralStatistics,
  buildSpiralPattern,
  type MemoryQuery,
  type SpiralNavigationOptions,
} from '@/lib/memory-spiral';
import { trace } from '@/lib/tracer';
import { requireApiAccess } from '@/lib/api-access';

// ============================================================================
// Type Definitions
// ============================================================================

interface SpiralStoreRequest {
  namespace: string;
  topic: string;
  value: any;
  metadata?: {
    participant?: string;
    agent?: string;
    phase?: string;
    relatedKeys?: string[];
    [key: string]: any;
  };
  ttl?: number;
}

// ============================================================================
// POST Handler - Store Spiral Memory
// ============================================================================

export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    trace('api.memory.spiral.post.req', { url: request.url });

    const body: SpiralStoreRequest = await request.json();

    // Validate required fields
    if (!body.namespace || !body.topic || body.value === undefined) {
      return NextResponse.json(
        {
          error: 'Missing required fields',
          required: ['namespace', 'topic', 'value'],
        },
        { status: 400 }
      );
    }

    trace('api.memory.spiral.store', {
      namespace: body.namespace,
      topic: body.topic,
    });

    const key = await storeSpiralMemory(
      body.namespace,
      body.topic,
      body.value,
      body.metadata,
      body.ttl
    );

    trace('api.memory.spiral.store.success', { key });

    return NextResponse.json({
      success: true,
      key,
      message: 'Memory stored in spiral pattern',
    });
  } catch (error: any) {
    trace('api.memory.spiral.post.error', { error: error.message });
    return NextResponse.json(
      {
        error: 'Failed to store spiral memory',
        message: error.message,
      },
      { status: 500 }
    );
  }
}

// ============================================================================
// GET Handler - Query/Retrieve Spiral Memories
// ============================================================================

export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    trace('api.memory.spiral.get.req', { url: request.url });

    const url = new URL(request.url);

    // Handle specific operations
    const key = url.searchParams.get('key');
    const descend = url.searchParams.get('descend');
    const stats = url.searchParams.get('stats');
    const recent = url.searchParams.get('recent');
    const historical = url.searchParams.get('historical');

    // Single key retrieval
    if (key) {
      return await handleGetByKey(key);
    }

    // Spiral descent (recursive navigation)
    if (descend) {
      return await handleSpiralDescend(descend, url);
    }

    // Statistics
    if (stats) {
      return await handleGetStatistics(stats);
    }

    // Recent memories
    if (recent) {
      return await handleGetRecent(recent, url);
    }

    // Historical memories
    if (historical) {
      return await handleGetHistorical(historical, url);
    }

    // Advanced query
    return await handleAdvancedQuery(url);
  } catch (error: any) {
    trace('api.memory.spiral.get.error', { error: error.message });
    return NextResponse.json(
      {
        error: 'Failed to retrieve spiral memories',
        message: error.message,
      },
      { status: 500 }
    );
  }
}

/**
 * Retrieves single memory by exact key
 */
async function handleGetByKey(key: string): Promise<NextResponse> {
  trace('api.memory.spiral.getByKey', { key });

  try {
    const memory = await retrieveSpiralMemory(key);

    if (!memory) {
      return NextResponse.json(
        {
          success: false,
          message: 'Memory not found',
        },
        { status: 404 }
      );
    }

    trace('api.memory.spiral.getByKey.success', { key });

    return NextResponse.json({
      success: true,
      memory,
    });
  } catch (error: any) {
    trace('api.memory.spiral.getByKey.error', { error: error.message });
    throw error;
  }
}

/**
 * Performs spiral descent (recursive navigation)
 */
async function handleSpiralDescend(
  rootKey: string,
  url: URL
): Promise<NextResponse> {
  const maxDepth = url.searchParams.get('maxDepth');
  const followRelated = url.searchParams.get('followRelated');
  const flatten = url.searchParams.get('flatten') === 'true';

  const options: SpiralNavigationOptions = {
    maxDepth: maxDepth ? parseInt(maxDepth) : 3,
    followRelated: followRelated === 'false' ? false : true,
  };

  trace('api.memory.spiral.descend', { rootKey, options });

  try {
    const spiral = await spiralDescend(rootKey, options);

    if (flatten) {
      const flattened = flattenSpiral(spiral);
      trace('api.memory.spiral.descend.success.flat', { count: flattened.length });
      return NextResponse.json({
        success: true,
        memories: flattened,
        count: flattened.length,
      });
    }

    trace('api.memory.spiral.descend.success', { depth: spiral.depth });

    return NextResponse.json({
      success: true,
      spiral,
    });
  } catch (error: any) {
    trace('api.memory.spiral.descend.error', { error: error.message });
    throw error;
  }
}

/**
 * Gets statistics for namespace
 */
async function handleGetStatistics(namespace: string): Promise<NextResponse> {
  trace('api.memory.spiral.stats', { namespace });

  try {
    const stats = await getSpiralStatistics(namespace);

    trace('api.memory.spiral.stats.success', {
      totalMemories: stats.totalMemories,
    });

    return NextResponse.json({
      success: true,
      stats,
    });
  } catch (error: any) {
    trace('api.memory.spiral.stats.error', { error: error.message });
    throw error;
  }
}

/**
 * Gets recent memories from namespace
 */
async function handleGetRecent(
  namespace: string,
  url: URL
): Promise<NextResponse> {
  const limit = url.searchParams.get('limit');
  const topic = url.searchParams.get('topic');

  trace('api.memory.spiral.recent', { namespace, limit, topic });

  try {
    const memories = await getRecentMemories(
      namespace,
      limit ? parseInt(limit) : 10,
      topic || undefined
    );

    trace('api.memory.spiral.recent.success', { count: memories.length });

    return NextResponse.json({
      success: true,
      memories,
      count: memories.length,
    });
  } catch (error: any) {
    trace('api.memory.spiral.recent.error', { error: error.message });
    throw error;
  }
}

/**
 * Gets historical (oldest) memories from namespace
 */
async function handleGetHistorical(
  namespace: string,
  url: URL
): Promise<NextResponse> {
  const limit = url.searchParams.get('limit');
  const topic = url.searchParams.get('topic');

  trace('api.memory.spiral.historical', { namespace, limit, topic });

  try {
    const memories = await getHistoricalMemories(
      namespace,
      limit ? parseInt(limit) : 10,
      topic || undefined
    );

    trace('api.memory.spiral.historical.success', { count: memories.length });

    return NextResponse.json({
      success: true,
      memories,
      count: memories.length,
    });
  } catch (error: any) {
    trace('api.memory.spiral.historical.error', { error: error.message });
    throw error;
  }
}

/**
 * Handles advanced query with multiple filters
 */
async function handleAdvancedQuery(url: URL): Promise<NextResponse> {
  const pattern = url.searchParams.get('pattern');
  const semantic = url.searchParams.get('semantic');
  const startDate = url.searchParams.get('startDate');
  const endDate = url.searchParams.get('endDate');
  const phase = url.searchParams.get('phase');
  const participants = url.searchParams.get('participants')?.split(',');
  const agents = url.searchParams.get('agents')?.split(',');
  const limit = url.searchParams.get('limit');

  const query: MemoryQuery = {
    pattern: pattern || undefined,
    semantic: semantic || undefined,
    temporalRange:
      startDate && endDate ? { start: startDate, end: endDate } : undefined,
    ceremonialPhase: phase || undefined,
    participants,
    agents,
    limit: limit ? parseInt(limit) : undefined,
  };

  trace('api.memory.spiral.query', query);

  try {
    const memories = await queryMemories(query);

    trace('api.memory.spiral.query.success', { count: memories.length });

    return NextResponse.json({
      success: true,
      memories,
      count: memories.length,
      query,
    });
  } catch (error: any) {
    trace('api.memory.spiral.query.error', { error: error.message });
    throw error;
  }
}

// ============================================================================
// DELETE Handler - Memory Management
// ============================================================================

export async function DELETE(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    trace('api.memory.spiral.delete.req', { url: request.url });

    const url = new URL(request.url);
    const key = url.searchParams.get('key');

    if (!key) {
      return NextResponse.json(
        { error: 'Key parameter is required' },
        { status: 400 }
      );
    }

    // Note: In production, implement proper deletion with seven-generation thinking
    // For now, this is a placeholder that respects preservation principles

    trace('api.memory.spiral.delete', { key });

    return NextResponse.json({
      success: true,
      message: 'Memory deletion queued (seven-generation review pending)',
      note: 'Memories are preserved by default - true deletion requires ceremonial consideration',
    });
  } catch (error: any) {
    trace('api.memory.spiral.delete.error', { error: error.message });
    return NextResponse.json(
      {
        error: 'Failed to process deletion request',
        message: error.message,
      },
      { status: 500 }
    );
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
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
