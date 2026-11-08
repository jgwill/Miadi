/**
 * Memory Spiral Architecture
 * 
 * Implements spiral memory patterns for narrative continuity across
 * discontinuous AI conversations. Honors Indigenous circular time
 * understanding while leveraging Redis key-value storage.
 * 
 * Core Concepts:
 * - Spiral key patterns (not linear logs)
 * - Recursive descent through related memories
 * - Pattern-based discovery and semantic search
 * - Seven-generation durability thinking
 * 
 * @see rispecs/memory-spiral/Memory_Spiral_Architecture.spec.md
 * @indigenousWisdom Circular time, spiral patterns, relational knowledge
 */

import { Redis } from '@upstash/redis';

// Initialize Redis client
const redis = Redis.fromEnv();

// ============================================================================
// Type Definitions
// ============================================================================

export interface MemoryFragment {
  key: string;
  value: any;
  metadata?: {
    timestamp?: string;
    participant?: string;
    agent?: string;
    phase?: string;
    relatedKeys?: string[];
    [key: string]: any;
  };
}

export interface SpiralStructure {
  root: MemoryFragment;
  related: SpiralStructure[];
  depth: number;
}

export interface MemoryQuery {
  pattern?: string;           // Redis wildcard pattern
  semantic?: string;          // Semantic search term
  temporalRange?: {
    start: string;
    end: string;
  };
  ceremonialPhase?: string;
  participants?: string[];
  agents?: string[];
  limit?: number;
}

export interface SpiralNavigationOptions {
  maxDepth?: number;          // How deep to descend (default: 3)
  followRelated?: boolean;    // Follow related keys (default: true)
  semanticThreshold?: number; // Semantic similarity threshold (default: 0.7)
}

// ============================================================================
// Spiral Key Pattern Helpers
// ============================================================================

/**
 * Generates a spiral key following the memory architecture pattern
 */
export function generateSpiralKey(
  namespace: string,
  topic: string,
  timestamp?: number
): string {
  const ts = timestamp || Date.now();
  return `${namespace}.${topic}.${ts}`;
}

/**
 * Parses a spiral key into its components
 */
export function parseSpiralKey(key: string): {
  namespace: string;
  topic: string;
  timestamp: number;
} {
  const parts = key.split('.');
  return {
    namespace: parts[0],
    topic: parts.slice(1, -1).join('.'),
    timestamp: parseInt(parts[parts.length - 1]),
  };
}

/**
 * Generates pattern for querying spiral keys
 */
export function buildSpiralPattern(
  namespace?: string,
  topic?: string
): string {
  if (namespace && topic) {
    return `${namespace}.${topic}.*`;
  } else if (namespace) {
    return `${namespace}.*`;
  }
  return '*';
}

// ============================================================================
// Memory Storage with Spiral Patterns
// ============================================================================

/**
 * Stores memory in spiral pattern with metadata
 */
export async function storeSpiralMemory(
  namespace: string,
  topic: string,
  value: any,
  metadata?: MemoryFragment['metadata'],
  ttl?: number
): Promise<string> {
  const key = generateSpiralKey(namespace, topic);

  const fragment: MemoryFragment = {
    key,
    value,
    metadata: {
      ...metadata,
      timestamp: new Date().toISOString(),
    },
  };

  if (ttl) {
    await redis.set(key, JSON.stringify(fragment), { ex: ttl });
  } else {
    await redis.set(key, JSON.stringify(fragment));
  }

  // Store in "last" reference for quick access
  const lastKey = `${namespace}.last.${Date.now()}`;
  await redis.set(lastKey, JSON.stringify(fragment));

  return key;
}

/**
 * Retrieves single memory by exact key
 */
export async function retrieveSpiralMemory(
  key: string
): Promise<MemoryFragment | null> {
  const value = await redis.get(key);
  if (!value) return null;

  return typeof value === 'string' ? JSON.parse(value) : value;
}

/**
 * Stores related keys linkage for spiral navigation
 */
