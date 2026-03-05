import axios from 'axios';

const STC_API_BASE = process.env.STC_API_URL || 'http://localhost:3335';

const stcClient = axios.create({
  baseURL: STC_API_BASE,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

export const stcTools = {
  /**
   * List all STC workspaces or resolve a specific repository workspace
   */
  listWorkspaces: async (repository?: string): Promise<any> => {
    try {
      const params = repository ? { repository } : {};
      const res = await stcClient.get('/api/stc/workspaces', { params });
      return res.data;
    } catch (error: any) {
      throw new Error(`Failed to list STC workspaces: ${error.message}`);
    }
  },

  /**
   * Create or update an STC workspace mapping
   */
  upsertWorkspace: async (
    repository: string,
    localPath: string,
    description?: string
  ): Promise<any> => {
    try {
      const res = await stcClient.post('/api/stc/workspaces', {
        repository,
        localPath,
        description,
      });
      return res.data;
    } catch (error: any) {
      throw new Error(`Failed to upsert STC workspace: ${error.message}`);
    }
  },

  /**
   * Delete an STC workspace mapping
   */
  deleteWorkspace: async (id: string): Promise<any> => {
    try {
      const res = await stcClient.delete(`/api/stc/workspaces?id=${encodeURIComponent(id)}`);
      return res.data;
    } catch (error: any) {
      throw new Error(`Failed to delete STC workspace: ${error.message}`);
    }
  },

  /**
   * Get STC bot statistics (mentions, daily breakdown)
   */
  getStats: async (bot?: string, period?: string): Promise<any> => {
    try {
      const params: Record<string, string> = {};
      if (bot) params.bot = bot;
      if (period) params.period = period;
      const res = await stcClient.get('/api/stc/stats', { params });
      return res.data;
    } catch (error: any) {
      throw new Error(`Failed to get STC stats: ${error.message}`);
    }
  },

  /**
   * Get STC bot mentions with full data packages
   */
  getMentions: async (
    bot?: string,
    repository?: string,
    context?: string,
    limit?: number,
    startDate?: string,
    endDate?: string
  ): Promise<any> => {
    try {
      const params: Record<string, string> = {};
      if (bot) params.bot = bot;
      if (repository) params.repository = repository;
      if (context) params.context = context;
      if (limit) params.limit = String(limit);
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      const res = await stcClient.get('/api/stc/mentions', { params });
      return res.data;
    } catch (error: any) {
      throw new Error(`Failed to get STC mentions: ${error.message}`);
    }
  },

  /**
   * Perform chart actions (initialize, add-observation, add-action, add-beat, commit, sync)
   */
  chartAction: async (
    action: string,
    repository: string,
    payload: Record<string, any> = {}
  ): Promise<any> => {
    try {
      const res = await stcClient.post('/api/stc/charts', {
        action,
        repository,
        ...payload,
      });
      return res.data;
    } catch (error: any) {
      throw new Error(`Failed STC chart action '${action}': ${error.message}`);
    }
  },

  /**
   * Get charts for a repository
   */
  getCharts: async (repository: string, full?: boolean): Promise<any> => {
    try {
      const params: Record<string, string> = { repository };
      if (full === false) params.full = 'false';
      const res = await stcClient.get('/api/stc/charts', { params });
      return res.data;
    } catch (error: any) {
      throw new Error(`Failed to get STC charts: ${error.message}`);
    }
  },
};
