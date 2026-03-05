/**
 * Get Narrative Position Endpoint
 * 
 * Returns the current position in the narrative arc:
 * - Current act (1, 2, or 3)
 * - Current phase (setup, confrontation, resolution)
 * - Recent beats
 * - Story progression metrics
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
  content: string;
  lead_universe: string;
  coherence: number;
}

interface NarrativePosition {
  current_act: number;
  current_phase: 'setup' | 'confrontation' | 'resolution';
  beat_count: number;
  recent_beats: StoryBeat[];
  universe_distribution: {
    engineer: number;
    ceremony: number;
    story_engine: number;
  };
  narrative_functions: Record<string, number>;
  average_coherence: number;
  suggested_next: string;
}

// Determine current act based on beat count and narrative functions
function determineAct(beats: StoryBeat[]): number {
  const beatCount = beats.length;
  
  // Check for resolution signals
  const hasResolution = beats.some(b => 
    ['resolution', 'climax'].includes(b.narrative_function)
  );
  
  // Check for turning points (transition to Act 2)
  const hasTurningPoint = beats.some(b => 
    ['turning_point', 'rising_action'].includes(b.narrative_function)
  );
  
  if (hasResolution || beatCount > 15) {
    return 3;
  } else if (hasTurningPoint || beatCount > 5) {
    return 2;
  }
  return 1;
}

// Determine phase from act
function determinePhase(act: number): 'setup' | 'confrontation' | 'resolution' {
  switch (act) {
    case 1: return 'setup';
    case 3: return 'resolution';
    default: return 'confrontation';
  }
}

// Calculate universe distribution
function calculateUniverseDistribution(beats: StoryBeat[]): { engineer: number; ceremony: number; story_engine: number } {
  const distribution = { engineer: 0, ceremony: 0, story_engine: 0 };
  
  for (const beat of beats) {
    if (beat.lead_universe in distribution) {
      distribution[beat.lead_universe as keyof typeof distribution]++;
    }
  }
  
  return distribution;
}

// Count narrative functions
function countNarrativeFunctions(beats: StoryBeat[]): Record<string, number> {
  const counts: Record<string, number> = {};
  
  for (const beat of beats) {
    const func = beat.narrative_function || 'unknown';
    counts[func] = (counts[func] || 0) + 1;
  }
  
  return counts;
}

// Calculate average coherence
function calculateAverageCoherence(beats: StoryBeat[]): number {
  if (beats.length === 0) return 0;
  
  const total = beats.reduce((sum, b) => sum + (b.coherence || 0.5), 0);
  return Math.round((total / beats.length) * 100) / 100;
}

// Suggest next narrative beat type
function suggestNext(act: number, functions: Record<string, number>): string {
  // In Act 1, suggest inciting incident if not yet present
  if (act === 1 && !functions['inciting_incident']) {
    return 'Awaiting inciting incident to begin the journey';
  }
  
  // In Act 2, suggest rising action or turning point
  if (act === 2) {
    if (!functions['turning_point']) {
      return 'Building toward a turning point';
    }
    if ((functions['rising_action'] || 0) < 3) {
      return 'Continue rising action to build tension';
    }
    return 'Approaching climax - major conflict resolution ahead';
  }
  
  // In Act 3, suggest resolution
  if (act === 3) {
    if (!functions['resolution']) {
      return 'Ready for resolution - tie up remaining threads';
    }
    return 'Story arc complete - ready for next episode';
  }
  
  return 'Continue developing the narrative';
}

export async function GET(request: NextRequest) {
  try {
    // Get today's beats key
    const today = new Date().toISOString().split('T')[0];
    const beatsListKey = `ncp:beats:${today}`;
    
    // Fetch recent beats
    let beats: StoryBeat[] = [];
    try {
      const rawBeats = await redis.lrange(beatsListKey, 0, 50);
      beats = rawBeats.map((b) => {
        try {
          return typeof b === 'string' ? JSON.parse(b) : b;
        } catch {
          return null;
        }
      }).filter((b): b is StoryBeat => b !== null);
    } catch (redisError) {
      console.error('Redis fetch error:', redisError);
      // Return empty state if Redis fails
    }
    
    // Calculate narrative position
    const currentAct = determineAct(beats);
    const currentPhase = determinePhase(currentAct);
    const universeDistribution = calculateUniverseDistribution(beats);
    const narrativeFunctions = countNarrativeFunctions(beats);
    const averageCoherence = calculateAverageCoherence(beats);
    const suggestedNext = suggestNext(currentAct, narrativeFunctions);
    
    const position: NarrativePosition = {
      current_act: currentAct,
      current_phase: currentPhase,
      beat_count: beats.length,
      recent_beats: beats.slice(0, 10), // Return only 10 most recent
      universe_distribution: universeDistribution,
      narrative_functions: narrativeFunctions,
      average_coherence: averageCoherence,
      suggested_next: suggestedNext,
    };
    
    return NextResponse.json(position);
    
  } catch (error) {
    console.error('Get position error:', error);
    return NextResponse.json(
      { error: 'Failed to get narrative position', details: String(error) },
      { status: 500 }
    );
  }
}
