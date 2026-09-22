/**
 * Langfuse Tracing for Miadi-Code
 * Narrative-aware tracing across the three perspectives
 */

import { 
  ThreePerspectiveState, 
  StoryBeat, 
  PerspectiveType,
  GLYPHS 
} from '../types.js';

// ═══════════════════════════════════════════════════════════════════
// Narrative Event Types
// ═══════════════════════════════════════════════════════════════════

export const NARRATIVE_EVENT_TYPES = {
  // Perspective events
  PERSPECTIVE_ANALYSIS: 'narrative.perspective.analysis',
  PERSPECTIVE_LEAD_DETERMINED: 'narrative.perspective.lead',
  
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
  perspectiveStates: ThreePerspectiveState[];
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
    return this._initTrace(traceId, sessionId, storyId);
  }

  /**
   * Start a trace using an external trace ID from correlation headers.
   * This enables cross-system coordination via HTTP headers.
   * 
   * @param externalTraceId - Trace ID from X-Narrative-Trace-Id header
   * @param sessionId - Session identifier
   * @param storyId - Optional story identifier
   */
  startTraceFromHeaders(externalTraceId: string, sessionId: string, storyId?: string): string {
    return this._initTrace(externalTraceId, sessionId, storyId, true);
  }

  private _initTrace(traceId: string, sessionId: string, storyId?: string, isExternal = false): string {
    const trace: NarrativeTrace = {
      id: traceId,
      sessionId,
      storyId,
      startTime: new Date(),
      events: [],
      perspectiveStates: [],
      beats: [],
      metadata: {
        isExternalTrace: isExternal,
        source: isExternal ? 'correlation_header' : 'local',
      },
    };

    this.traces.set(traceId, trace);
    this.currentTraceId = traceId;

    this.logEvent(NARRATIVE_EVENT_TYPES.SESSION_START, {
      sessionId,
      storyId,
      isExternalTrace: isExternal,
    });

    return traceId;
  }

  /**
   * Get correlation headers for outbound HTTP requests.
   * Include these headers when calling downstream services
   * to enable cross-system trace correlation.
   */
  getCorrelationHeaders(): Record<string, string> {
    const trace = this.getCurrentTrace();
    if (!trace) return {};

    return {
      'X-Narrative-Trace-Id': trace.id,
      'X-Story-Id': trace.storyId || '',
      'X-Session-Id': trace.sessionId,
    };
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

  logPerspectiveAnalysis(state: ThreePerspectiveState): string {
    const trace = this.currentTraceId ? this.traces.get(this.currentTraceId) : null;
    if (trace) {
      trace.perspectiveStates.push(state);
    }

    const eventId = this.logEvent(NARRATIVE_EVENT_TYPES.PERSPECTIVE_ANALYSIS, {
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
      leadPerspective: state.leadPerspective,
      coherence: state.coherenceScore,
    });

    this.logEvent(NARRATIVE_EVENT_TYPES.PERSPECTIVE_LEAD_DETERMINED, {
      leadPerspective: state.leadPerspective,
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
      leadPerspective: beat.leadPerspective,
      coherence: beat.coherence,
      emotionalTone: beat.emotionalTone,
    });
  }

  logFlowRouting(intent: string, selectedFlows: string[], perspectiveType: PerspectiveType): string {
    return this.logEvent(NARRATIVE_EVENT_TYPES.FLOW_ROUTED, {
      intent,
      selectedFlows,
      perspectiveType,
    });
  }

  // ─────────────────────────────────────────────────────────────────
  // Helpers
  // ─────────────────────────────────────────────────────────────────

  private getGlyphForEventType(type: string): string {
    if (type.includes('perspective')) return GLYPHS.miadi;
    if (type.includes('beat')) return GLYPHS.beat;
    if (type.includes('character')) return GLYPHS.mia;
    if (type.includes('theme')) return GLYPHS.storyEngine;
    if (type.includes('flow')) return GLYPHS.engineer;
    return GLYPHS.info;
  }

  private getLeadConfidence(state: ThreePerspectiveState): number {
    switch (state.leadPerspective) {
      case 'engineer': return state.engineer.confidence;
      case 'ceremony': return state.ceremony.confidence;
      case 'story_engine': return state.storyEngine.confidence;
    }
  }

  private async flushToLangfuse(trace: NarrativeTrace): Promise<void> {
    if (!this.langfuseEnabled || !this.langfuseClient) {
      if (process.env.DEBUG) {
        console.log('[Langfuse] Not enabled, trace:', trace.id, 'Events:', trace.events.length);
      }
      return;
    }

    try {
      const client = this.langfuseClient as { 
        trace: (params: Record<string, unknown>) => { 
          span: (params: Record<string, unknown>) => void;
          update: (params: Record<string, unknown>) => void;
        };
        flush: () => Promise<void>;
      };

      // Create Langfuse trace with our trace ID
      const langfuseTrace = client.trace({
        id: trace.id,
        name: `narrative-${trace.storyId || trace.sessionId}`,
        sessionId: trace.sessionId,
        metadata: {
          ...trace.metadata,
          source: 'miadi-code',
          storyId: trace.storyId,
          beatsCount: trace.beats.length,
          eventsCount: trace.events.length,
        },
      });

      // Log each event as a span
      for (const event of trace.events) {
        langfuseTrace.span({
          name: event.type,
          startTime: event.timestamp,
          metadata: {
            glyph: event.glyph,
            parentId: event.parentId,
            ...event.data,
          },
        });
      }

      // Update trace with final metrics
      langfuseTrace.update({
        output: {
          perspectiveStates: trace.perspectiveStates.length,
          beats: trace.beats.map(b => ({ id: b.id, function: b.narrativeFunction })),
        },
      });

      await client.flush();

      if (process.env.DEBUG) {
        console.log('[Langfuse] Flushed trace:', trace.id, 'Events:', trace.events.length);
      }
    } catch (err) {
      console.error('[Langfuse] Flush error:', err);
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
