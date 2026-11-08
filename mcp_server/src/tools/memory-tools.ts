import { miadiApi } from '../api-client';
import { isNotFound, notFoundResult } from '../api-error';
import { GetMemoryResponse, StoreMemoryRequest, StoreMemoryResponse, ScanResponse, GatherMemoryResponse } from '../types';

export const memoryTools = {
  /**
   * Retrieve memory data from Redis storage.
   *
   * An absent key is an answer, not a failure: it comes back as
   * `{ found: false }` so an agent can branch on it instead of catching a
   * stack trace that reads like the portal fell over.
   */
  getMemory: async (
    key?: string,
    list?: boolean,
    pattern?: string,
    type?: 'auto' | 'string' | 'hash' | 'list' | 'set' | 'zset'
  ): Promise<GetMemoryResponse | any> => {
    try {
      return await miadiApi.getMemory(key, list, pattern, type);
    } catch (error: any) {
      if (isNotFound(error)) {
        return notFoundResult('memory key', key, { suggestion: 'Use scanKeys or gatherMemoryValues to find keys by pattern.' });
      }
      throw error;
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
    const requestBody: StoreMemoryRequest = { key, value };
    if (ttl !== undefined) requestBody.ttl = ttl;
    if (type) requestBody.type = type;

    return await miadiApi.storeMemory(requestBody);
  },

  /**
   * Update TTL for an existing memory key
   */
  updateMemoryTTL: async (key: string, ttl: number): Promise<any> => {
    return await miadiApi.updateMemoryTTL(key, ttl);
  },

  /**
   * Get metadata for a memory key
   */
  getMemoryMeta: async (key: string): Promise<any> => {
    try {
      return await miadiApi.getMemoryMeta(key);
    } catch (error: any) {
      if (isNotFound(error)) return notFoundResult('memory key', key);
      throw error;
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
    return await miadiApi.scanKeys(pattern, regex, limit);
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
    return await miadiApi.gatherMemoryValues(pattern, regex, limit, scanLimit);
  },

  /**
   * Collect specific memory values by keys
   */
  collectMemory: async (keys: string[]): Promise<any> => {
    if (!keys || keys.length === 0) {
      throw new Error('Keys array is required and cannot be empty');
    }
    return await miadiApi.collectMemory(keys);
  },

  /**
   * View key content for cluster operations
   */
  viewKeyContent: async (key: string): Promise<any> => {
    if (!key) {
      throw new Error('Key is required');
    }
    try {
      return await miadiApi.viewKeyContent(key);
    } catch (error: any) {
      if (isNotFound(error)) return notFoundResult('memory key', key);
      throw error;
    }
  },

  /**
   * Search cluster for keys
   */
  searchCluster: async (term: string): Promise<{ keys: string[] }> => {
    if (!term) {
      throw new Error('Search term is required');
    }
    return await miadiApi.searchCluster(term);
  }
};

export default memoryTools;
