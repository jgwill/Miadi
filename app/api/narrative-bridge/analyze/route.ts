/**
 * Three-Universe Analysis Endpoint
 * 
 * Analyzes webhook events through Engineer, Ceremony, and Story Engine lenses.
 * Returns a ThreeUniverseAnalysis with lead universe and coherence score.
 */

import { NextRequest, NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '',
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '',
});

// Types
interface WebhookEvent {
  event_type: string;
  event_id: string;
  repository: string;
  action: string;
  timestamp: string;
  sender: string;
  payload: Record<string, unknown>;
}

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

// Engineer World (Mia) - Technical classification
function classifyEngineer(event: WebhookEvent): UniversePerspective {
  const intentMap: Record<string, string> = {
    'issues.opened': 'feature_request',
    'issues.closed': 'task_complete',
    'issues.labeled': 'task_categorization',
    'issues.edited': 'requirement_update',
    'push': 'code_change',
    'pull_request.opened': 'review_request',
    'pull_request.merged': 'integration_complete',
    'pull_request.closed': 'change_abandoned',
    'issue_comment.created': 'discussion',
    'ping': 'system_registration',
    'sub_issues.added': 'dependency_creation',
    'newsessionuuid': 'session_initialization',
  };

  const key = event.action 
    ? `${event.event_type}.${event.action}` 
    : event.event_type;
  
  const intent = intentMap[key] || intentMap[event.event_type] || 'unknown_event';
  
  // Technical confidence based on event type clarity
  let confidence = 0.8;
  if (['push', 'pull_request.merged', 'issues.closed'].includes(key)) {
    confidence = 0.95; // Clear technical events
  }
  
  return {
    intent,
    confidence,
    suggested_flows: getSuggestedEngineerFlows(intent),
    context: {
      priority: determinePriority(event),
      impact_area: determineImpactArea(event),
      technical_risk: assessTechnicalRisk(event),
    },
  };
}

// Ceremony World (Ava8) - Relational classification
function classifyCeremony(event: WebhookEvent): UniversePerspective {
  const intentMap: Record<string, string> = {
    'issues.opened': 'co_creation_invitation',
    'issues.closed': 'completion_acknowledgment',
    'issues.labeled': 'intentional_marking',
    'issue_comment.created': 'dialogue_offering',
    'pull_request.opened': 'contribution_offering',
    'pull_request.merged': 'integration_celebration',
    'ping': 'community_welcome',
    'newsessionuuid': 'journey_beginning',
    'sub_issues.added': 'kinship_weaving',
  };

  const key = event.action 
    ? `${event.event_type}.${event.action}` 
    : event.event_type;
  
  const intent = intentMap[key] || intentMap[event.event_type] || 'acknowledgment';
  
  // Ceremony confidence based on relational significance
  let confidence = 0.7;
  if (['issues.opened', 'pull_request.merged', 'newsessionuuid'].includes(key)) {
    confidence = 0.85; // High relational significance
  }
  
  return {
    intent,
    confidence,
    suggested_flows: getSuggestedCeremonyFlows(intent),
    context: {
      seven_generation_impact: assessSevenGenerationImpact(event),
      relational_implications: assessRelationalImplications(event),
      ke_mapping: assessKeMappings(event),
    },
  };
}

// Story Engine World (Miette) - Narrative classification
function classifyStoryEngine(event: WebhookEvent): UniversePerspective {
  const narrativeFunctionMap: Record<string, { intent: string; act: number; phase: string }> = {
    'issues.opened': { intent: 'inciting_incident', act: 1, phase: 'setup' },
    'issues.labeled': { intent: 'rising_action', act: 2, phase: 'confrontation' },
    'issues.edited': { intent: 'beat', act: 2, phase: 'confrontation' },
    'issues.closed': { intent: 'resolution', act: 3, phase: 'resolution' },
    'pull_request.opened': { intent: 'turning_point', act: 2, phase: 'confrontation' },
    'pull_request.merged': { intent: 'climax', act: 3, phase: 'resolution' },
    'pull_request.closed': { intent: 'false_climax', act: 2, phase: 'confrontation' },
    'push': { intent: 'rising_action', act: 2, phase: 'confrontation' },
    'ping': { intent: 'world_building', act: 1, phase: 'setup' },
    'newsessionuuid': { intent: 'new_chapter', act: 1, phase: 'setup' },
    'sub_issues.added': { intent: 'subplot_branch', act: 2, phase: 'confrontation' },
  };

  const key = event.action 
    ? `${event.event_type}.${event.action}` 
    : event.event_type;
  
  const classification = narrativeFunctionMap[key] 
    || narrativeFunctionMap[event.event_type] 
    || { intent: 'beat', act: 2, phase: 'confrontation' };
  
  // Narrative confidence based on story significance
  let confidence = 0.85;
  if (['issues.opened', 'pull_request.merged', 'issues.closed'].includes(key)) {
    confidence = 0.95; // Major narrative moments
  }
  
  return {
    intent: classification.intent,
    confidence,
    suggested_flows: getSuggestedStoryFlows(classification.intent),
    context: {
      act: classification.act,
      phase: classification.phase,
      throughline: determineThoughline(event),
      character_involvement: identifyCharacterInvolvement(event),
    },
  };
}

