/**
 * Ceremonial Diary API Route
 * 
 * Provides CRUD operations for ceremonial diary entries following
 * the Five-Phase Ceremonial Technology Methodology.
 * 
 * Endpoints:
 * - POST /api/ceremonial-diary - Create new diary entry
 * - GET /api/ceremonial-diary - Query diary entries
 * - GET /api/ceremonial-diary?stats=true - Get diary statistics
 * - GET /api/ceremonial-diary?export=markdown - Export to Markdown
 * 
 * @see lib/ceremonial-diary-service.ts
 * @ceremonialAlignment All Five Phases
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  createDiaryEntry,
  createIntentionEntry,
  createReflectionEntry,
  createWalkingEntry,
  queryDiaryEntries,
  getLastDiaryEntry,
  getDiaryStatistics,
  findDiaryPatterns,
  exportToMarkdown,
  createJourneySummary,
  type DiaryEntry,
  type CeremonialPhase,
  type EntryType,
  type Participant,
} from '@/lib/ceremonial-diary-service';
import { trace } from '@/lib/tracer';

// ============================================================================
// Type Definitions
// ============================================================================

interface DiaryCreateRequest {
  content: string;
  participant: Participant;
  phase: CeremonialPhase;
  entryType: EntryType;
  agent?: string;
  metadata?: {
    location?: {
      lat: number;
      lon: number;
      name?: string;
    };
    activity?: string;
    weather?: string;
    emotionalTone?: string;
    tags?: string[];
    [key: string]: any;
  };
}

interface IntentionCreateRequest {
  intention: string;
  participant: Participant;
  agent?: string;
  metadata?: any;
}

interface ReflectionCreateRequest {
  reflection: string;
  participant: Participant;
  agent?: string;
  metadata?: any;
}

interface WalkingEntryRequest {
  content: string;
  participant: Participant;
  location: {
    lat: number;
    lon: number;
    name?: string;
  };
  agent?: string;
  metadata?: any;
}

// ============================================================================
// POST Handler - Create Diary Entry
// ============================================================================

export async function POST(request: NextRequest) {
  try {
    trace('api.diary.post.req', { url: request.url });

    const url = new URL(request.url);
    const action = url.searchParams.get('action');

    const body = await request.json();

    // Route to appropriate handler based on action
    switch (action) {
      case 'intention':
        return await handleCreateIntention(body);
      case 'reflection':
        return await handleCreateReflection(body);
      case 'walking':
        return await handleCreateWalkingEntry(body);
      default:
        return await handleCreateDiaryEntry(body);
    }
  } catch (error: any) {
    trace('api.diary.post.error', { error: error.message });
    return NextResponse.json(
      {
        error: 'Failed to create diary entry',
        message: error.message,
      },
      { status: 500 }
    );
  }
}

/**
 * Handles generic diary entry creation
 */
async function handleCreateDiaryEntry(
  body: DiaryCreateRequest
): Promise<NextResponse> {
  // Validate required fields
  if (!body.content || !body.participant || !body.phase || !body.entryType) {
    return NextResponse.json(
      {
        error: 'Missing required fields',
        required: ['content', 'participant', 'phase', 'entryType'],
      },
      { status: 400 }
    );
  }

  trace('api.diary.create', {
    participant: body.participant,
    phase: body.phase,
    entryType: body.entryType,
  });

  try {
    const entry = await createDiaryEntry(
      body.content,
      body.participant,
      body.phase,
      body.entryType,
      body.metadata || {},
      body.agent
    );

    trace('api.diary.create.success', { id: entry.id });

    return NextResponse.json({
      success: true,
      entry,
    });
  } catch (error: any) {
    trace('api.diary.create.error', { error: error.message });
    throw error;
  }
}

/**
 * Handles intention entry creation (ceremony opening)
 */
async function handleCreateIntention(
  body: IntentionCreateRequest
): Promise<NextResponse> {
  // Validate required fields
  if (!body.intention || !body.participant) {
    return NextResponse.json(
      {
        error: 'Missing required fields',
        required: ['intention', 'participant'],
      },
      { status: 400 }
    );
  }

  trace('api.diary.intention', { participant: body.participant });

  try {
    const entry = await createIntentionEntry(
      body.intention,
      body.participant,
      body.agent,
      body.metadata
    );

    trace('api.diary.intention.success', { id: entry.id });

    return NextResponse.json({
      success: true,
      entry,
      message: 'Intention set - ceremonial space opened',
    });
  } catch (error: any) {
    trace('api.diary.intention.error', { error: error.message });
    throw error;
  }
}

/**
 * Handles reflection entry creation (ceremony closing)
 */
async function handleCreateReflection(
  body: ReflectionCreateRequest
): Promise<NextResponse> {
  // Validate required fields
  if (!body.reflection || !body.participant) {
    return NextResponse.json(
      {
        error: 'Missing required fields',
        required: ['reflection', 'participant'],
      },
      { status: 400 }
    );
  }

  trace('api.diary.reflection', { participant: body.participant });

  try {
    const entry = await createReflectionEntry(
      body.reflection,
      body.participant,
      body.agent,
      body.metadata
    );

    trace('api.diary.reflection.success', { id: entry.id });

    return NextResponse.json({
      success: true,
      entry,
      message: 'Reflection captured - ceremony honored',
    });
  } catch (error: any) {
    trace('api.diary.reflection.error', { error: error.message });
    throw error;
  }
}

/**
 * Handles walking mode entry creation
 */
