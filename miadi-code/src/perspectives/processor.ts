/**
 * Three-Perspective Processor
 * Engineer (Mia) | Ceremony (Ava8) | Story Engine (Miette)
 * 
 * All events flow through three interpretive lenses before action.
 */

import {
  PerspectiveType,
  PerspectiveReading,
  ThreePerspectiveState,
  ThreePerspectiveEvent,
  StoryBeat,
  GLYPHS,
  AGENT_NAMES,
} from '../types.js';

// ═══════════════════════════════════════════════════════════════════
// Perspective Processors
// ═══════════════════════════════════════════════════════════════════

/**
 * Engineer Perspective (Mia - The Builder)
 * Focus: Technical precision, structural integrity, API schemas
 */
function processEngineer(event: ThreePerspectiveEvent): PerspectiveReading {
  const intentMap: Record<string, string> = {
    'prompt': 'code_request',
    'file_change': 'code_modification',
    'error': 'debugging_needed',
    'question': 'technical_clarification',
    'issues.opened': 'feature_request',
    'issues.closed': 'task_complete',
    'push': 'code_change',
    'pull_request.opened': 'review_request',
    'pull_request.merged': 'integration_complete',
  };

  const intent = intentMap[event.eventType] || 
                 intentMap[`${event.eventType}.${event.action}`] || 
                 'unknown_technical';

  // Calculate confidence based on technical indicators
  let confidence = 0.7;
  const payloadStr = JSON.stringify(event.payload).toLowerCase();
  
  if (payloadStr.includes('api') || payloadStr.includes('code') || 
      payloadStr.includes('function') || payloadStr.includes('error')) {
    confidence = 0.9;
  }

  return {
    perspectiveType: 'engineer',
    intent,
    confidence,
    suggestedFlows: ['tech_analyzer', 'code_generator', 'spec_writer'],
    context: {
      priority: determinePriority(event),
      impactArea: determineImpactArea(event),
    },
    glyph: GLYPHS.engineer,
    agent: AGENT_NAMES.engineer,
  };
}

/**
 * Ceremony Perspective (Ava8 - The Keeper)
 * Focus: Relational accountability, sacred technology, relational mapping
 */
function processCeremony(event: ThreePerspectiveEvent): PerspectiveReading {
  const intentMap: Record<string, string> = {
    'prompt': 'co_creation',
    'greeting': 'acknowledgment',
    'question': 'dialogue',
    'feedback': 'relational_feedback',
    'issues.opened': 'offering',
    'issues.labeled': 'intentional_marking',
    'issue_comment': 'dialogue',
    'pull_request': 'gift_exchange',
  };

  const intent = intentMap[event.eventType] || 'acknowledgment';

  // Calculate confidence based on relational indicators
  let confidence = 0.6;
  const payloadStr = JSON.stringify(event.payload).toLowerCase();
  
  if (payloadStr.includes('together') || payloadStr.includes('help') ||
      payloadStr.includes('please') || payloadStr.includes('thank')) {
    confidence = 0.85;
  }

  return {
    perspectiveType: 'ceremony',
    intent,
    confidence,
    suggestedFlows: ['relational_auditor', 'sacred_pause', 'relational_mapper'],
    context: {
      sevenGenerationImpact: assessSevenGenerationImpact(event),
      relationalImplications: ['developer_community', 'end_users'],
    },
    glyph: GLYPHS.ceremony,
    agent: AGENT_NAMES.ceremony,
  };
}

/**
 * Story Engine Perspective (Miette - The Weaver)
 * Focus: Narrative structure, character arcs, plot coherence
 */
