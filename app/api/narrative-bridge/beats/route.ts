/**
 * Narrative Beats Retrieval Endpoint
 *
 * Retrieves story beats from Redis with filtering and pagination support.
 * Supports filtering by date range, universe, act, and narrative function.
 */

import { NextRequest, NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '',
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '',
});

// Types
interface StoryBeat {
  id: string;
  event_id: string;
  timestamp: string;
  sequence: number;
  narrative_function: string;
  act: number;
  phase: string;
  summary: string;
  perspectives: {
    engineer: string;
    ceremony: string;
    story_engine: string;
  };
  lead_universe: string;
  coherence: number;
  content: string;
  tones: string[];
  characters: string[];
  metadata: Record<string, unknown>;
}

interface BeatsQuery {
  startDate?: string;
  endDate?: string;
  universe?: 'engineer' | 'ceremony' | 'story_engine';
  act?: number;
  narrativeFunction?: string;
  limit?: number;
  offset?: number;
}

/**
 * Parse beat from Redis list entry (JSON string)
 */
function parseBeat(beatJson: string): StoryBeat | null {
  try {
    return JSON.parse(beatJson) as StoryBeat;
  } catch {
    return null;
  }
}

/**
 * Parse beat from Redis hash
 */
function parseBeatHash(beatHash: Record<string, string>): StoryBeat | null {
  try {
    return {
      ...beatHash,
      perspectives: JSON.parse(beatHash.perspectives || '{}'),
      tones: JSON.parse(beatHash.tones || '[]'),
      characters: JSON.parse(beatHash.characters || '[]'),
      metadata: JSON.parse(beatHash.metadata || '{}'),
      sequence: parseInt(beatHash.sequence || '0', 10),
      act: parseInt(beatHash.act || '0', 10),
      coherence: parseFloat(beatHash.coherence || '0'),
    } as StoryBeat;
  } catch {
    return null;
  }
}

/**
 * Get all beats for a date range
 */
async function getBeatsForDateRange(
  startDate: Date,
  endDate: Date
): Promise<StoryBeat[]> {
  const beats: StoryBeat[] = [];
  const currentDate = new Date(startDate);

  while (currentDate <= endDate) {
    const dateKey = currentDate.toISOString().split('T')[0];
    const beatsListKey = `ncp:beats:${dateKey}`;

    try {
      // Get all beats for this date (Redis LRANGE 0 -1)
      const beatJsons = await redis.lrange(beatsListKey, 0, -1) as string[];

      for (const beatJson of beatJsons) {
        const beat = parseBeat(beatJson);
        if (beat) {
          beats.push(beat);
        }
      }
    } catch (error) {
      console.error(`Error fetching beats for ${dateKey}:`, error);
    }

    // Move to next day
    currentDate.setDate(currentDate.getDate() + 1);
  }

  return beats;
}

/**
 * Get a single beat by ID
 */
async function getBeatById(beatId: string): Promise<StoryBeat | null> {
  try {
    const beatHash = await redis.hgetall(`ncp:beat:${beatId}`) as Record<string, string>;
    if (!beatHash || Object.keys(beatHash).length === 0) {
      return null;
    }
    return parseBeatHash(beatHash);
  } catch (error) {
    console.error(`Error fetching beat ${beatId}:`, error);
    return null;
  }
}

/**
 * Filter beats by criteria
 */
function filterBeats(beats: StoryBeat[], query: BeatsQuery): StoryBeat[] {
  let filtered = [...beats];

  // Filter by universe
  if (query.universe) {
    filtered = filtered.filter(beat => beat.lead_universe === query.universe);
  }

  // Filter by act
  if (query.act !== undefined) {
    filtered = filtered.filter(beat => beat.act === query.act);
  }

  // Filter by narrative function
  if (query.narrativeFunction) {
    filtered = filtered.filter(beat =>
      beat.narrative_function === query.narrativeFunction
    );
  }

  return filtered;
}

/**
 * Apply pagination
 */
function paginateBeats(beats: StoryBeat[], limit: number, offset: number): StoryBeat[] {
  return beats.slice(offset, offset + limit);
}

/**
 * GET /api/narrative-bridge/beats
 *
 * Query Parameters:
 * - startDate: ISO date string (default: 7 days ago)
 * - endDate: ISO date string (default: today)
 * - universe: engineer|ceremony|story_engine
 * - act: 1|2|3
 * - narrativeFunction: string
 * - limit: number (default: 50)
 * - offset: number (default: 0)
 * - beatId: specific beat ID (overrides all other filters)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    // Check if requesting a specific beat
    const beatId = searchParams.get('beatId');
    if (beatId) {
      const beat = await getBeatById(beatId);
      if (!beat) {
        return NextResponse.json(
          { error: 'Beat not found', beatId },
          { status: 404 }
        );
      }
      return NextResponse.json({ beat });
    }

    // Parse query parameters
    const query: BeatsQuery = {
      startDate: searchParams.get('startDate') || undefined,
      endDate: searchParams.get('endDate') || undefined,
      universe: (searchParams.get('universe') as any) || undefined,
      act: searchParams.get('act') ? parseInt(searchParams.get('act')!, 10) : undefined,
      narrativeFunction: searchParams.get('narrativeFunction') || undefined,
      limit: parseInt(searchParams.get('limit') || '50', 10),
      offset: parseInt(searchParams.get('offset') || '0', 10),
    };

    // Default date range: last 7 days
    const endDate = query.endDate ? new Date(query.endDate) : new Date();
    const startDate = query.startDate
      ? new Date(query.startDate)
      : new Date(endDate.getTime() - 7 * 24 * 60 * 60 * 1000);

    // Get beats for date range
    let beats = await getBeatsForDateRange(startDate, endDate);

    // Apply filters
    beats = filterBeats(beats, query);

    // Sort by timestamp (most recent first)
    beats.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    // Get total count before pagination
    const totalCount = beats.length;

    // Apply pagination
    const paginatedBeats = paginateBeats(beats, query.limit || 50, query.offset || 0);

    return NextResponse.json({
      beats: paginatedBeats,
      total: totalCount,
      limit: query.limit,
      offset: query.offset,
      filters: {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        universe: query.universe,
        act: query.act,
        narrativeFunction: query.narrativeFunction,
      },
    });
  } catch (error) {
    console.error('Get beats error:', error);
    return NextResponse.json(
      { error: 'Failed to retrieve beats', details: String(error) },
      { status: 500 }
    );
  }
}