async function handleCreateWalkingEntry(
  body: WalkingEntryRequest
): Promise<NextResponse> {
  // Validate required fields
  if (!body.content || !body.participant || !body.location) {
    return NextResponse.json(
      {
        error: 'Missing required fields',
        required: ['content', 'participant', 'location'],
      },
      { status: 400 }
    );
  }

  trace('api.diary.walking', {
    participant: body.participant,
    location: body.location,
  });

  try {
    const entry = await createWalkingEntry(
      body.content,
      body.participant,
      body.location,
      body.agent,
      body.metadata
    );

    trace('api.diary.walking.success', { id: entry.id });

    return NextResponse.json({
      success: true,
      entry,
      message: 'Walking reflection captured',
    });
  } catch (error: any) {
    trace('api.diary.walking.error', { error: error.message });
    throw error;
  }
}

// ============================================================================
// GET Handler - Query/Export Diary Entries
// ============================================================================

export async function GET(request: NextRequest) {
  try {
    trace('api.diary.get.req', { url: request.url });

    const url = new URL(request.url);
    const participant = url.searchParams.get('participant');
    const phase = url.searchParams.get('phase') as CeremonialPhase | null;
    const entryType = url.searchParams.get('entryType') as EntryType | null;
    const startDate = url.searchParams.get('startDate');
    const endDate = url.searchParams.get('endDate');
    const tags = url.searchParams.get('tags')?.split(',');
    const limit = url.searchParams.get('limit');
    const stats = url.searchParams.get('stats') === 'true';
    const patterns = url.searchParams.get('patterns') === 'true';
    const exportFormat = url.searchParams.get('export');
    const last = url.searchParams.get('last') === 'true';

    // Handle statistics request
    if (stats && participant) {
      return await handleGetStatistics(participant);
    }

    // Handle patterns request
    if (patterns && participant) {
      return await handleGetPatterns(participant);
    }

    // Handle last entry request
    if (last && participant) {
      return await handleGetLastEntry(participant);
    }

    // Handle export request
    if (exportFormat) {
      return await handleExport(
        {
          participant: participant || undefined,
          phase: phase || undefined,
          entryType: entryType || undefined,
          dateRange:
            startDate && endDate
              ? { start: startDate, end: endDate }
              : undefined,
          tags,
          limit: limit ? parseInt(limit) : undefined,
        },
        exportFormat as 'markdown' | 'summary'
      );
    }

    // Handle query request
    const entries = await queryDiaryEntries({
      participant: participant || undefined,
      phase: phase || undefined,
      entryType: entryType || undefined,
      dateRange:
        startDate && endDate ? { start: startDate, end: endDate } : undefined,
      tags,
      limit: limit ? parseInt(limit) : undefined,
    });

    trace('api.diary.query.success', { count: entries.length });

    return NextResponse.json({
      success: true,
      entries,
      count: entries.length,
    });
  } catch (error: any) {
    trace('api.diary.get.error', { error: error.message });
    return NextResponse.json(
      {
        error: 'Failed to query diary entries',
        message: error.message,
      },
      { status: 500 }
    );
  }
}

/**
 * Handles statistics retrieval
 */
async function handleGetStatistics(
  participant: Participant
): Promise<NextResponse> {
  trace('api.diary.stats', { participant });

  try {
    const stats = await getDiaryStatistics(participant);

    trace('api.diary.stats.success', { totalEntries: stats.totalEntries });

    return NextResponse.json({
      success: true,
      stats,
    });
  } catch (error: any) {
    trace('api.diary.stats.error', { error: error.message });
    throw error;
  }
}

/**
 * Handles patterns discovery
 */
async function handleGetPatterns(
  participant: Participant
): Promise<NextResponse> {
  trace('api.diary.patterns', { participant });

  try {
    const patterns = await findDiaryPatterns(participant);

    trace('api.diary.patterns.success', patterns);

    return NextResponse.json({
      success: true,
      patterns,
    });
  } catch (error: any) {
    trace('api.diary.patterns.error', { error: error.message });
    throw error;
  }
}

/**
 * Handles last entry retrieval
 */
async function handleGetLastEntry(
  participant: Participant
): Promise<NextResponse> {
  trace('api.diary.last', { participant });

  try {
    const entry = await getLastDiaryEntry(participant);

    if (!entry) {
      return NextResponse.json(
        {
          success: false,
          message: 'No diary entries found',
        },
        { status: 404 }
      );
    }

    trace('api.diary.last.success', { id: entry.id });

    return NextResponse.json({
      success: true,
      entry,
    });
  } catch (error: any) {
    trace('api.diary.last.error', { error: error.message });
    throw error;
  }
}

/**
 * Handles export functionality
 */
async function handleExport(
  query: any,
  format: 'markdown' | 'summary'
): Promise<NextResponse> {
  trace('api.diary.export', { format });

  try {
    const entries = await queryDiaryEntries(query);

    let content: string;

    if (format === 'summary') {
      content = createJourneySummary(entries);
    } else {
      content = exportToMarkdown(entries, true);
    }

    trace('api.diary.export.success', {
      format,
      entriesCount: entries.length,
    });

    return new NextResponse(content, {
      status: 200,
      headers: {
        'Content-Type': 'text/markdown',
        'Content-Disposition': `attachment; filename="diary-export-${Date.now()}.md"`,
      },
    });
  } catch (error: any) {
    trace('api.diary.export.error', { error: error.message });
    throw error;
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
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
