import { miadiApi } from '../api-client';

/**
 * Data Structure Tools
 * 
 * MCP tools for Miadi's specialized data structures:
 * - Lattices: Narrative pattern matrices
 * - Redstones: Compressed wisdom artifacts
 * - Cluster: Relationship visualization
 */

export interface LatticeData {
  key: string;
  content: any;
  metadata?: Record<string, any>;
}

export interface RedstoneData {
  key: string;
  content: any;
  metadata?: Record<string, any>;
}

export interface ClusterSearchParams {
  pattern?: string;
  centerKey?: string;
  depth?: number;
  limit?: number;
}

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function normalizeDataStructureKey(key: string, prefixes: string[]): string {
  let cleanKey = safeDecodeURIComponent(String(key || '').trim());

  for (const prefix of prefixes) {
    if (cleanKey.startsWith(prefix)) {
      cleanKey = cleanKey.slice(prefix.length);
      break;
    }
  }

  return cleanKey;
}

async function readMemoryFallback(cleanKey: string, redisKeys: string[]): Promise<any | null> {
  for (const redisKey of redisKeys) {
    try {
      const memory = await miadiApi.getMemory(redisKey);
      if (Object.prototype.hasOwnProperty.call(memory, 'value')) {
        return {
          key: cleanKey,
          redisKey,
          value: memory.value,
          content: memory.value,
          type: memory.type,
          timestamp: memory.timestamp,
          source: 'memory-fallback'
        };
      }
    } catch {
      // Try the next compatible namespace before surfacing the original endpoint error.
    }
  }

  return null;
}

export const dataStructureTools = {
  // ============================================================================
  // LATTICE OPERATIONS
  // ============================================================================

  /**
   * Get a lattice by key
   */
  getLattice: async (key: string): Promise<LatticeData> => {
    try {
      if (!key) {
        throw new Error('Lattice key is required');
      }
      return await miadiApi.getLattice(key);
    } catch (error: any) {
      const cleanKey = normalizeDataStructureKey(key, ['lattices:', 'lattice:']);
      const fallback = await readMemoryFallback(cleanKey, [
        `lattices:${cleanKey}`,
        `lattice:${cleanKey}`
      ]);

      if (fallback) return fallback;

      throw new Error(`Failed to get lattice: ${error.message}`);
    }
  },

  /**
   * Store or update a lattice
   */
  storeLattice: async (key: string, content: any, metadata?: Record<string, any>): Promise<any> => {
    try {
      if (!key || !content) {
        throw new Error('Lattice key and content are required');
      }
      return await miadiApi.storeLattice({ key, content, metadata });
    } catch (error: any) {
      throw new Error(`Failed to store lattice: ${error.message}`);
    }
  },

  /**
   * Delete a lattice
   */
  deleteLattice: async (key: string): Promise<{ success: boolean; message: string }> => {
    try {
      if (!key) {
        throw new Error('Lattice key is required');
      }
      return await miadiApi.deleteLattice(key);
    } catch (error: any) {
      throw new Error(`Failed to delete lattice: ${error.message}`);
    }
  },

  /**
   * List all lattices matching pattern
   */
  listLattices: async (pattern?: string): Promise<string[]> => {
    try {
      return await miadiApi.listLattices(pattern);
    } catch (error: any) {
      throw new Error(`Failed to list lattices: ${error.message}`);
    }
  },

  // ============================================================================
  // REDSTONE OPERATIONS
  // ============================================================================

  /**
   * Get a redstone by key
   */
  getRedstone: async (key: string): Promise<RedstoneData> => {
    try {
      if (!key) {
        throw new Error('Redstone key is required');
      }
      return await miadiApi.getRedstone(key);
    } catch (error: any) {
      const cleanKey = normalizeDataStructureKey(key, ['redstones:']);
      const fallback = await readMemoryFallback(cleanKey, [`redstones:${cleanKey}`]);

      if (fallback) return fallback;

      throw new Error(`Failed to get redstone: ${error.message}`);
    }
  },

  /**
   * Store or update a redstone
   */
  storeRedstone: async (key: string, content: any, metadata?: Record<string, any>): Promise<any> => {
    try {
      if (!key || !content) {
        throw new Error('Redstone key and content are required');
      }
      return await miadiApi.storeRedstone({ key, content, metadata });
    } catch (error: any) {
      throw new Error(`Failed to store redstone: ${error.message}`);
    }
  },

  /**
   * Delete a redstone
   */
  deleteRedstone: async (key: string): Promise<{ success: boolean; message: string }> => {
    try {
      if (!key) {
        throw new Error('Redstone key is required');
      }
      return await miadiApi.deleteRedstone(key);
    } catch (error: any) {
      throw new Error(`Failed to delete redstone: ${error.message}`);
    }
  },

  /**
   * List all redstones matching pattern
   */
  listRedstones: async (pattern?: string): Promise<string[]> => {
    try {
      return await miadiApi.listRedstones(pattern);
    } catch (error: any) {
      throw new Error(`Failed to list redstones: ${error.message}`);
    }
  },

  // ============================================================================
  // CLUSTER OPERATIONS
  // ============================================================================

  /**
   * Get cluster visualization data
   */
  getClusterVisualization: async (centerKey: string, depth?: number): Promise<any> => {
    try {
      if (!centerKey) {
        throw new Error('Center key is required for cluster visualization');
      }
      return await miadiApi.getClusterVisualization(centerKey, depth);
    } catch (error: any) {
      throw new Error(`Failed to get cluster visualization: ${error.message}`);
    }
  }
};