export async function linkRelatedMemories(
  sourceKey: string,
  relatedKeys: string[]
): Promise<void> {
  const memory = await retrieveSpiralMemory(sourceKey);
  if (!memory) {
    throw new Error(`Memory not found: ${sourceKey}`);
  }

  memory.metadata = memory.metadata || {};
  memory.metadata.relatedKeys = [
    ...(memory.metadata.relatedKeys || []),
    ...relatedKeys,
  ];

  await redis.set(sourceKey, JSON.stringify(memory));
}

// ============================================================================
// Pattern-Based Discovery
// ============================================================================

/**
 * Scans for keys matching wildcard pattern
 */
export async function scanSpiralKeys(
  pattern: string,
  limit?: number
): Promise<string[]> {
  const keys = await redis.keys(pattern);
  
  if (limit) {
    return keys.slice(0, limit);
  }
  
  return keys;
}

/**
 * Gathers memory values matching pattern
 */
export async function gatherSpiralMemories(
  pattern: string,
  limit?: number
): Promise<MemoryFragment[]> {
  const keys = await scanSpiralKeys(pattern, limit);
  const memories: MemoryFragment[] = [];

  for (const key of keys) {
    const memory = await retrieveSpiralMemory(key);
    if (memory) {
      memories.push(memory);
    }
  }

  return memories;
}

/**
 * Collects specific memories by key list
 */
export async function collectSpiralMemories(
  keys: string[]
): Promise<MemoryFragment[]> {
  const memories: MemoryFragment[] = [];

  for (const key of keys) {
    const memory = await retrieveSpiralMemory(key);
    if (memory) {
      memories.push(memory);
    }
  }

  return memories;
}

// ============================================================================
// Spiral Descent (Recursive Navigation)
// ============================================================================

/**
 * Recursively descends through spiral structure following related keys
 */
export async function spiralDescend(
  rootKey: string,
  options: SpiralNavigationOptions = {}
): Promise<SpiralStructure> {
  const {
    maxDepth = 3,
    followRelated = true,
  } = options;

  return await descendRecursive(rootKey, 0, maxDepth, followRelated, new Set());
}

async function descendRecursive(
  key: string,
  currentDepth: number,
  maxDepth: number,
  followRelated: boolean,
  visited: Set<string>
): Promise<SpiralStructure> {
  // Prevent cycles
  if (visited.has(key)) {
    const memory = await retrieveSpiralMemory(key);
    return {
      root: memory || { key, value: null },
      related: [],
      depth: currentDepth,
    };
  }

  visited.add(key);

  // Get root memory
  const memory = await retrieveSpiralMemory(key);
  if (!memory) {
    return {
      root: { key, value: null },
      related: [],
      depth: currentDepth,
    };
  }

  const structure: SpiralStructure = {
    root: memory,
    related: [],
    depth: currentDepth,
  };

  // Stop if max depth reached
  if (currentDepth >= maxDepth) {
    return structure;
  }

  // Follow related keys if enabled
  if (followRelated && memory.metadata?.relatedKeys) {
    const relatedPromises = memory.metadata.relatedKeys.map(relatedKey =>
      descendRecursive(
        relatedKey,
        currentDepth + 1,
        maxDepth,
        followRelated,
        visited
      )
    );

    structure.related = await Promise.all(relatedPromises);
  }

  return structure;
}

/**
 * Flattens spiral structure into list
 */
export function flattenSpiral(
  spiral: SpiralStructure
): MemoryFragment[] {
  const fragments: MemoryFragment[] = [spiral.root];

  for (const related of spiral.related) {
    fragments.push(...flattenSpiral(related));
  }

  return fragments;
}

// ============================================================================
// Temporal Navigation
// ============================================================================

/**
 * Retrieves memories within temporal range
 */
