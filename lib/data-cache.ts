/**
 * Data Cache Module
 *
 * Implements in-memory caching for static data files to avoid repeated file system reads.
 * Addresses performance concerns identified in PR #79 code review.
 *
 * Features:
 * - In-memory LRU-style cache with configurable TTL
 * - Cache warming on first access
 * - Automatic invalidation based on TTL
 * - Thread-safe singleton pattern
 */

let fs: any = null
let path: any = null

// Lazy load Node.js modules only on server
if (typeof window === 'undefined') {
  fs = require('fs').promises
  path = require('path')
}

interface CacheEntry<T> {
  data: T
  timestamp: number
  lastAccess: number
}

interface CacheOptions {
  ttl?: number // Time to live in milliseconds
  maxSize?: number // Maximum number of cached items
}

/**
 * Generic data cache for static JSON files
 */
export class DataCache {
  private static instance: DataCache
  private cache: Map<string, CacheEntry<any>>
  private readonly defaultTTL: number
  private readonly maxSize: number

  private constructor(options: CacheOptions = {}) {
    this.cache = new Map()
    // Default TTL: 5 minutes (as recommended in PR review)
    this.defaultTTL = options.ttl || 5 * 60 * 1000
    this.maxSize = options.maxSize || 100
  }

  /**
   * Get singleton instance with optional configuration
   */
  static getInstance(options?: CacheOptions): DataCache {
    if (!DataCache.instance) {
      DataCache.instance = new DataCache(options)
    }
    return DataCache.instance
  }

  /**
   * Get cached data or load from file system
   */
  async get<T>(key: string, loader: () => Promise<T>): Promise<T> {
    const now = Date.now()
    const entry = this.cache.get(key)

    // Check if cached entry is still valid
    if (entry) {
      const age = now - entry.timestamp
      if (age < this.defaultTTL) {
        entry.lastAccess = now
        return entry.data as T
      }
      // Entry expired, remove it
      this.cache.delete(key)
    }

    // Load fresh data
    const data = await loader()
    
    // Evict least recently used item if cache is full
    if (this.cache.size >= this.maxSize) {
      this.evictLRU()
    }

    // Cache the new data
    this.cache.set(key, {
      data,
      timestamp: now,
      lastAccess: now
    })

    return data
  }

  /**
   * Invalidate a specific cache entry
   */
  invalidate(key: string): void {
    this.cache.delete(key)
  }

  /**
   * Clear all cache entries
   */
  clear(): void {
    this.cache.clear()
  }

  /**
   * Get cache statistics
   */
  getStats() {
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      ttl: this.defaultTTL,
      keys: Array.from(this.cache.keys())
    }
  }

  /**
   * Evict the least recently used cache entry
   */
  private evictLRU(): void {
    let oldestKey: string | null = null
    let oldestAccess = Date.now()

    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastAccess < oldestAccess) {
        oldestAccess = entry.lastAccess
        oldestKey = key
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey)
    }
  }
}

/**
 * Cached data loaders for common data files
 */
export class CachedDataLoader {
  private static cache = DataCache.getInstance({
    ttl: parseInt(process.env.DATA_CACHE_TTL || '300000'), // 5 minutes default
    maxSize: 50
  })

  /**
   * Load personas data with caching
   */
  static async loadPersonas() {
    return this.cache.get('personas', async () => {
      const personasPath = path.join(process.cwd(), 'data', 'personas.json')
      const content = await fs.readFile(/*turbopackIgnore: true*/ personasPath, 'utf-8')
      return JSON.parse(content)
    })
  }

  /**
   * Load modes data with caching
   */
  static async loadModes() {
    return this.cache.get('modes', async () => {
      const modesPath = path.join(process.cwd(), 'data', 'modes.json')
      const content = await fs.readFile(/*turbopackIgnore: true*/ modesPath, 'utf-8')
      return JSON.parse(content)
    })
  }

  /**
   * Load capabilities data with caching
   */
  static async loadCapabilities() {
    return this.cache.get('capabilities', async () => {
      const capabilitiesPath = path.join(process.cwd(), 'data', 'capabilities.json')
      const content = await fs.readFile(/*turbopackIgnore: true*/ capabilitiesPath, 'utf-8')
      return JSON.parse(content)
    })
  }

  /**
   * Get a specific persona by ID with caching
   */
  static async getPersona(personaId: string) {
    const data = await this.loadPersonas()
    return data.personas.find((p: any) => p.id === personaId) || null
  }

  /**
   * Get a specific mode by ID with caching
   */
  static async getMode(modeId: string) {
    const data = await this.loadModes()
    return data.modes.find((m: any) => m.id === modeId) || null
  }

  /**
   * Get multiple personas by IDs with caching
   */
  static async getPersonasByIds(personaIds: string[]) {
    const data = await this.loadPersonas()
    return data.personas.filter((p: any) => personaIds.includes(p.id))
  }

  /**
   * Get multiple modes by IDs with caching
   */
  static async getModesByIds(modeIds: string[]) {
    const data = await this.loadModes()
    return data.modes.filter((m: any) => modeIds.includes(m.id))
  }

  /**
   * Invalidate all cached data
   */
  static invalidateAll(): void {
    this.cache.clear()
  }

  /**
   * Get cache statistics
   */
  static getStats() {
    return this.cache.getStats()
  }
}
