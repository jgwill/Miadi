/**
 * Bridge Communication Protocols Types
 * 
 * Defines types for maintaining relational coherence during transitions
 * between contexts, devices, and modalities.
 */

import {
  InteractionModality,
  BridgeContext,
  CreativeFocus,
  EmotionalContext,
  RelationalTone,
} from './companionship-architecture';

/**
 * Bridge protocol version for compatibility
 */
export type BridgeProtocolVersion = '1.0' | '1.1' | '2.0';

/**
 * Bridge data format
 */
export type BridgeDataFormat = 'json' | 'protobuf' | 'msgpack';

/**
 * Bridge transport mechanism
 */
export type BridgeTransport = 'websocket' | 'http' | 'local_storage' | 'cloud_sync';

/**
 * Context serialization format
 */
export interface SerializedContext {
  version: BridgeProtocolVersion;
  format: BridgeDataFormat;
  timestamp: string; // ISO 8601
  sourceDevice: string;
  targetDevice?: string;
  bridgeContext: BridgeContext;
  checksum?: string; // For data integrity
  encrypted?: boolean;
}

/**
 * Bridge handoff quality metrics
 */
export interface HandoffQuality {
  contextPreserved: boolean;
  dataIntegrity: boolean;
  latency: number; // milliseconds
  bandwidthUsed: number; // bytes
  userExperienceRating?: 'seamless' | 'good' | 'acceptable' | 'poor';
}

/**
 * Bridge synchronization state
 */
export interface BridgeSyncState {
  lastSyncTimestamp: Date;
  syncStatus: 'synchronized' | 'syncing' | 'pending' | 'failed' | 'offline';
  pendingContexts: SerializedContext[];
  failedTransfers: {
    context: SerializedContext;
    error: string;
    retryCount: number;
  }[];
  deviceStatus: Map<string, {
    online: boolean;
    lastSeen: Date;
    capabilities: string[];
  }>;
}

/**
 * Cross-device session management
 */
export interface CrossDeviceSession {
  sessionId: string;
  userId: string;
  activeDevices: {
    deviceId: string;
    deviceType: 'desktop' | 'mobile' | 'tablet' | 'voice_assistant';
    joinedAt: Date;
    isPrimary: boolean; // Primary device for this session
    currentModality: InteractionModality;
  }[];
  sharedState: {
    activePersona: string;
    conversationHistory: {
      messageId: string;
      deviceId: string;
      timestamp: Date;
    }[];
    synchronizedMemories: string[]; // Memory IDs
  };
  handoffHistory: {
    timestamp: Date;
    fromDevice: string;
    toDevice: string;
    quality: HandoffQuality;
  }[];
}

/**
 * Authentication token for cross-device access
 */
export interface BridgeAuthToken {
  userId: string;
  deviceId: string;
  sessionId: string;
  token: string;
  issuedAt: Date;
  expiresAt: Date;
  scopes: ('read_context' | 'write_context' | 'sync_memories' | 'access_personas')[];
  refreshToken?: string;
}

/**
 * Bridge configuration
 */
export interface BridgeConfig {
  enabled: boolean;
  autoSync: boolean;
  syncInterval: number; // seconds
  maxContextSize: number; // bytes
  compressionEnabled: boolean;
  encryptionEnabled: boolean;
  transport: BridgeTransport;
  offlineBuffering: {
    enabled: boolean;
    maxBufferSize: number; // bytes
    persistToLocalStorage: boolean;
  };
  conflictResolution: 'latest_wins' | 'merge' | 'prompt_user';
}

/**
 * Context packaging for efficient transfer
 */
export interface ContextPackage {
  essential: {
    activePersona: string;
    currentModality: InteractionModality;
    creativeFocus: string[];
    openCommitments: string[];
  };
  recent: {
    lastNMessages: number;
    recentMemories: string[]; // Memory IDs
    emotionalContext: EmotionalContext;
  };
  extended?: {
    fullConversationHistory: boolean;
    allRelevantMemories: string[];
    projectState: any;
  };
}

/**
 * Bandwidth-aware context transfer
 */
export interface BandwidthAdaptation {
  availableBandwidth: 'high' | 'medium' | 'low' | 'offline';
  strategy: 'full' | 'compressed' | 'essential_only' | 'defer';
  packageSize: {
    essential: number; // bytes
    recent: number;
    extended: number;
    total: number;
  };
  estimatedTransferTime: number; // seconds
}

/**
 * Graceful degradation for poor connectivity
 */
export interface DegradationStrategy {
  connectivityLevel: 'online' | 'intermittent' | 'offline';
  adaptations: {
    reduceContextSize: boolean;
    deferNonEssential: boolean;
    useLocalCache: boolean;
    queueForLater: boolean;
    notifyUser: boolean;
  };
  fallbackBehavior: {
    continueWithLocalState: boolean;
    disableSync: boolean;
    offlineMessage?: string;
  };
}

