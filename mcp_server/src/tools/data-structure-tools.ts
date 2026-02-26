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
   * Search cluster for related keys
   */
  searchCluster: async (params: ClusterSearchParams): Promise<any> => {
    try {
      const term = params.pattern || params.centerKey || '';
      return await miadiApi.searchCluster(term);
    } catch (error: any) {
      throw new Error(`Failed to search cluster: ${error.message}`);
    }
  },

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
