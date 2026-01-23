/**
 * Langfuse Tracing for Miadi-Code
 * Narrative-aware tracing across the three universes
 */

import { 
  ThreeUniverseState, 
  StoryBeat, 
  Universe,
  GLYPHS 
} from '../types.js';

// ═══════════════════════════════════════════════════════════════════
// Narrative Event Types
// ═══════════════════════════════════════════════════════════════════

export const NARRATIVE_EVENT_TYPES = {
  // Universe events
  UNIVERSE_ANALYSIS: 'narrative.universe.analysis',
  UNIVERSE_LEAD_DETERMINED: 'narrative.universe.lead',
  
  // Beat events
  BEAT_CREATED: 'narrative.beat.created',
  BEAT_ANALYZED: 'narrative.beat.analyzed',
  BEAT_ENRICHED: 'narrative.beat.enriched',
  
  // Character events
  CHARACTER_ARC_UPDATE: 'narrative.character.arc',
  
  // Theme events
  THEME_DETECTED: 'narrative.theme.detected',
  THEME_TENSION: 'narrative.theme.tension',
  
  // Flow events
  FLOW_ROUTED: 'agent.flow.routed',
  FLOW_EXECUTED: 'agent.flow.executed',
  
  // Session events
  SESSION_START: 'session.start',
  SESSION_CHECKPOINT: 'session.checkpoint',
} as const;

// ═══════════════════════════════════════════════════════════════════
// Tracer Interface (compatible with Langfuse)
// ═══════════════════════════════════════════════════════════════════

export interface NarrativeTrace {
  id: string;
  sessionId: string;
  storyId?: string;
  startTime: Date;
  events: NarrativeTraceEvent[];
  universeStates: ThreeUniverseState[];
  beats: StoryBeat[];
  metadata: Record<string, unknown>;
}

export interface NarrativeTraceEvent {
  id: string;
  type: string;
  timestamp: Date;
  data: Record<string, unknown>;
  parentId?: string;
  glyph?: string;
}

// ═══════════════════════════════════════════════════════════════════
// Narrative Tracer Implementation
// ═══════════════════════════════════════════════════════════════════

export class NarrativeTracer {
  private traces: Map<string, NarrativeTrace> = new Map();
  private currentTraceId: string | null = null;
  private langfuseEnabled: boolean = false;
  private langfuseClient: unknown = null;

  constructor(config?: { langfusePublicKey?: string; langfuseSecretKey?: string; langfuseHost?: string }) {
    if (config?.langfusePublicKey && config?.langfuseSecretKey) {
      this.initLangfuse(config);
    }
  }

  private async initLangfuse(config: { langfusePublicKey?: string; langfuseSecretKey?: string; langfuseHost?: string }): Promise<void> {
    try {
      // Dynamic import to avoid hard dependency
      const { Langfuse } = await import('langfuse');
      this.langfuseClient = new Langfuse({
        publicKey: config.langfusePublicKey!,
        secretKey: config.langfuseSecretKey!,
        baseUrl: config.langfuseHost,
      });
      this.langfuseEnabled = true;
    } catch {
      // Langfuse not available, continue without it
      this.langfuseEnabled = false;
    }
  }

  // ─────────────────────────────────────────────────────────────────
  // Trace Management
  // ─────────────────────────────────────────────────────────────────

  startTrace(sessionId: string, storyId?: string): string {
    const traceId = `trace_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    
    const trace: NarrativeTrace = {
      id: traceId,
      sessionId,
      storyId,
      startTime: new Date(),
      events: [],
      universeStates: [],
      beats: [],
      metadata: {},
    };

    this.traces.set(traceId, trace);
    this.currentTraceId = traceId;

    this.logEvent(NARRATIVE_EVENT_TYPES.SESSION_START, {
      sessionId,
      storyId,
    });

    return traceId;
  }

  endTrace(traceId: string, metrics?: Record<string, number>): void {
    const trace = this.traces.get(traceId);
    if (!trace) return;

    trace.metadata.endTime = new Date().toISOString();
    trace.metadata.metrics = metrics;

    // Flush to Langfuse if enabled
    if (this.langfuseEnabled && this.langfuseClient) {
      this.flushToLangfuse(trace);
    }
  }

  // ─────────────────────────────────────────────────────────────────
  // Event Logging
  // ─────────────────────────────────────────────────────────────────

  logEvent(type: string, data: Record<string, unknown>, parentId?: string): string {
    const trace = this.currentTraceId ? this.traces.get(this.currentTraceId) : null;
    if (!trace) return '';

    const eventId = `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    
    const event: NarrativeTraceEvent = {
      id: eventId,
      type,
      timestamp: new Date(),
      data,
      parentId,
      glyph: this.getGlyphForEventType(type),
    };

    trace.events.push(event);
    return eventId;
  }

