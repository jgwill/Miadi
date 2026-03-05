import { miadiApi } from '../api-client';

/**
 * RAG (Retrieval-Augmented Generation) Tools
 * 
 * MCP tools for executing research queries with Two-Eyed Seeing methodology,
 * tracking async execution, and retrieving results.
 */

export interface RAGExecuteRequest {
  query: string;
  sessionId?: string;
  rephraserPrompt?: string;
  responderPrompt?: string;
  westernPerspective?: string;
  indigenousPerspective?: string;
  ceremonialPhase?: string;
  maxDuration?: number;
}

export interface RAGExecuteResponse {
  uuid: string;
  status: 'running';
  traceId: string;
  estimatedDuration: number;
  startedAt: string;
  sessionId?: string;
}

export interface RAGStatusResponse {
  uuid: string;
  status: 'running' | 'completed' | 'failed';
  progress?: number;
  message?: string;
  completedAt?: string;
}

export interface RAGResultsResponse {
  uuid: string;
  status: 'completed' | 'failed';
  query: string;
  answer?: string;
  sources?: any[];
  metadata?: any;
  traceId?: string;
  completedAt?: string;
  error?: string;
}

export const ragTools = {
  /**
   * Execute a RAG research query (async)
   */
  executeQuery: async (
    query: string,
    options?: Partial<RAGExecuteRequest>
  ): Promise<RAGExecuteResponse> => {
    try {
      if (!query) {
        throw new Error('Query is required for RAG execution');
      }

      const request: RAGExecuteRequest = {
        query,
        ...options
      };

      return await miadiApi.executeRAGQuery(request);
    } catch (error: any) {
      throw new Error(`Failed to execute RAG query: ${error.message}`);
    }
  },

  /**
   * Check status of a RAG query
   */
  getStatus: async (uuid: string): Promise<RAGStatusResponse> => {
    try {
      if (!uuid) {
        throw new Error('UUID is required to check RAG status');
      }

      return await miadiApi.getRAGStatus(uuid);
    } catch (error: any) {
      throw new Error(`Failed to get RAG status: ${error.message}`);
    }
  },

  /**
   * Get results of a completed RAG query
   */
  getResults: async (uuid: string): Promise<RAGResultsResponse> => {
    try {
      if (!uuid) {
        throw new Error('UUID is required to get RAG results');
      }

      return await miadiApi.getRAGResults(uuid);
    } catch (error: any) {
      throw new Error(`Failed to get RAG results: ${error.message}`);
    }
  },

  /**
   * Execute and wait for RAG query completion
   */
  executeAndWait: async (
    query: string,
    options?: Partial<RAGExecuteRequest>,
    pollInterval: number = 3000,
    maxWait: number = 300000
  ): Promise<RAGResultsResponse> => {
    try {
      // Execute query
      const execution = await ragTools.executeQuery(query, options);
      const uuid = execution.uuid;
      
      // Poll for completion
      const startTime = Date.now();
      while (Date.now() - startTime < maxWait) {
        const status = await ragTools.getStatus(uuid);
        
        if (status.status === 'completed' || status.status === 'failed') {
          return await ragTools.getResults(uuid);
        }
        
        // Wait before next poll
        await new Promise(resolve => setTimeout(resolve, pollInterval));
      }
      
      throw new Error('RAG query exceeded maximum wait time');
    } catch (error: any) {
      throw new Error(`Failed to execute and wait for RAG query: ${error.message}`);
    }
  }
};