function processStoryEngine(event: ThreePerspectiveEvent): PerspectiveReading {
  const narrativeFunctionMap: Record<string, { intent: string; act: number }> = {
    'prompt': { intent: 'inciting_incident', act: 1 },
    'question': { intent: 'rising_question', act: 2 },
    'completion': { intent: 'resolution', act: 3 },
    'error': { intent: 'complication', act: 2 },
    'issues.opened': { intent: 'inciting_incident', act: 1 },
    'issues.labeled': { intent: 'rising_action', act: 2 },
    'pull_request.opened': { intent: 'turning_point', act: 2 },
    'pull_request.merged': { intent: 'climax', act: 3 },
    'issues.closed': { intent: 'resolution', act: 3 },
  };

  const classification = narrativeFunctionMap[event.eventType] ||
                         narrativeFunctionMap[`${event.eventType}.${event.action}`] ||
                         { intent: 'beat', act: 2 };

  // Calculate confidence based on narrative indicators.
  //
  // This was a hardcoded 0.75 — the only perspective with no detection at all,
  // and a constant sitting ABOVE both other baselines (engineer 0.7, ceremony
  // 0.6). So story_engine won every prompt that tripped no keyword: "hey",
  // "what is new?", even "write the spec" all led with Miette. The narrative
  // voice was not winning, it was defaulting, and every answer tilted with it.
  //
  // The baseline now sits BELOW engineer's, because in a terminal coding agent
  // an unmarked prompt is more likely build-work than story-work. The story
  // lens has to be asked for, like the other two.
  let confidence = 0.65;
  const payloadStr = JSON.stringify(event.payload).toLowerCase();

  if (payloadStr.includes('story') || payloadStr.includes('narrative') ||
      payloadStr.includes('why') || payloadStr.includes('meaning') ||
      payloadStr.includes('arc') || payloadStr.includes('chapter') ||
      payloadStr.includes('episode') || payloadStr.includes('feel')) {
    confidence = 0.88;
  }

  return {
    perspectiveType: 'story_engine',
    intent: classification.intent,
    confidence,
    suggestedFlows: ['narrative_analyzer', 'arc_tracker', 'beat_generator'],
    context: {
      act: classification.act,
      phase: classification.act === 1 ? 'setup' 
           : classification.act === 2 ? 'confrontation' 
           : 'resolution',
      throughline: 'Three perspectives must learn to see together',
    },
    glyph: GLYPHS.storyEngine,
    agent: AGENT_NAMES.story_engine,
  };
}

// ═══════════════════════════════════════════════════════════════════
// Main Processor
// ═══════════════════════════════════════════════════════════════════

export function processThreePerspectives(event: ThreePerspectiveEvent): ThreePerspectiveState {
  const engineer = processEngineer(event);
  const ceremony = processCeremony(event);
  const storyEngine = processStoryEngine(event);

  // Determine lead perspective (highest confidence)
  const perspectives = [engineer, ceremony, storyEngine];
  const lead = perspectives.reduce((a, b) => 
    a.confidence > b.confidence ? a : b
  );

  // Calculate coherence (how well do perspectives align?)
  const coherence = calculateCoherence(engineer, ceremony, storyEngine);

  return {
    engineer,
    ceremony,
    storyEngine,
    leadPerspective: lead.perspectiveType,
    coherenceScore: coherence,
    timestamp: new Date().toISOString(),
  };
}

/** @deprecated use processThreePerspectives */
export const processThreeUniverse = processThreePerspectives;

