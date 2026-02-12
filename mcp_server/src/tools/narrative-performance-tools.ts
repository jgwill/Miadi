import { miadiApi } from '../api-client';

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
      throw new Error(`Failed to create narrative performance: ${error.message}`);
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
      throw new Error(`Failed to get narrative performance: ${error.message}`);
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
      throw new Error(`Failed to delete narrative performance: ${error.message}`);
    }
  },

  /**
   * List all performance sessions
   */
  listPerformances: async (): Promise<PerformanceResponse[]> => {
    try {
      return await miadiApi.listNarrativePerformances();
    } catch (error: any) {
      throw new Error(`Failed to list narrative performances: ${error.message}`);
    }
  }
};