/**
 * Bridge message types
 */
export type BridgeMessageType =
  | 'handoff_request'      // Requesting context handoff
  | 'handoff_accept'       // Accepting handoff
  | 'handoff_complete'     // Handoff completed
  | 'sync_request'         // Requesting synchronization
  | 'sync_data'            // Sending sync data
  | 'sync_acknowledge'     // Acknowledging sync
  | 'heartbeat'            // Keep-alive signal
  | 'error';               // Error notification

/**
 * Bridge protocol message
 */
export interface BridgeMessage {
  messageId: string;
  type: BridgeMessageType;
  timestamp: Date;
  sourceDevice: string;
  targetDevice?: string; // undefined for broadcast
  payload: any;
  requiresAck: boolean;
  priority: 'low' | 'medium' | 'high' | 'critical';
}

/**
 * Handoff orchestrator
 */
export interface HandoffOrchestrator {
  /**
   * Initiate handoff from current device to target
   */
  initiateHandoff(targetDevice: string): Promise<boolean>;
  
  /**
   * Accept incoming handoff
   */
  acceptHandoff(context: SerializedContext): Promise<boolean>;
  
  /**
   * Cancel ongoing handoff
   */
  cancelHandoff(): void;
  
  /**
   * Get handoff status
   */
  getHandoffStatus(): 'idle' | 'preparing' | 'transferring' | 'completing' | 'failed';
}

/**
 * Context continuity validator
 */
export interface ContinuityValidator {
  /**
   * Validate that context can be transferred
   */
  validateContext(context: BridgeContext): {
    valid: boolean;
    errors: string[];
    warnings: string[];
  };
  
  /**
   * Check context integrity after transfer
   */
  verifyIntegrity(original: BridgeContext, received: BridgeContext): {
    intact: boolean;
    missingElements: string[];
    corruptedElements: string[];
  };
  
  /**
   * Validate continuity of conversation flow
   */
  validateContinuity(beforeHandoff: any, afterHandoff: any): {
    seamless: boolean;
    discontinuities: string[];
  };
}

/**
 * Reference handling for terminal->walk transitions
 */
export interface ReferenceResolver {
  /**
   * Package references from terminal work for walk context
   */
  packageReferences(terminalContext: {
    openFiles: string[];
    recentCommands: string[];
    codeSnippets: { file: string; lines: string }[];
    activeIssues: string[];
  }): {
    summary: string;
    essentialContext: string[];
    verboseDetails?: any;
  };
  
  /**
   * Resolve references when returning from walk to terminal
   */
  resolveReferences(walkInsights: string[]): {
    applicableToFiles: string[];
    suggestedActions: string[];
    implementationIdeas: string[];
  };
}

/**
 * Commitment tracking across contexts
 */
export interface CommitmentTracker {
  activeCommitments: {
    id: string;
    description: string;
    madeIn: {
      modality: InteractionModality;
      context: string;
      timestamp: Date;
    };
    deadline?: Date;
    priority: 'low' | 'medium' | 'high';
    status: 'pending' | 'in_progress' | 'completed' | 'deferred';
    relevantContexts: InteractionModality[];
  }[];
  
  /**
   * Add commitment made in current context
   */
  addCommitment(commitment: Omit<CommitmentTracker['activeCommitments'][0], 'id' | 'status'>): void;
  
  /**
   * Get commitments relevant to current modality
   */
  getRelevantCommitments(modality: InteractionModality): CommitmentTracker['activeCommitments'];
  
  /**
   * Update commitment status
   */
  updateCommitment(id: string, status: CommitmentTracker['activeCommitments'][0]['status']): void;
}

/**
 * Bridge performance monitoring
 */
export interface BridgeMetrics {
  handoffCount: number;
  averageHandoffTime: number; // milliseconds
  successRate: number; // 0-1
  averageContextSize: number; // bytes
  bandwidthUsage: {
    total: number; // bytes
    perDay: Map<string, number>;
  };
  qualityDistribution: Map<HandoffQuality['userExperienceRating'], number>;
  errorRate: number;
  commonErrors: Map<string, number>; // error type -> count
}

/**
 * Export types for use in implementation
 */
export type {
  BridgeProtocolVersion,
  BridgeDataFormat,
  BridgeTransport,
  SerializedContext,
  HandoffQuality,
  BridgeSyncState,
  CrossDeviceSession,
  BridgeAuthToken,
  BridgeConfig,
  ContextPackage,
  BandwidthAdaptation,
  DegradationStrategy,
  BridgeMessageType,
  BridgeMessage,
  HandoffOrchestrator,
  ContinuityValidator,
  ReferenceResolver,
  CommitmentTracker,
  BridgeMetrics,
};