export async function queryTemporalRange(
  namespace: string,
  startTime: Date,
  endTime: Date,
  topic?: string
): Promise<MemoryFragment[]> {
  const pattern = buildSpiralPattern(namespace, topic);
  const allMemories = await gatherSpiralMemories(pattern);

  return allMemories.filter(memory => {
    const timestamp = memory.metadata?.timestamp;
    if (!timestamp) return false;

    const memoryTime = new Date(timestamp);
    return memoryTime >= startTime && memoryTime <= endTime;
  });
}

/**
 * Gets most recent memories from namespace
 */
export async function getRecentMemories(
  namespace: string,
  limit: number = 10,
  topic?: string
): Promise<MemoryFragment[]> {
  const pattern = buildSpiralPattern(namespace, topic);
  const allMemories = await gatherSpiralMemories(pattern);

  // Sort by timestamp descending
  allMemories.sort((a, b) => {
    const aTime = new Date(a.metadata?.timestamp || 0).getTime();
    const bTime = new Date(b.metadata?.timestamp || 0).getTime();
    return bTime - aTime;
  });

  return allMemories.slice(0, limit);
}

/**
 * Gets oldest memories from namespace (for historical context)
 */
export async function getHistoricalMemories(
  namespace: string,
  limit: number = 10,
  topic?: string
): Promise<MemoryFragment[]> {
  const pattern = buildSpiralPattern(namespace, topic);
  const allMemories = await gatherSpiralMemories(pattern);

  // Sort by timestamp ascending
  allMemories.sort((a, b) => {
    const aTime = new Date(a.metadata?.timestamp || 0).getTime();
    const bTime = new Date(b.metadata?.timestamp || 0).getTime();
    return aTime - bTime;
  });

  return allMemories.slice(0, limit);
}

// ============================================================================
// Ceremonial Phase Navigation
// ============================================================================

/**
 * Retrieves memories associated with ceremonial phase
 */
export async function queryByPhase(
  ceremonialPhase: string,
  participant?: string
): Promise<MemoryFragment[]> {
  let pattern = '*';
  
  if (participant) {
    pattern = `*.${participant}.*`;
  }

  const allMemories = await gatherSpiralMemories(pattern);

  return allMemories.filter(
    memory => memory.metadata?.phase === ceremonialPhase
  );
}

// ============================================================================
// Semantic Connections (placeholder for future enhancement)
// ============================================================================

/**
 * Finds semantically related memories
 * TODO: Integrate with vector embeddings for true semantic search
 */
export async function findSemanticConnections(
  query: string,
  namespace: string,
  limit: number = 10
): Promise<MemoryFragment[]> {
  // Current implementation: Simple keyword matching
  // Future: Vector embeddings + similarity search
  
  const pattern = buildSpiralPattern(namespace);
  const allMemories = await gatherSpiralMemories(pattern);

  const queryTerms = query.toLowerCase().split(/\s+/);

  const scored = allMemories.map(memory => {
    const content = JSON.stringify(memory.value).toLowerCase();
    const score = queryTerms.reduce((acc, term) => {
      return acc + (content.includes(term) ? 1 : 0);
    }, 0);

    return { memory, score };
  });

  // Sort by score descending
  scored.sort((a, b) => b.score - a.score);

  return scored
    .filter(item => item.score > 0)
    .slice(0, limit)
    .map(item => item.memory);
}

// ============================================================================
// Memory Consolidation & Pruning
// ============================================================================

/**
 * Consolidates old memories into summary
 * Honors seven-generation thinking: preserve essence, reduce redundancy
 */
export async function consolidateOldMemories(
  namespace: string,
  olderThanDays: number = 90
): Promise<{ consolidated: number; preserved: number }> {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

  const pattern = buildSpiralPattern(namespace);
  const allMemories = await gatherSpiralMemories(pattern);

  const oldMemories = allMemories.filter(memory => {
    const timestamp = memory.metadata?.timestamp;
    if (!timestamp) return false;
    return new Date(timestamp) < cutoffDate;
  });

  // TODO: Implement intelligent consolidation
  // For now, just mark them (don't delete - seven-generation thinking)
  
  return {
    consolidated: 0,
    preserved: oldMemories.length,
  };
}

