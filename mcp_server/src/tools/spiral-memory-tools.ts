import { miadiApi } from '../api-client';
import { fromFetchResponse } from '../api-error';

/**
 * Spiral Memory Tools
 * 
 * MCP tools for interacting with the spiral memory architecture
 * based on Indigenous circular time understanding and seven-generation thinking.
 * 
 * Spiral patterns: Story.{topic}.{timestamp}, Diary.{participant}.{phase}.{timestamp}
 */

export interface SpiralMemoryEntry {
  key: string;
  value: any;
  timestamp: number;
  namespace: string;
  ceremonialPhase?: string;
  metadata?: Record<string, any>;
}

export interface SpiralDescentResult {
  root: SpiralMemoryEntry;
  related: SpiralMemoryEntry[];
  depth: number;
  connections: number;
}

export interface SpiralStats {
  namespace: string;
  totalKeys: number;
  oldestTimestamp: number;
  newestTimestamp: number;
  phaseDistribution?: Record<string, number>;
}

export const spiralMemoryTools = {
  /**
   * Store memory in spiral pattern
   * Creates a spiral memory entry with ceremonial context
   */
  storeSpiralMemory: async (
    namespace: string,
    topic: string,
    value: any,
    ceremonialPhase?: string,
    metadata?: Record<string, any>
  ): Promise<{ success: boolean; key: string; message: string }> => {
    try {
      const timestamp = Date.now();
      const key = `${namespace}.${topic}.${timestamp}`;
      
      const spiralValue = {
        content: value,
        timestamp,
        ceremonialPhase,
        metadata,
        spiralPattern: `${namespace}.${topic}.*`
      };

      const response = await fetch(`${miadiApi.baseUrl}/api/memory/spiral`, {
        method: 'POST',
        headers: miadiApi.authHeaders(),
        body: JSON.stringify({ namespace, topic, value: spiralValue, metadata: { ceremonialPhase, ...metadata } })
      });

      if (!response.ok) {
        throw await fromFetchResponse(response);
      }

      const result = await response.json() as any;
      return {
        success: true,
        key: result.key || key,
        message: `Stored in spiral pattern: ${key}`
      };
    } catch (error: any) {
      throw error;
    }
  },

  /**
   * Retrieve memory from spiral by exact key
   */
  getSpiralMemory: async (key: string): Promise<SpiralMemoryEntry | null> => {
    try {
      const response = await fetch(`${miadiApi.baseUrl}/api/memory/spiral?key=${encodeURIComponent(key)}`, {
        method: 'GET',
        headers: miadiApi.authHeaders()
      });

      if (!response.ok) {
        if (response.status === 404) return null;
        throw await fromFetchResponse(response);
      }

      const result = await response.json() as any;
      return result.memory || result.entry || null;
    } catch (error: any) {
      throw error;
    }
  },

  /**
   * Perform recursive spiral descent
   * Navigate through related memories with configurable depth
   */
  spiralDescent: async (
    key: string,
    maxDepth: number = 3
  ): Promise<SpiralDescentResult> => {
    try {
      const response = await fetch(
        `${miadiApi.baseUrl}/api/memory/spiral?descend=${encodeURIComponent(key)}&maxDepth=${maxDepth}`,
        {
          method: 'GET',
          headers: miadiApi.authHeaders()
        }
      );

      if (!response.ok) {
        throw await fromFetchResponse(response);
      }

      const result = await response.json() as any;
      const spiral = result.spiral || result;
      return {
        root: spiral.root || spiral,
        related: spiral.related || spiral.children || [],
        depth: spiral.depth || 0,
        connections: spiral.connections || 0
      };
    } catch (error: any) {
      throw error;
    }
  },

  /**
   * Get recent memories from namespace
   */
  getRecentSpiral: async (
    namespace: string,
    limit: number = 10
  ): Promise<SpiralMemoryEntry[]> => {
    try {
      const response = await fetch(
        `${miadiApi.baseUrl}/api/memory/spiral?recent=${encodeURIComponent(namespace)}&limit=${limit}`,
        {
          method: 'GET',
          headers: miadiApi.authHeaders()
        }
      );

      if (!response.ok) {
        throw await fromFetchResponse(response);
      }

      const result = await response.json() as any;
      return result.memories || result.entries || [];
    } catch (error: any) {
      throw error;
    }
  },

  /**
   * Search spiral memories by pattern
   * Supports wildcards: Story.*, Diary.user.*, etc.
   */
  searchSpiralPattern: async (pattern: string): Promise<SpiralMemoryEntry[]> => {
    try {
      const response = await fetch(
        `${miadiApi.baseUrl}/api/memory/spiral?pattern=${encodeURIComponent(pattern)}`,
        {
          method: 'GET',
          headers: miadiApi.authHeaders()
        }
      );

      if (!response.ok) {
        throw await fromFetchResponse(response);
      }

      const result = await response.json() as any;
      return result.memories || result.entries || [];
    } catch (error: any) {
      throw error;
    }
  },

  /**
   * Get statistics for a namespace
   */
  getSpiralStats: async (namespace: string): Promise<SpiralStats> => {
    try {
      const response = await fetch(
        `${miadiApi.baseUrl}/api/memory/spiral?stats=${encodeURIComponent(namespace)}`,
        {
          method: 'GET',
          headers: miadiApi.authHeaders()
        }
      );

      if (!response.ok) {
        throw await fromFetchResponse(response);
      }

      const result = await response.json() as any;
      return result.stats || {
        namespace,
        totalKeys: 0,
        oldestTimestamp: 0,
        newestTimestamp: 0
      };
    } catch (error: any) {
      throw error;
    }
  },

  /**
   * Queue memory for seven-generation review
   * Following Indigenous principle: no premature deletion
   */
  queueForReview: async (
    key: string,
    reason: string
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const response = await fetch(
        `${miadiApi.baseUrl}/api/memory/spiral?key=${encodeURIComponent(key)}`,
        {
          method: 'DELETE',
          headers: miadiApi.authHeaders(),
          body: JSON.stringify({ reason })
        }
      );

      if (!response.ok) {
        throw await fromFetchResponse(response);
      }

      const result = await response.json() as any;
      return {
        success: true,
        message: result.message || 'Queued for seven-generation review'
      };
    } catch (error: any) {
      throw error;
    }
  },

  /**
   * Collect memories across multiple patterns
   * Useful for gathering related narrative fragments
   */
  collectMemories: async (patterns: string[]): Promise<{
    entries: SpiralMemoryEntry[];
    byPattern: Record<string, number>;
  }> => {
    try {
      const allEntries: SpiralMemoryEntry[] = [];
      const byPattern: Record<string, number> = {};

      for (const pattern of patterns) {
        const entries = await spiralMemoryTools.searchSpiralPattern(pattern);
        allEntries.push(...entries);
        byPattern[pattern] = entries.length;
      }

      // Remove duplicates by key
      const uniqueEntries = Array.from(
        new Map(allEntries.map(e => [e.key, e])).values()
      );

      return {
        entries: uniqueEntries,
        byPattern
      };
    } catch (error: any) {
      throw error;
    }
  }
};
