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

function errorMessage(error: any): string {
  return error?.message || String(error || 'Unknown error');
}

function degradedSummary(error: any): {
  message: string;
  summary: DatabaseSummary;
  generated_at: string;
  degraded: boolean;
  issues: string[];
} {
  const message = errorMessage(error);

  return {
    message: 'ThreeWays summary unavailable from live API; returning degraded MCP summary',
    summary: {
      what_changed: 'Live database intelligence could not complete',
      how_to_contribute: [
        'Check Redis/API health and credentials',
        'Use targeted memory or scan tools for immediate inspection',
        'Retry the summary after the backing endpoint recovers'
      ],
      mastery_opportunities: [
        'Add cached database-intelligence snapshots',
        'Improve endpoint resilience for transient Redis failures'
      ],
      current_state: {
        integration_maturity: 'unknown',
        system_health: 'unavailable',
        data_diversity: 0
      },
      recommendations: [{
        priority: 'high',
        category: 'Reliability',
        title: 'Restore live database intelligence',
        description: 'The MCP tool is operating in degraded mode because the API summary endpoint failed.'
      }]
    },
    generated_at: new Date().toISOString(),
    degraded: true,
    issues: [message]
  };
}

function degradedStats(error: any): DatabaseStats & {
  degraded: boolean;
  issues: string[];
  recommendations: string[];
  timestamp: string;
} {
  return {
    totalKeys: 0,
    keysByCategory: {},
    recentActivity: [],
    healthMetrics: {
      availability: 0,
      performance: 'unavailable',
      dataIntegrity: false
    },
    degraded: true,
    issues: [errorMessage(error)],
    recommendations: ['Check the backing API/Redis connection before relying on aggregate database stats'],
    timestamp: new Date().toISOString()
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
      return degradedSummary(error);
    }
  },

  /**
   * Get comprehensive database statistics
   */
  getDatabaseStats: async (): Promise<DatabaseStats> => {
    try {
      return await miadiApi.getDatabaseStats();
    } catch (error: any) {
      return degradedStats(error);
    }
  },

  /**
   * Analyze database health and performance
   */
  analyzeHealth: async (): Promise<{
    status: string;
    issues: string[];
    recommendations: string[];
    degraded?: boolean;
    timestamp?: string;
  }> => {
    try {
      return await miadiApi.analyzeDatabaseHealth();
    } catch (error: any) {
      return {
        status: 'unhealthy',
        issues: [errorMessage(error)],
        recommendations: ['Check the backing API/Redis connection and retry the health analysis'],
        degraded: true,
        timestamp: new Date().toISOString()
      };
    }
  }
};