// Calculate coherence score (how well do perspectives align?)
function calculateCoherence(
  engineer: UniversePerspective,
  ceremony: UniversePerspective,
  storyEngine: UniversePerspective
): number {
  // Base coherence from average confidence
  const avgConfidence = (engineer.confidence + ceremony.confidence + storyEngine.confidence) / 3;
  
  // Bonus for narrative alignment
  const storyLeads = storyEngine.confidence > Math.max(engineer.confidence, ceremony.confidence);
  const coherenceBonus = storyLeads ? 0.1 : 0;
  
  return Math.min(1, avgConfidence + coherenceBonus);
}

// Determine lead universe (highest confidence, with narrative preference)
function determineLead(
  engineer: UniversePerspective,
  ceremony: UniversePerspective,
  storyEngine: UniversePerspective
): 'engineer' | 'ceremony' | 'story_engine' {
  const perspectives = [
    { universe: 'engineer' as const, confidence: engineer.confidence },
    { universe: 'ceremony' as const, confidence: ceremony.confidence },
    { universe: 'story_engine' as const, confidence: storyEngine.confidence },
  ];
  
  // Sort by confidence descending
  perspectives.sort((a, b) => b.confidence - a.confidence);
  
  // Story engine gets a slight preference if within 0.05 of leader
  if (perspectives[0].universe !== 'story_engine' && 
      storyEngine.confidence >= perspectives[0].confidence - 0.05) {
    return 'story_engine';
  }
  
  return perspectives[0].universe;
}

// Helper functions
function getSuggestedEngineerFlows(intent: string): string[] {
  const flowMap: Record<string, string[]> = {
    feature_request: ['tech_analyzer', 'spec_writer', 'api_designer'],
    task_complete: ['quality_checker', 'documentation_updater'],
    code_change: ['code_reviewer', 'test_validator', 'impact_analyzer'],
    review_request: ['pr_analyzer', 'conflict_detector'],
    integration_complete: ['deploy_validator', 'changelog_writer'],
    session_initialization: ['context_loader', 'workspace_initializer'],
  };
  return flowMap[intent] || ['general_analyzer'];
}

function getSuggestedCeremonyFlows(intent: string): string[] {
  const flowMap: Record<string, string[]> = {
    co_creation_invitation: ['relational_auditor', 'intention_clarifier'],
    completion_acknowledgment: ['gratitude_generator', 'lesson_extractor'],
    dialogue_offering: ['active_listener', 'perspective_bridger'],
    contribution_offering: ['gift_acknowledger', 'ke_mapper'],
    journey_beginning: ['sacred_pause', 'intention_setter'],
  };
  return flowMap[intent] || ['acknowledgment_generator'];
}

function getSuggestedStoryFlows(intent: string): string[] {
  const flowMap: Record<string, string[]> = {
    inciting_incident: ['narrative_analyzer', 'arc_initiator', 'beat_generator'],
    rising_action: ['tension_builder', 'subplot_weaver'],
    turning_point: ['pivotal_moment_analyzer', 'character_arc_tracker'],
    climax: ['resolution_preparer', 'theme_synthesizer'],
    resolution: ['arc_closer', 'wisdom_extractor', 'episode_generator'],
    new_chapter: ['context_weaver', 'continuity_checker'],
  };
  return flowMap[intent] || ['beat_generator'];
}

function determinePriority(event: WebhookEvent): string {
  const labels = (event.payload?.issue as { labels?: Array<{ name?: string }> })?.labels || [];
  if (labels.some(l => l.name?.includes('critical') || l.name?.includes('P0'))) return 'CRITICAL';
  if (labels.some(l => l.name?.includes('high') || l.name?.includes('P1'))) return 'HIGH';
  if (labels.some(l => l.name?.includes('low') || l.name?.includes('P3'))) return 'LOW';
  return 'NORMAL';
}

