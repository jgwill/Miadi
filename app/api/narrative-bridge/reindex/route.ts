/**
 * Beat Reindexing Endpoint
 *
 * Migrates legacy beats from individual hashes to daily lists.
 * This is a one-time operation for beats created before the daily list structure was implemented.
 */

import { NextRequest, NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '',
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '',
});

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
 * POST /api/narrative-bridge/reindex
 *
 * Reindex all individual beat hashes into daily lists.
 * This is a migration operation for legacy beats.
 */
export async function POST(request: NextRequest) {
  try {
    console.log('Starting beat reindexing...');

    // Get all individual beat hash keys
    const keys = await redis.keys('ncp:beat:*') as string[];
    console.log(`Found ${keys.length} individual beat hashes`);

    const results = {
      total: keys.length,
      processed: 0,
      indexed: 0,
      skipped: 0,
      errors: 0,
      byDate: {} as Record<string, number>,
    };

    // Process each beat
    for (const key of keys) {
      results.processed++;

      try {
        // Fetch beat hash
        const beatHash = await redis.hgetall(key) as Record<string, string>;
        if (!beatHash || Object.keys(beatHash).length === 0) {
          results.skipped++;
          continue;
        }

        // Parse beat
        const beat = parseBeatHash(beatHash);
        if (!beat || !beat.timestamp) {
          results.skipped++;
          continue;
        }

        // Extract date for daily list key
        const date = new Date(beat.timestamp).toISOString().split('T')[0];
        const beatsListKey = `ncp:beats:${date}`;

        // Check if beat already exists in daily list
        const existingBeats = await redis.lrange(beatsListKey, 0, -1) as string[];
        const beatExists = existingBeats.some(beatJson => {
          try {
            const existingBeat = JSON.parse(beatJson);
            return existingBeat.id === beat.id;
          } catch {
            return false;
          }
        });

        if (beatExists) {
          results.skipped++;
          console.log(`Beat ${beat.id} already in daily list ${beatsListKey}`);
          continue;
        }

        // Add to daily list
        await redis.lpush(beatsListKey, JSON.stringify(beat));

        // Set TTL (7 days = 604800 seconds)
        await redis.expire(beatsListKey, 604800);

        results.indexed++;
        results.byDate[date] = (results.byDate[date] || 0) + 1;

        console.log(`Indexed beat ${beat.id} to ${beatsListKey}`);
      } catch (error) {
        results.errors++;
        console.error(`Error processing beat ${key}:`, error);
      }
    }

    console.log('Reindexing complete:', results);

    return NextResponse.json({
      message: 'Beat reindexing complete',
      results,
      summary: `Processed ${results.processed} beats: ${results.indexed} indexed, ${results.skipped} skipped, ${results.errors} errors`,
    });
  } catch (error) {
    console.error('Reindexing error:', error);
    return NextResponse.json(
      { error: 'Failed to reindex beats', details: String(error) },
      { status: 500 }
    );
  }
}

/**
 * GET /api/narrative-bridge/reindex
 *
 * Get reindexing status (dry run - shows what would be reindexed)
 */
export async function GET(request: NextRequest) {
  try {
    // Get all individual beat hash keys
    const keys = await redis.keys('ncp:beat:*') as string[];

    const analysis = {
      totalBeats: keys.length,
      sampleBeats: [] as Array<{ id: string; date: string; inDailyList: boolean }>,
      dateDistribution: {} as Record<string, number>,
    };

    // Sample first 10 beats for analysis
    const sampleKeys = keys.slice(0, 10);

    for (const key of sampleKeys) {
      try {
        const beatHash = await redis.hgetall(key) as Record<string, string>;
        const beat = parseBeatHash(beatHash);

        if (beat && beat.timestamp) {
          const date = new Date(beat.timestamp).toISOString().split('T')[0];
          const beatsListKey = `ncp:beats:${date}`;

          // Check if already in daily list
          const existingBeats = await redis.lrange(beatsListKey, 0, -1) as string[];
          const inDailyList = existingBeats.some(beatJson => {
            try {
              const existingBeat = JSON.parse(beatJson);
              return existingBeat.id === beat.id;
            } catch {
              return false;
            }
          });

          analysis.sampleBeats.push({
            id: beat.id,
            date,
            inDailyList,
          });

          analysis.dateDistribution[date] = (analysis.dateDistribution[date] || 0) + 1;
        }
      } catch (error) {
        console.error(`Error analyzing beat ${key}:`, error);
      }
    }

    return NextResponse.json({
      message: 'Reindexing status (dry run)',
      analysis,
      recommendation: analysis.sampleBeats.some(b => !b.inDailyList)
        ? 'Some beats are not in daily lists. Run POST /api/narrative-bridge/reindex to reindex.'
        : 'All sampled beats are already in daily lists.',
    });
  } catch (error) {
    console.error('Status check error:', error);
    return NextResponse.json(
      { error: 'Failed to check reindexing status', details: String(error) },
      { status: 500 }
    );
  }
}
