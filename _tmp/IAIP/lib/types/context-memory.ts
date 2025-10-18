/**
 * Context and Memory Management Types
 * 
 * Defines types for the persistent context layer and memory management
 * within the Continuous Companionship Architecture.
 */

import { 
  MemoryEntry, 
  MemoryType, 
  RetentionPolicy, 
  PrivacyLevel,
  InteractionModality 
} from './companionship-architecture';

/**
 * Memory retrieval query parameters
 */
export interface MemoryQuery {
  categories?: ('project' | 'relationship' | 'insight' | 'commitment' | 'preference' | 'cultural')[];
  tags?: string[];
  personaIds?: string[];
  modalities?: InteractionModality[];
  timeRange?: {
    start?: Date;
    end?: Date;
  };
  privacyLevels?: PrivacyLevel[];
  minImportance?: number;
  limit?: number;
  semanticQuery?: string; // For semantic search
}

/**
 * Memory retrieval result with relevance scoring
 */
export interface MemoryRetrievalResult {
  memory: MemoryEntry;
  relevanceScore: number; // 0-1 scale
  retrievalReason: string; // Why this memory was retrieved
}

/**
 * Memory indexing for efficient retrieval
 */
export interface MemoryIndex {
  byCategory: Map<string, string[]>; // category -> memory IDs
  byTag: Map<string, string[]>;      // tag -> memory IDs
  byPersona: Map<string, string[]>;  // persona ID -> memory IDs
  byProject: Map<string, string[]>;  // project ID -> memory IDs
  semantic?: {
    embeddings: Map<string, number[]>; // memory ID -> embedding vector
    indexBuiltAt: Date;
  };
}

/**
 * Memory storage operations
 */
export interface MemoryStorage {
  /**
   * Store a new memory
   */
  store(entry: Omit<MemoryEntry, 'id' | 'timestamp'>): Promise<MemoryEntry>;
  
  /**
   * Retrieve memories matching query
   */
  query(query: MemoryQuery): Promise<MemoryRetrievalResult[]>;
  
  /**
   * Update an existing memory
   */
  update(id: string, updates: Partial<MemoryEntry>): Promise<MemoryEntry>;
  
  /**
   * Delete a memory (respecting retention policy)
   */
  delete(id: string): Promise<boolean>;
  
  /**
   * Archive memories (move to long-term storage)
   */
  archive(ids: string[]): Promise<void>;
  
  /**
   * Rebuild semantic index
   */
  rebuildIndex(): Promise<void>;
}

/**
 * Context snapshot for moment-in-time capture
 */
export interface ContextSnapshot {
  timestamp: Date;
  modality: InteractionModality;
  activePersona: string;
  creativeFocus: string[];
  emotionalState: {
    energy: 'high' | 'medium' | 'low';
    focus: 'sharp' | 'diffuse' | 'contemplative';
  };
  recentMemories: string[]; // Memory IDs accessed recently
}

/**
 * Context evolution tracking
 */
export interface ContextEvolution {
  userId: string;
  snapshots: ContextSnapshot[];
  patterns: {
    modalityTransitions: {
      from: InteractionModality;
      to: InteractionModality;
      frequency: number;
      typicalTriggers: string[];
    }[];
    personaSwitches: {
      from: string;
      to: string;
      frequency: number;
      contexts: string[];
    }[];
    workRhythms: {
      pattern: string;
      confidence: number;
    }[];
  };
}

/**
 * Memory consolidation for reducing storage while preserving essence
 */
export interface MemoryConsolidation {
  originalMemories: string[]; // Memory IDs being consolidated
  consolidatedMemory: MemoryEntry;
  consolidationDate: Date;
  preservedDetails: {
    key: string;
    value: string;
  }[];
}

/**
 * Memory lifecycle management
 */
export interface MemoryLifecycle {
  /**
   * Determine if memory should be consolidated
   */
  shouldConsolidate(memories: MemoryEntry[]): boolean;
  
  /**
   * Consolidate related memories
   */
  consolidate(memories: MemoryEntry[]): MemoryConsolidation;
  
  /**
   * Determine if memory should be archived
   */
  shouldArchive(memory: MemoryEntry): boolean;
  
