import { miadiApi } from '../api-client';
import {
  CapabilityResolveRequest,
  CapabilityResolveResponse,
  AgentInfoResponse,
  CueDetectRequest,
  CueDetectResponse,
  ContextVariable,
  AgentSession
} from '../types';

export const capabilityTools = {
  /**
   * Resolve capabilities for persona/mode combination
   */
  resolveCapabilities: async (
    persona: string,
    mode: string,
    context?: ContextVariable[]
  ): Promise<CapabilityResolveResponse> => {
    try {
      if (!persona || !mode) {
        throw new Error('Persona and mode are required');
      }

      const requestBody: CapabilityResolveRequest = {
        persona,
        mode
      };

      if (context) requestBody.context = context;

      return await miadiApi.resolveCapabilities(requestBody);
    } catch (error: any) {
      throw new Error(`Failed to resolve capabilities: ${error.message}`);
    }
  },

  /**
   * Get comprehensive agent system information
   */
  getAgentInfo: async (): Promise<AgentInfoResponse> => {
    try {
      return await miadiApi.getAgentInfo();
    } catch (error: any) {
      throw new Error(`Failed to get agent info: ${error.message}`);
    }
  },

  /**
   * Detect mode/persona switch cues from natural language text
   */
  detectCues: async (
    text: string,
    currentSession?: AgentSession,
    availableModes?: string[],
    availablePersonas?: string[]
  ): Promise<CueDetectResponse> => {
    try {
      if (!text) {
        throw new Error('Text is required for cue detection');
      }

      const requestBody: CueDetectRequest = {
        text
      };

      if (currentSession) requestBody.currentSession = currentSession;
      if (availableModes) requestBody.availableModes = availableModes;
      if (availablePersonas) requestBody.availablePersonas = availablePersonas;

      return await miadiApi.detectCues(requestBody);
    } catch (error: any) {
      throw new Error(`Failed to detect cues: ${error.message}`);
    }
  }
};

export default capabilityTools;
