import { miadiApi } from '../api-client';
import {
  NarrativeBridgeAnalyzeRequest,
  CreateBeatRequest,
  StoryBeat,
  NarrativePosition,
  ThreeUniverseAnalysis,
  BeatsQuery,
  BeatsListResponse
} from '../types';

/**
 * Narrative Bridge Tools
 *
 * MCP tools for narrative intelligence processing:
 * - Three-universe analysis of GitHub events
 * - Story beat generation and storage
 * - Narrative position tracking and progression
 */

export const narrativeBridgeTools = {
  /**
   * Analyze a webhook event through three-universe lens
   * Returns intent, confidence, and coherence from Engineer, Ceremony, and Story Engine perspectives
   */
  analyzeEvent: async (
    eventType: string,
    eventId: string,
    repository: string,
    action: string,
    timestamp: string,
    sender: string,
    payload: Record<string, unknown>
  ): Promise<{
    success: boolean;
    analysis: ThreeUniverseAnalysis;
    summary: string;
  }> => {
    try {
      const request: NarrativeBridgeAnalyzeRequest = {
        event_type: eventType,
        event_id: eventId,
        repository,
        action,
        timestamp,
        sender,
        payload
      };

      const analysis = await miadiApi.analyzeNarrativeEvent(request);

      return {
        success: true,
        analysis,
        summary: `Event analyzed: lead universe is ${analysis.lead_universe} with coherence ${analysis.coherence_score}`
      };
    } catch (error: any) {
      throw new Error(`Failed to analyze narrative event: ${error.message}`);
    }
  },

  /**
   * Create a story beat from analyzed event
   * Stores beat in Redis and returns beat ID with full beat object
   */
  createBeat: async (
    eventId: string,
    analysis: ThreeUniverseAnalysis,
    rawPayload: Record<string, unknown>
  ): Promise<{
    success: boolean;
    beatId: string;
    beat: StoryBeat;
    message: string;
  }> => {
    try {
      const request: CreateBeatRequest = {
        event_id: eventId,
        analysis,
        raw_payload: rawPayload
      };

      const response = await miadiApi.createStoryBeat(request);

      return {
        success: true,
        beatId: response.beat_id,
        beat: response.beat,
        message: response.message
      };
    } catch (error: any) {
      throw new Error(`Failed to create story beat: ${error.message}`);
    }
  },

  /**
   * Get current narrative position in story arc
   * Returns current act, phase, recent beats, and progression metrics
   */
  getNarrativePosition: async (): Promise<{
    success: boolean;
    position: NarrativePosition;
    summary: string;
  }> => {
    try {
      const position = await miadiApi.getNarrativePosition();

      const summary = `Narrative at Act ${position.current_act} (${position.current_phase}) with ${position.beat_count} beats. ` +
        `Lead universes: Engineer ${position.universe_distribution.engineer}, ` +
        `Ceremony ${position.universe_distribution.ceremony}, ` +
        `Story Engine ${position.universe_distribution.story_engine}. ` +
        `Average coherence: ${position.average_coherence}. ${position.suggested_next}`;

      return {
        success: true,
        position,
        summary
      };
    } catch (error: any) {
      throw new Error(`Failed to get narrative position: ${error.message}`);
    }
  },

  /**
   * Process complete webhook event flow
   * Analyzes event, creates beat, and returns narrative position
   */
  processWebhookEvent: async (
    eventType: string,
    eventId: string,
    repository: string,
    action: string,
    timestamp: string,
    sender: string,
    payload: Record<string, unknown>
  ): Promise<{
    success: boolean;
    analysis: ThreeUniverseAnalysis;
    beat: StoryBeat | null;
    position: NarrativePosition;
    summary: string;
  }> => {
    try {
      // Step 1: Analyze event
      const analyzeResult = await narrativeBridgeTools.analyzeEvent(
        eventType,
        eventId,
        repository,
        action,
        timestamp,
        sender,
        payload
      );

      // Step 2: Create beat
      let beat: StoryBeat | null = null;
      try {
        const beatResult = await narrativeBridgeTools.createBeat(
          eventId,
          analyzeResult.analysis,
          payload
        );
        beat = beatResult.beat;
      } catch (beatError) {
        console.warn(`Beat creation failed (non-fatal): ${beatError}`);
        // Continue even if beat creation fails
      }

      // Step 3: Get narrative position
      const positionResult = await narrativeBridgeTools.getNarrativePosition();

      return {
        success: true,
        analysis: analyzeResult.analysis,
        beat,
        position: positionResult.position,
        summary: `Event processed: ${analyzeResult.summary}. ${positionResult.summary}`
      };
    } catch (error: any) {
      throw new Error(`Failed to process webhook event: ${error.message}`);
    }
  },

  /**
   * List narrative beats with filtering and pagination
   * Supports filtering by date range, universe, act, and narrative function
   */
  listBeats: async (
    startDate?: string,
    endDate?: string,
    universe?: 'engineer' | 'ceremony' | 'story_engine',
    act?: number,
    narrativeFunction?: string,
    limit?: number,
    offset?: number
  ): Promise<{
    success: boolean;
    beats: StoryBeat[];
    total: number;
    summary: string;
  }> => {
    try {
      const query: BeatsQuery = {
        startDate,
        endDate,
        universe,
        act,
        narrativeFunction,
        limit: limit || 50,
        offset: offset || 0
      };

      const response = await miadiApi.getBeats(query);

      const summary = `Retrieved ${response.beats.length} of ${response.total} beats. ` +
        `Filters: ${response.filters.startDate} to ${response.filters.endDate}` +
        (universe ? `, universe=${universe}` : '') +
        (act ? `, act=${act}` : '') +
        (narrativeFunction ? `, function=${narrativeFunction}` : '');

      return {
        success: true,
        beats: response.beats,
        total: response.total,
        summary
      };
    } catch (error: any) {
      throw new Error(`Failed to list beats: ${error.message}`);
    }
  },

  /**
   * Get a specific beat by ID
   */
  getBeat: async (beatId: string): Promise<{
    success: boolean;
    beat: StoryBeat;
    summary: string;
  }> => {
    try {
      const response = await miadiApi.getBeatById(beatId);

      const beat = response.beat;
      const summary = `Beat ${beat.sequence}: ${beat.narrative_function} (Act ${beat.act}, ${beat.phase}). ` +
        `Lead universe: ${beat.lead_universe}, coherence: ${beat.coherence}`;

      return {
        success: true,
        beat,
        summary
      };
    } catch (error: any) {
      throw new Error(`Failed to get beat: ${error.message}`);
    }
  },

  /**
   * Get recent beats from the last N days
   */
  getRecentBeats: async (days: number = 7, limit: number = 20): Promise<{
    success: boolean;
    beats: StoryBeat[];
    total: number;
    summary: string;
  }> => {
    try {
      const endDate = new Date();
      const startDate = new Date(endDate.getTime() - days * 24 * 60 * 60 * 1000);

      const query: BeatsQuery = {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        limit
      };

      const response = await miadiApi.getBeats(query);

      const summary = `Retrieved ${response.beats.length} beats from last ${days} days (${response.total} total).`;

      return {
        success: true,
        beats: response.beats,
        total: response.total,
        summary
      };
    } catch (error: any) {
      throw new Error(`Failed to get recent beats: ${error.message}`);
    }
  }
};
