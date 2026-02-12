import { miadiApi } from '../api-client';
import {
  SessionStartRequest,
  SessionStartResponse,
  SessionCurrentResponse,
  SessionSwitchModeRequest,
  SessionSwitchPersonaRequest,
  SessionListResponse,
  ContextVariable
} from '../types';

export const sessionTools = {
  /**
   * Start a new agent session with specified persona and mode
   */
  startSession: async (
    persona: string,
    mode: string,
    userId?: string,
    contextOverrides?: ContextVariable[]
  ): Promise<SessionStartResponse> => {
    try {
      if (!persona || !mode) {
        throw new Error('Persona and mode are required');
      }

      const requestBody: SessionStartRequest = {
        persona,
        mode
      };

      if (userId) requestBody.userId = userId;
      if (contextOverrides) requestBody.contextOverrides = contextOverrides;

      return await miadiApi.startSession(requestBody);
    } catch (error: any) {
      throw new Error(`Failed to start session: ${error.message}`);
    }
  },

  /**
   * Get current session details
   */
  getCurrentSession: async (sessionId?: string): Promise<SessionCurrentResponse> => {
    try {
      return await miadiApi.getCurrentSession(sessionId);
    } catch (error: any) {
      throw new Error(`Failed to get current session: ${error.message}`);
    }
  },

  /**
   * Switch mode in an existing session
   */
  switchMode: async (
    sessionId: string,
    newMode: string,
    contextOverrides?: ContextVariable[]
  ): Promise<SessionCurrentResponse> => {
    try {
      if (!sessionId || !newMode) {
        throw new Error('Session ID and new mode are required');
      }

      const requestBody: SessionSwitchModeRequest = {
        sessionId,
        newMode
      };

      if (contextOverrides) requestBody.contextOverrides = contextOverrides;

      return await miadiApi.switchMode(requestBody);
    } catch (error: any) {
      throw new Error(`Failed to switch mode: ${error.message}`);
    }
  },

  /**
   * Switch persona in an existing session
   */
  switchPersona: async (
    sessionId: string,
    newPersona: string,
    preserveMode?: boolean
  ): Promise<SessionCurrentResponse> => {
    try {
      if (!sessionId || !newPersona) {
        throw new Error('Session ID and new persona are required');
      }

      const requestBody: SessionSwitchPersonaRequest = {
        sessionId,
        newPersona
      };

      if (preserveMode !== undefined) requestBody.preserveMode = preserveMode;

      return await miadiApi.switchPersona(requestBody);
    } catch (error: any) {
      throw new Error(`Failed to switch persona: ${error.message}`);
    }
  },

  /**
   * End an active session
   */
  endSession: async (sessionId: string): Promise<{ success: boolean; message: string; timestamp: string }> => {
    try {
      if (!sessionId) {
        throw new Error('Session ID is required');
      }

      return await miadiApi.endSession(sessionId);
    } catch (error: any) {
      throw new Error(`Failed to end session: ${error.message}`);
    }
  },

  /**
   * List active sessions with optional filtering
   */
  listSessions: async (
    userId?: string,
    limit?: number,
    offset?: number
  ): Promise<SessionListResponse> => {
    try {
      return await miadiApi.listSessions(userId, limit, offset);
    } catch (error: any) {
      throw new Error(`Failed to list sessions: ${error.message}`);
    }
  }
};

export default sessionTools;
