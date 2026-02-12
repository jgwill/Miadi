import { miadiApi } from '../api-client';
import {
  OpenAIRequest,
  OpenAIResponse,
  AIRequest,
  AIResponse
} from '../types';

export const aiTools = {
  /**
   * Make a request to OpenAI API through Miadi system
   */
  openaiRequest: async (
    prompt: string,
    modelId?: string,
    maxTokens?: number,
    temperature?: number,
    stream?: boolean
  ): Promise<OpenAIResponse> => {
    try {
      if (!prompt) {
        throw new Error('Prompt is required');
      }

      const requestBody: OpenAIRequest = {
        prompt
      };

      if (modelId) requestBody.modelId = modelId;
      if (maxTokens !== undefined) requestBody.maxTokens = maxTokens;
      if (temperature !== undefined) requestBody.temperature = temperature;
      if (stream !== undefined) requestBody.stream = stream;

      return await miadiApi.openaiRequest(requestBody);
    } catch (error: any) {
      throw new Error(`Failed to make OpenAI request: ${error.message}`);
    }
  },

  /**
   * Make a generic AI request through Miadi system
   */
  aiRequest: async (
    prompt: string,
    modelId?: string,
    maxTokens?: number,
    temperature?: number
  ): Promise<AIResponse> => {
    try {
      if (!prompt) {
        throw new Error('Prompt is required');
      }

      const requestBody: AIRequest = {
        prompt
      };

      if (modelId) requestBody.modelId = modelId;
      if (maxTokens !== undefined) requestBody.maxTokens = maxTokens;
      if (temperature !== undefined) requestBody.temperature = temperature;

      return await miadiApi.aiRequest(requestBody);
    } catch (error: any) {
      throw new Error(`Failed to make AI request: ${error.message}`);
    }
  }
};

export default aiTools;
