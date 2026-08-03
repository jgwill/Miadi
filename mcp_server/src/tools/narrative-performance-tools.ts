import { miadiApi } from '../api-client';
import { isNotFound, notFoundResult } from '../api-error';

/**
 * Narrative Performance Tools
 * 
 * MCP tools for managing narrative performance sessions - transforming
 * text into rich audio experiences with ceremonial pacing and AVEN parameters.
 */

export interface PerformanceSession {
  sessionId: string;
  textContent: string;
  mode?: 'soft_ritual' | 'emotional_storytelling' | 'technical_epic';
  performerName?: string;
  voiceGender?: 'MALE' | 'FEMALE' | 'NEUTRAL';
  languageCode?: string;
  emotionalTone?: string;
  breathParameters?: {
    pacing?: string;
    intensity?: string;
  };
  voiceParameters?: {
    pitch?: number;
    speakingRate?: number;
    volumeGainDb?: number;
  };
  visualPresence?: {
    accompaniment?: string;
  };
}

export interface PerformanceResponse {
  sessionId: string;
  status: string;
  audioUrl?: string;
  metadata?: any;
}

export const narrativePerformanceTools = {
  /**
   * Create a new narrative performance session
   */
  createPerformance: async (
    textContent: string,
    mode?: string,
    performerName?: string,
    voiceGender?: string,
    languageCode?: string
  ): Promise<PerformanceResponse> => {
    try {
      if (!textContent) {
        throw new Error('Text content is required for performance');
      }

      const sessionData: any = {
        textContent,
        mode: mode || 'emotional_storytelling',
        performerName: performerName || 'Narrator',
        voiceGender: voiceGender || 'NEUTRAL',
        languageCode: languageCode || 'en-US'
      };

      return await miadiApi.createNarrativePerformance(sessionData);
    } catch (error: any) {
      throw error;
    }
  },

  /**
   * Get narrative performance session details
   */
  getPerformance: async (sessionId: string): Promise<PerformanceResponse> => {
    try {
      if (!sessionId) {
        throw new Error('Session ID is required');
      }

      return await miadiApi.getNarrativePerformance(sessionId);
    } catch (error: any) {
      if (isNotFound(error)) {
        return notFoundResult('performance session', sessionId, {
          suggestion: 'Use listPerformances to see which sessions exist.'
        }) as any;
      }
      throw error;
    }
  },

  /**
   * Delete a narrative performance session
   */
  deletePerformance: async (sessionId: string): Promise<{ success: boolean; message: string }> => {
    try {
      if (!sessionId) {
        throw new Error('Session ID is required');
      }

      return await miadiApi.deleteNarrativePerformance(sessionId);
    } catch (error: any) {
      throw error;
    }
  },

  /**
   * List all performance sessions
   */
  listPerformances: async (): Promise<any> => {
    try {
      return await miadiApi.listNarrativePerformances();
    } catch (error: any) {
      throw error;
    }
  }
};
