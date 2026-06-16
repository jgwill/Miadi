/**
 * Create Story Beat Endpoint
 * 
 * Creates a story beat from an analyzed webhook event.
 * Stores beats in Redis for episode generation.
 */

import { NextRequest, NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '',
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '',
});

// Types
interface UniversePerspective {
  intent: string;
  confidence: number;
  suggested_flows: string[];
  context: Record<string, unknown>;
}

interface ThreeUniverseAnalysis {
  engineer: UniversePerspective;
  ceremony: UniversePerspective;
  story_engine: UniversePerspective;
  lead_universe: 'engineer' | 'ceremony' | 'story_engine';
  coherence_score: number;
}

interface CreateBeatRequest {
  event_id: string;
  analysis: ThreeUniverseAnalysis;
  raw_payload: Record<string, unknown>;
}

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

// Summarize event into content string
function summarizeEvent(payload: Record<string, unknown>): string {
  // Issue events
  if (payload.issue) {
    const issue = payload.issue as { number?: number; title?: string; state?: string };
    return `Issue #${issue.number}: ${issue.title}`;
  }
  
  // PR events
  if (payload.pull_request) {
    const pr = payload.pull_request as { number?: number; title?: string };
    return `PR #${pr.number}: ${pr.title}`;
  }
  
  // Push events
  if (payload.commits) {
    const commits = payload.commits as Array<{ message?: string }>;
    return `Push with ${commits.length} commit(s): ${commits[0]?.message || 'unknown'}`;
  }
  
  // Session events
  if (payload.session) {
    const session = payload.session as { id?: string; namespace?: string };
    return `New session ${session.id?.substring(0, 8)}... in ${session.namespace}`;
  }
  
  return 'Event processed';
}

// Determine tones from analysis
function determineTones(analysis: ThreeUniverseAnalysis): string[] {
  const tones: string[] = [];
  
  // Engineer perspective tones
  const engineerIntent = analysis.engineer.intent;
  if (['feature_request', 'code_change'].includes(engineerIntent)) tones.push('productive');
  if (engineerIntent === 'task_complete') tones.push('satisfying');
  if (engineerIntent === 'review_request') tones.push('collaborative');
  
  // Ceremony perspective tones
  const ceremonyIntent = analysis.ceremony.intent;
  if (ceremonyIntent.includes('invitation')) tones.push('welcoming');
  if (ceremonyIntent.includes('celebration')) tones.push('joyful');
  if (ceremonyIntent === 'journey_beginning') tones.push('anticipatory');
  
  // Story engine perspective tones
  const storyIntent = analysis.story_engine.intent;
  if (storyIntent === 'inciting_incident') tones.push('discovery');
  if (storyIntent === 'turning_point') tones.push('pivotal');
  if (storyIntent === 'climax') tones.push('intense');
  if (storyIntent === 'resolution') tones.push('closure');
  
  // Default if no tones
  if (tones.length === 0) tones.push('neutral');
  
  return tones;
}

// Identify characters involved
function identifyCharacters(analysis: ThreeUniverseAnalysis): string[] {
  const characters: string[] = [];
  
  // Lead universe determines primary character
  switch (analysis.lead_universe) {
    case 'engineer':
      characters.push('Mia');
      break;
    case 'ceremony':
      characters.push('Ava8');
      break;
    case 'story_engine':
      characters.push('Miette');
      break;
  }
  
  // High confidence in other universes includes their characters
  if (analysis.engineer.confidence > 0.8 && !characters.includes('Mia')) {
    characters.push('Mia');
  }
  if (analysis.ceremony.confidence > 0.8 && !characters.includes('Ava8')) {
    characters.push('Ava8');
  }
  if (analysis.story_engine.confidence > 0.9 && !characters.includes('Miette')) {
    characters.push('Miette');
  }
  
  return characters;
}

// Get current beat count for sequencing
async function getCurrentBeatCount(sessionKey: string): Promise<number> {
  try {
    const count = await redis.llen(sessionKey);
    return count || 0;
  } catch {
    return 0;
  }
}

export async function POST(request: NextRequest) {
  try {
    const { event_id, analysis, raw_payload }: CreateBeatRequest = await request.json();
    
    // Validate required fields
    if (!event_id || !analysis) {
      return NextResponse.json(
        { error: 'Missing required fields: event_id, analysis' },
        { status: 400 }
      );
    }
    
    // Get story engine context
    const storyContext = analysis.story_engine.context as {
      act?: number;
      phase?: string;
    };
    
    // Determine session key (use current day as default grouping)
    const today = new Date().toISOString().split('T')[0];
    const beatsListKey = `ncp:beats:${today}`;
    
    // Get sequence number
    const sequence = await getCurrentBeatCount(beatsListKey) + 1;
    
    // Generate beat ID
    const beatId = `beat_${Date.now()}_${event_id.substring(0, 8)}`;
    
    // Create the story beat
    const beat: StoryBeat = {
      id: beatId,
      event_id,
      timestamp: new Date().toISOString(),
      sequence,
      narrative_function: analysis.story_engine.intent,
      act: storyContext.act || 2,
      phase: storyContext.phase || 'confrontation',
      summary: `Beat ${sequence}: ${analysis.story_engine.intent}`,
      perspectives: {
        engineer: analysis.engineer.intent,
        ceremony: analysis.ceremony.intent,
        story_engine: analysis.story_engine.intent,
      },
      lead_universe: analysis.lead_universe,
      coherence: analysis.coherence_score,
      content: summarizeEvent(raw_payload || {}),
      tones: determineTones(analysis),
      characters: identifyCharacters(analysis),
      metadata: {
        engineer_confidence: analysis.engineer.confidence,
        ceremony_confidence: analysis.ceremony.confidence,
        story_engine_confidence: analysis.story_engine.confidence,
        suggested_flows: analysis[analysis.lead_universe].suggested_flows,
      },
    };
    
    // Store beat in Redis
    try {
      // Add to today's beats list
      await redis.lpush(beatsListKey, JSON.stringify(beat));
      
      // Store individual beat hash
      await redis.hset(`ncp:beat:${beatId}`, {
        ...beat,
        perspectives: JSON.stringify(beat.perspectives),
        tones: JSON.stringify(beat.tones),
        characters: JSON.stringify(beat.characters),
        metadata: JSON.stringify(beat.metadata),
      });
      
      // Update current beat pointer
      await redis.set('ncp:beats:current:latest', beatId);
      
      // Set TTLs (7 days for beats)
      await redis.expire(beatsListKey, 604800);
      await redis.expire(`ncp:beat:${beatId}`, 604800);
      
    } catch (redisError) {
      console.error('Redis storage error (non-fatal):', redisError);
      // Continue even if storage fails
    }
    
    return NextResponse.json({
      beat_id: beatId,
      storage_keys: {
        beat_hash: `ncp:beat:${beatId}`,
        list_key: beatsListKey,
        current_pointer: 'ncp:beats:current:latest'
      },
      beat,
      message: `Story beat created: ${beat.narrative_function} (Act ${beat.act}, ${beat.phase})`,
    });
    
  } catch (error) {
    console.error('Create beat error:', error);
    return NextResponse.json(
      { error: 'Failed to create story beat', details: String(error) },
      { status: 500 }
    );
  }
}