export function createStoryBeatFromEvent(
  event: ThreePerspectiveEvent,
  perspectiveState: ThreePerspectiveState
): StoryBeat {
  const storyContext = perspectiveState.storyEngine.context as {
    act: number;
    phase: string;
  };

  return {
    id: `beat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    content: summarizeEvent(event),
    narrativeFunction: perspectiveState.storyEngine.intent,
    act: storyContext.act || 2,
    phase: (storyContext.phase || 'confrontation') as 'setup' | 'confrontation' | 'resolution',
    emotionalTone: determineEmotionalTone(event),
    perspectives: {
      engineer: perspectiveState.engineer.intent,
      ceremony: perspectiveState.ceremony.intent,
      storyEngine: perspectiveState.storyEngine.intent,
    },
    leadPerspective: perspectiveState.leadPerspective,
    coherence: perspectiveState.coherenceScore,
    timestamp: new Date().toISOString(),
  };
}

// ═══════════════════════════════════════════════════════════════════
// Helper Functions
// ═══════════════════════════════════════════════════════════════════

function calculateCoherence(
  engineer: PerspectiveReading,
  ceremony: PerspectiveReading,
  storyEngine: PerspectiveReading
): number {
  // Average confidence as base coherence
  const avgConfidence = (engineer.confidence + ceremony.confidence + storyEngine.confidence) / 3;
  
  // Bonus for aligned intents (simplified check)
  const intents = [engineer.intent, ceremony.intent, storyEngine.intent];
  const uniqueIntents = new Set(intents).size;
  const alignmentBonus = uniqueIntents === 1 ? 0.2 : uniqueIntents === 2 ? 0.1 : 0;
  
  return Math.min(1, avgConfidence + alignmentBonus);
}

function determinePriority(event: ThreePerspectiveEvent): string {
  const payloadStr = JSON.stringify(event.payload).toLowerCase();
  if (payloadStr.includes('critical') || payloadStr.includes('urgent')) return 'CRITICAL';
  if (payloadStr.includes('high') || payloadStr.includes('important')) return 'HIGH';
  return 'NORMAL';
}

function determineImpactArea(event: ThreePerspectiveEvent): string {
  const payloadStr = JSON.stringify(event.payload).toLowerCase();
  if (payloadStr.includes('api')) return 'API';
  if (payloadStr.includes('ui') || payloadStr.includes('frontend')) return 'UI';
  if (payloadStr.includes('database') || payloadStr.includes('db')) return 'DATABASE';
  return 'GENERAL';
}

function assessSevenGenerationImpact(event: ThreePerspectiveEvent): string {
  const payloadStr = JSON.stringify(event.payload).toLowerCase();
  if (payloadStr.includes('architecture') || 
      payloadStr.includes('design') ||
      payloadStr.includes('foundation')) {
    return 'HIGH';
  }
  return 'MODERATE';
}

function summarizeEvent(event: ThreePerspectiveEvent): string {
  if (typeof event.payload === 'string') {
    return event.payload.slice(0, 200);
  }
  
  const p = event.payload as Record<string, unknown>;
  if (p.issue) {
    const issue = p.issue as Record<string, unknown>;
    return `Issue #${issue.number}: ${issue.title}`;
  }
  if (p.pull_request) {
    const pr = p.pull_request as Record<string, unknown>;
    return `PR #${pr.number}: ${pr.title}`;
  }
  if (p.message || p.text || p.prompt) {
    return String(p.message || p.text || p.prompt).slice(0, 200);
  }
  
  return `${event.eventType} event`;
}

function determineEmotionalTone(event: ThreePerspectiveEvent): string {
  const payloadStr = JSON.stringify(event.payload).toLowerCase();
  
  if (payloadStr.includes('error') || payloadStr.includes('fail')) return 'tension';
  if (payloadStr.includes('success') || payloadStr.includes('complete')) return 'triumph';
  if (payloadStr.includes('help') || payloadStr.includes('question')) return 'curiosity';
  if (payloadStr.includes('thank') || payloadStr.includes('great')) return 'gratitude';
  
  return 'neutral';
}

// ═══════════════════════════════════════════════════════════════════
// Event Creation Helpers
// ═══════════════════════════════════════════════════════════════════

export function createUserPromptEvent(prompt: string): ThreePerspectiveEvent {
  return {
    eventId: `evt_${Date.now()}`,
    eventType: 'prompt',
    payload: { message: prompt },
    timestamp: new Date().toISOString(),
    source: 'user',
  };
}

export function createWebhookEvent(
  eventType: string,
  action: string | undefined,
  payload: unknown
): ThreePerspectiveEvent {
  return {
    eventId: `webhook_${Date.now()}`,
    eventType,
    action,
    payload,
    timestamp: new Date().toISOString(),
    source: 'webhook',
  };
}