function determineImpactArea(event: WebhookEvent): string {
  const title = String(
    (event.payload?.issue as { title?: string })?.title || 
    (event.payload?.pull_request as { title?: string })?.title || 
    ''
  ).toLowerCase();
  
  if (title.includes('api') || title.includes('endpoint')) return 'API';
  if (title.includes('ui') || title.includes('frontend') || title.includes('component')) return 'UI';
  if (title.includes('database') || title.includes('db') || title.includes('schema')) return 'DATABASE';
  if (title.includes('webhook') || title.includes('hook')) return 'INTEGRATION';
  if (title.includes('narrative') || title.includes('story')) return 'NARRATIVE';
  return 'GENERAL';
}

function assessTechnicalRisk(event: WebhookEvent): string {
  const title = String(
    (event.payload?.issue as { title?: string })?.title || 
    (event.payload?.pull_request as { title?: string })?.title || 
    ''
  ).toLowerCase();
  
  if (title.includes('breaking') || title.includes('refactor') || title.includes('migration')) return 'HIGH';
  if (title.includes('security') || title.includes('auth')) return 'HIGH';
  return 'LOW';
}

function assessSevenGenerationImpact(event: WebhookEvent): string {
  const title = String(
    (event.payload?.issue as { title?: string })?.title || 
    ''
  ).toLowerCase();
  
  if (title.includes('architecture') || title.includes('foundation') || title.includes('design')) return 'HIGH';
  if (title.includes('ceremony') || title.includes('protocol')) return 'HIGH';
  return 'MODERATE';
}

function assessRelationalImplications(event: WebhookEvent): string[] {
  const implications: string[] = ['developer_community'];
  
  const title = String(
    (event.payload?.issue as { title?: string })?.title || 
    ''
  ).toLowerCase();
  
  if (title.includes('user') || title.includes('ui')) implications.push('end_users');
  if (title.includes('api')) implications.push('api_consumers');
  if (title.includes('document')) implications.push('future_developers');
  
  return implications;
}

function assessKeMappings(event: WebhookEvent): Record<string, string> {
  return {
    type: 'contribution',
    direction: event.event_type.includes('open') ? 'offering' : 'receiving',
    relationship: 'collaborator',
  };
}

function determineThoughline(event: WebhookEvent): string {
  return 'Three worlds must learn to see together';
}

function identifyCharacterInvolvement(event: WebhookEvent): string[] {
  const characters: string[] = [];
  
  // All events involve Mia (technical)
  characters.push('Mia');
  
  // Community/relational events involve Ava8
  if (['issues.opened', 'pull_request', 'issue_comment'].some(t => event.event_type.includes(t))) {
    characters.push('Ava8');
  }
  
  // Narrative-significant events involve Miette
  if (['issues.opened', 'issues.closed', 'pull_request.merged'].some(t => 
    `${event.event_type}.${event.action}`.includes(t) || event.event_type === t
  )) {
    characters.push('Miette');
  }
  
  return characters;
}

// Main analysis function
async function analyzeEvent(event: WebhookEvent): Promise<ThreeUniverseAnalysis> {
  const engineer = classifyEngineer(event);
  const ceremony = classifyCeremony(event);
  const storyEngine = classifyStoryEngine(event);
  
  const leadUniverse = determineLead(engineer, ceremony, storyEngine);
  const coherenceScore = calculateCoherence(engineer, ceremony, storyEngine);
  
  return {
    engineer,
    ceremony,
    story_engine: storyEngine,
    lead_universe: leadUniverse,
    coherence_score: coherenceScore,
  };
}

export async function POST(request: NextRequest) {
  try {
    const event: WebhookEvent = await request.json();
    
    // Validate required fields
    if (!event.event_type || !event.event_id) {
      return NextResponse.json(
        { error: 'Missing required fields: event_type, event_id' },
        { status: 400 }
      );
    }
    
    // Analyze through three universes
    const analysis = await analyzeEvent(event);
    
    // Cache analysis in Redis
    const cacheKey = `ncp:event:${event.event_id}`;
    try {
      await redis.hset(cacheKey, {
        analysis: JSON.stringify(analysis),
        timestamp: new Date().toISOString(),
        event_type: event.event_type,
        lead_universe: analysis.lead_universe,
        coherence_score: analysis.coherence_score,
      });
      // Set TTL of 24 hours
      await redis.expire(cacheKey, 86400);
    } catch (redisError) {
      console.error('Redis cache error (non-fatal):', redisError);
      // Continue even if caching fails
    }
    
    return NextResponse.json(analysis);
    
  } catch (error) {
    console.error('Analysis error:', error);
    return NextResponse.json(
      { error: 'Failed to analyze event', details: String(error) },
      { status: 500 }
    );
  }
}
