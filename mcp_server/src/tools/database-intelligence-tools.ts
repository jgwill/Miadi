import { miadiApi } from '../api-client';

/**
 * Database Intelligence Tools
 * 
 * MCP tools for analyzing database state, generating insights,
 * and providing system-level analytics.
 */

export interface DatabaseSummary {
  what_changed: string;
  how_to_contribute: string[];
  mastery_opportunities: string[];
  current_state: {
    integration_maturity: string;
    system_health: string;
    data_diversity: number;
  };
  recommendations: Array<{
    priority: string;
    category: string;
    title: string;
    description: string;
  }>;
}

export interface DatabaseStats {
  totalKeys: number;
  keysByCategory: Record<string, number>;
  recentActivity: any[];
  healthMetrics: {
    availability: number;
    performance: string;
    dataIntegrity: boolean;
  };
}

export const databaseIntelligenceTools = {
  /**
   * Get ThreeWays database change summary
   */
  getThreeWaysSummary: async (): Promise<{
    message: string;
    summary: DatabaseSummary;
    generated_at: string;
  }> => {
    try {
      return await miadiApi.getThreeWaysSummary();
    } catch (error: any) {
      throw new Error(`Failed to get ThreeWays summary: ${error.message}`);
    }
  },

  /**
   * Get comprehensive database statistics
   */
  getDatabaseStats: async (): Promise<DatabaseStats> => {
    try {
      return await miadiApi.getDatabaseStats();
    } catch (error: any) {
      throw new Error(`Failed to get database stats: ${error.message}`);
    }
  },

  /**
   * Analyze database health and performance
   */
  analyzeHealth: async (): Promise<{
    status: string;
    issues: string[];
    recommendations: string[];
  }> => {
    try {
      return await miadiApi.analyzeDatabaseHealth();
    } catch (error: any) {
      throw new Error(`Failed to analyze database health: ${error.message}`);
    }
  }
};
