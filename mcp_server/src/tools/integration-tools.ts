import { miadiApi } from '../api-client';

/**
 * Integration Tools
 * 
 * MCP tools for various system integrations:
 * - GitHub: Labels, hooks, narrative templates
 * - Flowise: Chatflow integration
 * - Multiverse: Cross-universe narrative
 * - Cache: System cache management
 */

// ============================================================================
// GITHUB INTEGRATION
// ============================================================================

export interface LabelData {
  name: string;
  color: string;
  description?: string;
}

export interface WebhookConfig {
  url: string;
  events: string[];
  active: boolean;
}

export interface NarrativeTemplate {
  id: string;
  name: string;
  template: string;
  variables: string[];
}

export const integrationTools = {
  // ============================================================================
  // GitHub Labels
  // ============================================================================

  /**
   * Get GitHub labels inventory
   */
  getLabels: async (repo?: string): Promise<LabelData[]> => {
    try {
      return await miadiApi.getGitHubLabels(repo);
    } catch (error: any) {
      throw new Error(`Failed to get GitHub labels: ${error.message}`);
    }
  },

  /**
   * Create or update a GitHub label
   */
  upsertLabel: async (label: LabelData): Promise<any> => {
    try {
      if (!label.name || !label.color) {
        throw new Error('Label name and color are required');
      }
      return await miadiApi.upsertGitHubLabel(label);
    } catch (error: any) {
      throw new Error(`Failed to upsert GitHub label: ${error.message}`);
    }
  },

  // ============================================================================
  // GitHub Webhooks
  // ============================================================================

  /**
   * Get webhook configuration
   */
  getWebhooks: async (): Promise<WebhookConfig[]> => {
    try {
      return await miadiApi.getWebhooks();
    } catch (error: any) {
      throw new Error(`Failed to get webhooks: ${error.message}`);
    }
  },

  /**
   * Configure a webhook
   */
  configureWebhook: async (config: WebhookConfig): Promise<any> => {
    try {
      if (!config.url || !config.events) {
        throw new Error('Webhook URL and events are required');
      }
      return await miadiApi.configureWebhook(config);
    } catch (error: any) {
      throw new Error(`Failed to configure webhook: ${error.message}`);
    }
  },

  // ============================================================================
  // GitHub Narrative Templates
  // ============================================================================

  /**
   * Get narrative templates
   */
  getNarrativeTemplates: async (): Promise<NarrativeTemplate[]> => {
    try {
      return await miadiApi.getNarrativeTemplates();
    } catch (error: any) {
      throw new Error(`Failed to get narrative templates: ${error.message}`);
    }
  },

  /**
   * Create or update a narrative template
   */
  upsertNarrativeTemplate: async (template: Partial<NarrativeTemplate>): Promise<any> => {
    try {
      if (!template.name || !template.template) {
        throw new Error('Template name and content are required');
      }
      return await miadiApi.upsertNarrativeTemplate(template);
    } catch (error: any) {
      throw new Error(`Failed to upsert narrative template: ${error.message}`);
    }
  },

  // ============================================================================
  // Flowise Integration
  // ============================================================================

  /**
   * Execute Flowise chatflow
   */
  executeFlowiseChatflow: async (
    chatflowId: string,
    question: string,
    sessionId?: string
  ): Promise<any> => {
    try {
      if (!chatflowId || !question) {
        throw new Error('Chatflow ID and question are required');
      }
      return await miadiApi.executeFlowiseChatflow(chatflowId, question, sessionId);
    } catch (error: any) {
      throw new Error(`Failed to execute Flowise chatflow: ${error.message}`);
    }
  },

  // ============================================================================
  // Multiverse Integration
  // ============================================================================

  /**
   * Get multiverse narrative state
   */
  getMultiverseState: async (): Promise<any> => {
    try {
      return await miadiApi.getMultiverseState();
    } catch (error: any) {
      throw new Error(`Failed to get multiverse state: ${error.message}`);
    }
  },

  /**
   * Synchronize across multiverse
   */
  syncMultiverse: async (data: any): Promise<any> => {
    try {
      return await miadiApi.syncMultiverse(data);
    } catch (error: any) {
      throw new Error(`Failed to sync multiverse: ${error.message}`);
    }
  },

  // ============================================================================
  // Cache Management
  // ============================================================================

  /**
   * Get cache statistics
   */
  getCacheStats: async (): Promise<any> => {
    try {
      return await miadiApi.getCacheStats();
    } catch (error: any) {
      throw new Error(`Failed to get cache stats: ${error.message}`);
    }
  },

  /**
   * Clear cache
   */
  clearCache: async (pattern?: string): Promise<{ success: boolean; cleared: number }> => {
    try {
      return await miadiApi.clearCache(pattern);
    } catch (error: any) {
      throw new Error(`Failed to clear cache: ${error.message}`);
    }
  }
};
