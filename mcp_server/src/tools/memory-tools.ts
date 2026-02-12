import { miadiApi } from '../api-client';
import { GetMemoryResponse, StoreMemoryRequest, StoreMemoryResponse, ScanResponse, GatherMemoryResponse } from '../types';

export const memoryTools = {
  /**
   * Retrieve memory data from Redis storage
   */
  getMemory: async (
    key?: string,
    list?: boolean,
    pattern?: string,
    type?: 'auto' | 'string' | 'hash' | 'list' | 'set' | 'zset'
  ): Promise<GetMemoryResponse> => {
    try {
      return await miadiApi.getMemory(key, list, pattern, type);
    } catch (error: any) {
      throw new Error(`Failed to retrieve memory: ${error.message}`);
    }
  },

  /**
   * Store data in memory with optional TTL and type
   */
  storeMemory: async (
    key: string,
    value: string,
    ttl?: number,
    type?: 'string' | 'hash' | 'list'
  ): Promise<StoreMemoryResponse> => {
    try {
      const requestBody: StoreMemoryRequest = { key, value };
      if (ttl !== undefined) requestBody.ttl = ttl;
      if (type) requestBody.type = type;
      
      return await miadiApi.storeMemory(requestBody);
    } catch (error: any) {
      throw new Error(`Failed to store memory: ${error.message}`);
    }
  },

  /**
   * Update TTL for an existing memory key
   */
  updateMemoryTTL: async (key: string, ttl: number): Promise<any> => {
    try {
      return await miadiApi.updateMemoryTTL(key, ttl);
    } catch (error: any) {
      throw new Error(`Failed to update memory TTL: ${error.message}`);
    }
  },

  /**
   * Get metadata for a memory key
   */
  getMemoryMeta: async (key: string): Promise<any> => {
    try {
      return await miadiApi.getMemoryMeta(key);
    } catch (error: any) {
      throw new Error(`Failed to get memory metadata: ${error.message}`);
    }
  },

  /**
   * Scan Redis keys using pattern matching or regex
   */
  scanKeys: async (
    pattern?: string,
    regex?: string,
    limit?: number
  ): Promise<ScanResponse> => {
    try {
      return await miadiApi.scanKeys(pattern, regex, limit);
    } catch (error: any) {
      throw new Error(`Failed to scan keys: ${error.message}`);
    }
  },

  /**
   * Gather memory values using pattern matching
   */
  gatherMemoryValues: async (
    pattern?: string,
    regex?: string,
    limit?: number,
    scanLimit?: number
  ): Promise<GatherMemoryResponse> => {
    try {
      return await miadiApi.gatherMemoryValues(pattern, regex, limit, scanLimit);
    } catch (error: any) {
      throw new Error(`Failed to gather memory values: ${error.message}`);
    }
  },

  /**
   * Collect specific memory values by keys
   */
  collectMemory: async (keys: string[]): Promise<any> => {
    try {
      if (!keys || keys.length === 0) {
        throw new Error('Keys array is required and cannot be empty');
      }
      return await miadiApi.collectMemory(keys);
    } catch (error: any) {
      throw new Error(`Failed to collect memory: ${error.message}`);
    }
  },

  /**
   * View key content for cluster operations
   */
  viewKeyContent: async (key: string): Promise<any> => {
    try {
      if (!key) {
        throw new Error('Key is required');
      }
      return await miadiApi.viewKeyContent(key);
    } catch (error: any) {
      throw new Error(`Failed to view key content: ${error.message}`);
    }
  },

  /**
   * Search cluster for keys
   */
  searchCluster: async (term: string): Promise<{ keys: string[] }> => {
    try {
      if (!term) {
        throw new Error('Search term is required');
      }
      return await miadiApi.searchCluster(term);
    } catch (error: any) {
      throw new Error(`Failed to search cluster: ${error.message}`);
    }
  }
};

export default memoryTools;