  /**
   * Determine if memory should be deleted
   */
  shouldDelete(memory: MemoryEntry): boolean;
  
  /**
   * Update memory importance based on usage
   */
  updateImportance(memoryId: string, accessPattern: {
    lastAccessed: Date;
    accessCount: number;
    recentRelevance: number;
  }): number;
}

/**
 * Context synchronization for cross-device continuity
 */
export interface ContextSync {
  lastSyncTime: Date;
  syncStatus: 'synchronized' | 'pending' | 'conflict' | 'offline';
  pendingChanges: {
    type: 'add' | 'update' | 'delete';
    memoryId?: string;
    data: any;
  }[];
  conflicts?: {
    memoryId: string;
    localVersion: MemoryEntry;
    remoteVersion: MemoryEntry;
    resolutionStrategy: 'local_wins' | 'remote_wins' | 'manual' | 'merge';
  }[];
}

/**
 * Context privacy controls
 */
export interface ContextPrivacy {
  userId: string;
  globalPrivacyLevel: PrivacyLevel;
  memorySpecificOverrides: Map<string, PrivacyLevel>; // memory ID -> privacy level
  dataRetentionPolicy: {
    defaultRetention: RetentionPolicy;
    categorySpecific?: Map<string, RetentionPolicy>;
  };
  exportControls: {
    allowExport: boolean;
    exportFormat?: ('json' | 'markdown' | 'encrypted')[];
  };
  deletionPolicy: {
    softDelete: boolean; // Keep metadata after deletion
    hardDeleteAfterDays?: number;
  };
}

/**
 * Semantic memory operations for meaning-based retrieval
 */
export interface SemanticMemory {
  /**
   * Find memories semantically similar to query
   */
  findSimilar(query: string, limit?: number): Promise<MemoryRetrievalResult[]>;
  
  /**
   * Find memories related to a theme
   */
  findByTheme(theme: string, limit?: number): Promise<MemoryRetrievalResult[]>;
  
  /**
   * Find memories that bridge two concepts
   */
  findBridging(concept1: string, concept2: string): Promise<MemoryRetrievalResult[]>;
  
  /**
   * Detect emergent patterns across memories
   */
  detectPatterns(): Promise<{
    pattern: string;
    relatedMemories: string[];
    confidence: number;
  }[]>;
}

/**
 * Associative memory network for relationship mapping
 */
export interface AssociativeNetwork {
  nodes: Map<string, {
    memoryId: string;
    connections: {
      targetMemoryId: string;
      strength: number; // 0-1
      type: 'causal' | 'thematic' | 'temporal' | 'contradictory' | 'complementary';
    }[];
  }>;
  
  /**
   * Find path between two memories
   */
  findPath(fromMemoryId: string, toMemoryId: string): string[];
  
  /**
   * Find most central/important memories
   */
  findCentralNodes(limit: number): string[];
  
  /**
   * Find memory clusters (related groups)
   */
  findClusters(): {
    clusterId: string;
    memoryIds: string[];
    theme: string;
  }[];
}

/**
 * Working memory for current session context
 */
export interface WorkingMemory {
  sessionId: string;
  activeMemories: MemoryEntry[]; // Currently relevant memories
  recentAccesses: {
    memoryId: string;
    accessTime: Date;
    relevanceScore: number;
  }[];
  contextWindow: {
    size: number; // Max memories to keep active
    strategy: 'recency' | 'importance' | 'relevance' | 'hybrid';
  };
  
  /**
   * Add memory to working context
   */
  activate(memoryId: string): void;
  
  /**
   * Remove memory from working context
   */
  deactivate(memoryId: string): void;
  
  /**
   * Refresh working memory based on current context
   */
  refresh(currentContext: ContextSnapshot): void;
}

/**
 * Export types for use in implementation
 */
export type {
  MemoryQuery,
  MemoryRetrievalResult,
  MemoryIndex,
  MemoryStorage,
  ContextSnapshot,
  ContextEvolution,
  MemoryConsolidation,
  MemoryLifecycle,
  ContextSync,
  ContextPrivacy,
  SemanticMemory,
  AssociativeNetwork,
  WorkingMemory,
};