  logUniverseAnalysis(state: ThreeUniverseState): string {
    const trace = this.currentTraceId ? this.traces.get(this.currentTraceId) : null;
    if (trace) {
      trace.universeStates.push(state);
    }

    const eventId = this.logEvent(NARRATIVE_EVENT_TYPES.UNIVERSE_ANALYSIS, {
      engineer: {
        intent: state.engineer.intent,
        confidence: state.engineer.confidence,
      },
      ceremony: {
        intent: state.ceremony.intent,
        confidence: state.ceremony.confidence,
      },
      storyEngine: {
        intent: state.storyEngine.intent,
        confidence: state.storyEngine.confidence,
      },
      leadUniverse: state.leadUniverse,
      coherence: state.coherenceScore,
    });

    this.logEvent(NARRATIVE_EVENT_TYPES.UNIVERSE_LEAD_DETERMINED, {
      universe: state.leadUniverse,
      confidence: this.getLeadConfidence(state),
    }, eventId);

    return eventId;
  }

  logBeatCreation(beat: StoryBeat): string {
    const trace = this.currentTraceId ? this.traces.get(this.currentTraceId) : null;
    if (trace) {
      trace.beats.push(beat);
    }

    return this.logEvent(NARRATIVE_EVENT_TYPES.BEAT_CREATED, {
      beatId: beat.id,
      narrativeFunction: beat.narrativeFunction,
      act: beat.act,
      phase: beat.phase,
      leadUniverse: beat.leadUniverse,
      coherence: beat.coherence,
      emotionalTone: beat.emotionalTone,
    });
  }

  logFlowRouting(intent: string, selectedFlows: string[], universe: Universe): string {
    return this.logEvent(NARRATIVE_EVENT_TYPES.FLOW_ROUTED, {
      intent,
      selectedFlows,
      universe,
    });
  }

  // ─────────────────────────────────────────────────────────────────
  // Helpers
  // ─────────────────────────────────────────────────────────────────

  private getGlyphForEventType(type: string): string {
    if (type.includes('universe')) return GLYPHS.miadi;
    if (type.includes('beat')) return GLYPHS.beat;
    if (type.includes('character')) return GLYPHS.mia;
    if (type.includes('theme')) return GLYPHS.storyEngine;
    if (type.includes('flow')) return GLYPHS.engineer;
    return GLYPHS.info;
  }

  private getLeadConfidence(state: ThreeUniverseState): number {
    switch (state.leadUniverse) {
      case 'engineer': return state.engineer.confidence;
      case 'ceremony': return state.ceremony.confidence;
      case 'story_engine': return state.storyEngine.confidence;
    }
  }

  private flushToLangfuse(trace: NarrativeTrace): void {
    // Would send trace to Langfuse
    // For now, just log to console in debug mode
    if (process.env.DEBUG) {
      console.log('[Langfuse] Trace:', trace.id, 'Events:', trace.events.length);
    }
  }

  // ─────────────────────────────────────────────────────────────────
  // Trace Retrieval
  // ─────────────────────────────────────────────────────────────────

  getTrace(traceId: string): NarrativeTrace | undefined {
    return this.traces.get(traceId);
  }

  getCurrentTrace(): NarrativeTrace | undefined {
    return this.currentTraceId ? this.traces.get(this.currentTraceId) : undefined;
  }

  formatTraceForDisplay(): string {
    const trace = this.getCurrentTrace();
    if (!trace) return 'No active trace';

    const lines: string[] = [
      `📊 Trace: ${trace.id}`,
      `   Session: ${trace.sessionId}`,
      `   Events: ${trace.events.length}`,
      `   Beats: ${trace.beats.length}`,
      '',
    ];

    // Show last 5 events
    const recentEvents = trace.events.slice(-5);
    for (const evt of recentEvents) {
      const glyph = evt.glyph || '•';
      const shortType = evt.type.split('.').pop();
      lines.push(`   ${glyph} ${shortType}`);
    }

    return lines.join('\n');
  }
}

// ═══════════════════════════════════════════════════════════════════
// Global Tracer Instance
// ═══════════════════════════════════════════════════════════════════

let globalTracer: NarrativeTracer | null = null;

export function getTracer(config?: { langfusePublicKey?: string; langfuseSecretKey?: string; langfuseHost?: string }): NarrativeTracer {
  if (!globalTracer) {
    globalTracer = new NarrativeTracer(config);
  }
  return globalTracer;
}