/**
 * Backs up spiral memories to long-term storage
 */
export async function backupSpiralMemories(
  namespace: string,
  format: 'json' | 'jsonl' = 'jsonl'
): Promise<string> {
  const pattern = buildSpiralPattern(namespace);
  const memories = await gatherSpiralMemories(pattern);

  if (format === 'jsonl') {
    return memories.map(m => JSON.stringify(m)).join('\n');
  } else {
    return JSON.stringify(memories, null, 2);
  }
}

// ============================================================================
// Complex Queries
// ============================================================================

/**
 * Advanced memory query with multiple filters
 */
export async function queryMemories(
  query: MemoryQuery
): Promise<MemoryFragment[]> {
  // Start with pattern-based retrieval
  const pattern = query.pattern || buildSpiralPattern();
  let memories = await gatherSpiralMemories(pattern);

  // Apply temporal filter
  if (query.temporalRange) {
    const startTime = new Date(query.temporalRange.start);
    const endTime = new Date(query.temporalRange.end);
    
    memories = memories.filter(memory => {
      const timestamp = memory.metadata?.timestamp;
      if (!timestamp) return false;
      const memoryTime = new Date(timestamp);
      return memoryTime >= startTime && memoryTime <= endTime;
    });
  }

  // Apply ceremonial phase filter
  if (query.ceremonialPhase) {
    memories = memories.filter(
      memory => memory.metadata?.phase === query.ceremonialPhase
    );
  }

  // Apply participant filter
  if (query.participants && query.participants.length > 0) {
    memories = memories.filter(memory =>
      query.participants!.includes(memory.metadata?.participant || '')
    );
  }

  // Apply agent filter
  if (query.agents && query.agents.length > 0) {
    memories = memories.filter(memory =>
      query.agents!.includes(memory.metadata?.agent || '')
    );
  }

  // Apply semantic filter if provided
  if (query.semantic) {
    const semanticResults = await findSemanticConnections(
      query.semantic,
      pattern.split('.')[0],
      query.limit
    );
    const semanticKeys = new Set(semanticResults.map(m => m.key));
    memories = memories.filter(m => semanticKeys.has(m.key));
  }

  // Apply limit
  if (query.limit) {
    memories = memories.slice(0, query.limit);
  }

  return memories;
}

// ============================================================================
// Statistics & Insights
// ============================================================================

/**
 * Gets statistics about spiral memory usage
 */
export async function getSpiralStatistics(
  namespace: string
): Promise<{
  totalMemories: number;
  oldestMemory: string;
  newestMemory: string;
  byParticipant: Record<string, number>;
  byAgent: Record<string, number>;
  byPhase: Record<string, number>;
}> {
  const pattern = buildSpiralPattern(namespace);
  const memories = await gatherSpiralMemories(pattern);

  const stats = {
    totalMemories: memories.length,
    oldestMemory: '',
    newestMemory: '',
    byParticipant: {} as Record<string, number>,
    byAgent: {} as Record<string, number>,
    byPhase: {} as Record<string, number>,
  };

  if (memories.length === 0) return stats;

  // Sort by timestamp
  const sorted = memories.sort((a, b) => {
    const aTime = new Date(a.metadata?.timestamp || 0).getTime();
    const bTime = new Date(b.metadata?.timestamp || 0).getTime();
    return aTime - bTime;
  });

  stats.oldestMemory = sorted[0].metadata?.timestamp || '';
  stats.newestMemory = sorted[sorted.length - 1].metadata?.timestamp || '';

  // Count by categories
  memories.forEach(memory => {
    const participant = memory.metadata?.participant || 'unknown';
    const agent = memory.metadata?.agent || 'unknown';
    const phase = memory.metadata?.phase || 'unknown';

    stats.byParticipant[participant] = (stats.byParticipant[participant] || 0) + 1;
    stats.byAgent[agent] = (stats.byAgent[agent] || 0) + 1;
    stats.byPhase[phase] = (stats.byPhase[phase] || 0) + 1;
  });

  return stats;
}
