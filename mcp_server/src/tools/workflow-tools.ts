import { miadiApi } from '../api-client';
import {
  AgentRegisterRequest,
  AgentRegisterResponse,
  AgentEventsResponse,
  WorkflowHowtoResponse
} from '../types';

export const workflowTools = {
  /**
   * Register an agent for GitHub event notifications
   */
  registerAgent: async (
    agentId: string,
    eventTypes: string[],
    callbackUrl?: string
  ): Promise<AgentRegisterResponse> => {
    try {
      if (!agentId || !eventTypes || eventTypes.length === 0) {
        throw new Error('Agent ID and event types are required');
      }

      const requestBody: AgentRegisterRequest = {
        agentId,
        eventTypes
      };

      if (callbackUrl) requestBody.callbackUrl = callbackUrl;

      return await miadiApi.registerAgent(requestBody);
    } catch (error: any) {
      throw new Error(`Failed to register agent: ${error.message}`);
    }
  },

  /**
   * Check for GitHub events for an agent
   */
  getAgentEvents: async (agentId: string): Promise<AgentEventsResponse> => {
    try {
      if (!agentId) {
        throw new Error('Agent ID is required');
      }

      return await miadiApi.getAgentEvents(agentId);
    } catch (error: any) {
      throw new Error(`Failed to get agent events: ${error.message}`);
    }
  },

  /**
   * Get workflow setup guides and HOWTO information
   */
  getWorkflowHowto: async (
    topic?: 'github-webhook-setup' | 'agent-registration' | 'agent-event-polling' | 'inter-agent-communication' | 'workflow-management' | 'authentication' | 'troubleshooting'
  ): Promise<WorkflowHowtoResponse | any> => {
    try {
      return await miadiApi.getWorkflowHowto(topic);
    } catch (error: any) {
      throw new Error(`Failed to get workflow howto: ${error.message}`);
    }
  }
};

export default workflowTools;
