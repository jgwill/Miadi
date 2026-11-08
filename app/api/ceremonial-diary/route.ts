import { requireApiAccess } from "@/lib/api-access"
/**
 * Ceremonial Diary API Route
 *
 * CRUD for ceremonial diary entries across the Five-Phase Ceremonial Technology
 * Methodology, backed by `@medicine-wheel/ceremonial-diary` +
 * `@medicine-wheel/storage-provider` over the one shared `.mw/store`
 * (`diary-entries.jsonl`). Replaces the retired Upstash-Redis diary service
 * (`lib/ceremonial-diary-service.ts`). Where an entry references a chronicle
 * episode, the entry is projected into the wheel (fail-open).
 *
 * Endpoints:
 * - POST /api/ceremonial-diary - Create new diary entry
 * - GET /api/ceremonial-diary - Query diary entries
 * - GET /api/ceremonial-diary?stats=true - Get diary statistics
 * - GET /api/ceremonial-diary?export=markdown - Export to Markdown
 *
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
  projectEntryToWheel,
  type DiaryEntry,
  type CeremonialPhase,
  type DiaryEntryType as EntryType,
  type DiaryEntryMetadata,
  type Participant,
} from '@medicine-wheel/ceremonial-diary';
import { getMwStore } from '@/lib/mw-store';
import { trace } from '@/lib/tracer';

// The diary persists through the filesystem-backed jsonl store; Node runtime.
export const runtime = 'nodejs';

// ============================================================================
// Type Definitions
// ============================================================================

interface DiaryCreateRequest {
  content: string;
  participant: Participant;
  phase: CeremonialPhase;
  entryType: EntryType;
  agent?: string;
  /** Optional chronicle episode reference (`chronicle:<episode-folder>`). */
  chronicle?: string;
  metadata?: DiaryEntryMetadata;
}

interface IntentionCreateRequest {
  intention: string;
  participant: Participant;
  agent?: string;
  chronicle?: string;
  metadata?: DiaryEntryMetadata;
}

interface ReflectionCreateRequest {
  reflection: string;
  participant: Participant;
  agent?: string;
  chronicle?: string;
  metadata?: DiaryEntryMetadata;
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
  chronicle?: string;
  metadata?: DiaryEntryMetadata;
}

// ============================================================================
// Chronicle projection (fail-open)
// ============================================================================

/**
 * Project an entry into the wheel when it references a chronicle episode.
 * Fail-open: a projection failure never invalidates the stored entry.
 */
async function maybeProjectToWheel(entry: DiaryEntry) {
  if (!entry.chronicle) return undefined;
  try {
    const store = await getMwStore();
    const result = await projectEntryToWheel(store, entry);
    trace('api.diary.project', { id: entry.id, projected: result.projected });
    return result;
  } catch (error: any) {
    trace('api.diary.project.error', { id: entry.id, error: error?.message });
    return { projected: false, error: error?.message };
  }
}

// ============================================================================
// POST Handler - Create Diary Entry
// ============================================================================

export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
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

  const store = await getMwStore();
  const entry = await createDiaryEntry(store, {
    content: body.content,
    participant: body.participant,
    phase: body.phase,
    entryType: body.entryType,
    metadata: body.metadata || {},
    agent: body.agent,
    chronicle: body.chronicle,
  });

  const projection = await maybeProjectToWheel(entry);
  trace('api.diary.create.success', { id: entry.id });

  return NextResponse.json({ success: true, entry, ...(projection ? { projection } : {}) });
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

  const store = await getMwStore();
  const entry = await createIntentionEntry(store, {
    intention: body.intention,
    participant: body.participant,
    agent: body.agent,
    chronicle: body.chronicle,
    metadata: body.metadata,
  });

  const projection = await maybeProjectToWheel(entry);
  trace('api.diary.intention.success', { id: entry.id });

  return NextResponse.json({
    success: true,
    entry,
    ...(projection ? { projection } : {}),
    message: 'Intention set - ceremonial space opened',
  });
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

  const store = await getMwStore();
  const entry = await createReflectionEntry(store, {
    reflection: body.reflection,
    participant: body.participant,
    agent: body.agent,
    chronicle: body.chronicle,
    metadata: body.metadata,
  });

  const projection = await maybeProjectToWheel(entry);
  trace('api.diary.reflection.success', { id: entry.id });

  return NextResponse.json({
    success: true,
    entry,
    ...(projection ? { projection } : {}),
    message: 'Reflection captured - ceremony honored',
  });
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

  const store = await getMwStore();
  const entry = await createWalkingEntry(store, {
    content: body.content,
    participant: body.participant,
    location: body.location,
    agent: body.agent,
    chronicle: body.chronicle,
    metadata: body.metadata,
  });

  const projection = await maybeProjectToWheel(entry);
  trace('api.diary.walking.success', { id: entry.id });

  return NextResponse.json({
    success: true,
    entry,
    ...(projection ? { projection } : {}),
    message: 'Walking reflection captured',
  });
}

// ============================================================================
// GET Handler - Query/Export Diary Entries
// ============================================================================

export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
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
    const store = await getMwStore();
    const entries = await queryDiaryEntries(store, {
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

  const store = await getMwStore();
  const stats = await getDiaryStatistics(store, participant);

  trace('api.diary.stats.success', { totalEntries: stats.totalEntries });

  return NextResponse.json({ success: true, stats });
}

/**
 * Handles patterns discovery
 */
async function handleGetPatterns(
  participant: Participant
): Promise<NextResponse> {
  trace('api.diary.patterns', { participant });

  const store = await getMwStore();
  const patterns = await findDiaryPatterns(store, participant);

  trace('api.diary.patterns.success', patterns);

  return NextResponse.json({ success: true, patterns });
}

/**
 * Handles last entry retrieval
 */
async function handleGetLastEntry(
  participant: Participant
): Promise<NextResponse> {
  trace('api.diary.last', { participant });

  const store = await getMwStore();
  const entry = await getLastDiaryEntry(store, participant);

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

  return NextResponse.json({ success: true, entry });
}

/**
 * Handles export functionality
 */
async function handleExport(
  query: any,
  format: 'markdown' | 'summary'
): Promise<NextResponse> {
  trace('api.diary.export', { format });

  const store = await getMwStore();
  const entries = await queryDiaryEntries(store, query);

  const content =
    format === 'summary'
      ? createJourneySummary(entries)
      : exportToMarkdown(entries, true);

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
}

// ============================================================================
// DELETE Handler - Release a Diary Entry
// ============================================================================

// DELETE /api/ceremonial-diary?id=<entry-id>
export async function DELETE(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get('id');
    if (!id) {
      return NextResponse.json(
        { error: 'Missing required query param "id"' },
        { status: 400 }
      );
    }

    trace('api.diary.delete', { id });

    const store = await getMwStore();
    await store.deleteDiaryEntry(id);

    trace('api.diary.delete.success', { id });

    return NextResponse.json({ success: true, id });
  } catch (error: any) {
    trace('api.diary.delete.error', { error: error.message });
    return NextResponse.json(
      {
        error: 'Failed to delete diary entry',
        message: error.message,
      },
      { status: 500 }
    );
  }
}

// ============================================================================
// OPTIONS Handler - CORS Support
// ============================================================================

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
