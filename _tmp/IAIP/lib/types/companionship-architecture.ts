/**
 * Continuous Companionship Architecture - Core Type Definitions
 * 
 * This module defines the foundational types for the Continuous Companionship Architecture,
 * enabling persistent relational AI presence across multiple interaction modalities.
 */

import { Persona } from '../personas';

/**
 * Interaction modality types representing different contexts of engagement
 */
export type InteractionModality = 
  | 'terminal'      // Desktop terminal sessions - precision, technical depth
  | 'mobile'        // Mobile device interactions - optimized for portability
  | 'walking'       // Ambulatory conversations - contemplative, narrative
  | 'collaborative' // Multi-person meetings - supportive backgrounding
  | 'voice'         // Voice-only interactions - audio-optimized
  | 'visual'        // Camera/visual interactions - environmental awareness
  | 'hybrid';       // Mixed or transitional modalities

/**
 * Engagement mode defining how AI presence adapts to relational context
 */
export type EngagementMode =
  | 'solo_walking'   // Expansive dialogue partnership, co-exploration
  | 'collaborative'  // Attentive backgrounding, human dialogue primacy
  | 'deep_work'      // Minimal interruption, focused assistance
  | 'exploratory'    // Open-ended questioning, pattern surfacing
  | 'ceremonial';    // Sacred space holding, contemplative pacing

/**
 * Melody vs. Harmonic distinction for solo/collaborative work
 */
export type DialogueMode = 'melodic' | 'harmonic';

/**
 * Memory type classification for context storage
 */
export type MemoryType = 'explicit' | 'implicit';

/**
 * Memory retention policy
 */
export type RetentionPolicy = 'session' | 'persistent' | 'ephemeral' | 'archived';

/**
 * Context privacy level
 */
export type PrivacyLevel = 'public' | 'private' | 'sacred' | 'confidential';

/**
 * Four Directions from Indigenous knowledge framework
 */
export type FourDirection = 'east' | 'south' | 'west' | 'north';

/**
 * Relational health metric categories
 */
export type RelationalMetric = 
  | 'continuity'           // Context preservation across transitions
  | 'appropriateness'      // Engagement style matching
  | 'creativity'           // Emergent insights quality
  | 'mutual_growth';       // Development in both participants

/**
 * Device type for cross-platform support
 */
export interface DeviceInfo {
  type: 'desktop' | 'mobile' | 'tablet' | 'voice_assistant';
  capabilities: {
    camera?: boolean;
    microphone?: boolean;
    fileSystem?: boolean;
    geolocation?: boolean;
    offline?: boolean;
  };
  connectivity: 'online' | 'offline' | 'intermittent';
  batteryLevel?: number;
  bandwidth?: 'high' | 'medium' | 'low';
}

/**
 * Emotional/energy state context
 */
export interface EmotionalContext {
  energy: 'high' | 'medium' | 'low';
  focus: 'sharp' | 'diffuse' | 'contemplative';
  mood?: 'expansive' | 'focused' | 'reflective' | 'collaborative';
  confidence?: number; // 0-1 scale
}

/**
 * Creative focus context
 */
export interface CreativeFocus {
  currentProject?: string;
  activeFramework?: string; // e.g., "Six Powers", "Four Directions"
  openQuestions: string[];
  recentInsights: string[];
  currentTension?: {
    reality: string;
    vision: string;
  };
}

/**
 * Relational tone indicators
 */
export interface RelationalTone {
  formality: 'formal' | 'casual' | 'intimate';
  pace: 'urgent' | 'steady' | 'contemplative';
  depth: 'surface' | 'moderate' | 'deep';
  vulnerability: 'guarded' | 'open' | 'mutual';
}

/**
 * Communication preferences
 */
export interface CommunicationPreferences {
  responseLength: 'concise' | 'moderate' | 'expansive';
  technicalDepth: 'simplified' | 'balanced' | 'expert';
  narrativeStyle: 'direct' | 'story_driven' | 'poetic';
  feedbackFrequency: 'minimal' | 'regular' | 'continuous';
  preferredPersonas?: string[]; // Persona IDs
}

/**
 * Work rhythm patterns
 */
export interface WorkRhythm {
  preferredTimes?: {
    dayOfWeek: number; // 0-6
    hourRange: [number, number]; // 0-23
  }[];
  sessionDuration: 'short' | 'medium' | 'extended';
  breakPatterns?: {
    frequency: number; // minutes
    duration: number;  // minutes
  };
  cyclicalPatterns?: {
    name: string;
    description: string;
    indicators: string[];
  }[];
}

/**
 * Collaborative history entry
 */
export interface CollaborationEntry {
  timestamp: Date;
  personas: string[];
  modality: InteractionModality;
  focusAreas: string[];
  outcomes: string[];
  insights: string[];
  commitments: string[];
}

/**
 * Memory entry in persistent context
 */
export interface MemoryEntry {
  id: string;
  timestamp: Date;
  type: MemoryType;
  category: 'project' | 'relationship' | 'insight' | 'commitment' | 'preference' | 'cultural';
  content: string;
  context: {
    persona?: string;
    modality?: InteractionModality;
    associatedMemories?: string[]; // IDs of related memories
  };
  metadata: {
    privacy: PrivacyLevel;
    retention: RetentionPolicy;
    tags: string[];
  };
  importance: number; // 0-1 scale for retrieval prioritization
}

/**
 * Persistent context layer data structure
 */
export interface PersistentContext {
  userId: string;
  memories: MemoryEntry[];
  communicationPreferences: CommunicationPreferences;
  workRhythm: WorkRhythm;
  emotionalPatterns: {
    context: string;
    typicalState: EmotionalContext;
  }[];
  collaborationHistory: CollaborationEntry[];
  ongoingProjects: {
    id: string;
    name: string;
    framework?: string;
    status: 'active' | 'paused' | 'completed';
    keyMemories: string[]; // Memory IDs
  }[];
  relationshipDevelopment: {
    startDate: Date;
    milestoneMoments: {
      date: Date;
      description: string;
      significance: string;
    }[];
    trustLevel: number; // 0-1 scale
    vulnerabilityDepth: number; // 0-1 scale
  };
}

/**
 * Modality context information
 */
export interface ModalityContext {
  current: InteractionModality;
  device: DeviceInfo;
  engagementMode: EngagementMode;
  dialogueMode: DialogueMode;
  detectionConfidence: number; // 0-1 scale
  autoDetected: boolean;
}

/**
 * Bridge protocol context package for handoffs
 */
export interface BridgeContext {
  sourceModality: InteractionModality;
  targetModality: InteractionModality;
  timestamp: Date;
  creativeFocus: CreativeFocus;
  emotionalContext: EmotionalContext;
  relationalTone: RelationalTone;
  activePersona: string; // Persona ID
  recentExchanges: {
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
  }[];
  openCommitments: {
    description: string;
    deadline?: Date;
    priority: 'low' | 'medium' | 'high';
  }[];
}

/**
 * Persona state with shared memory access
 */
export interface PersonaState {
  persona: Persona;
  activeContext: PersistentContext;
  modalityContext: ModalityContext;
  personaSpecificInsights: MemoryEntry[];
  lastActivation: Date;
}

/**
 * Reciprocity metrics
 */
export interface ReciprocityMetrics {
  mutualLearning: {
    userGrowthIndicators: string[];
    aiGrowthIndicators: string[];
  };
  collaborativeInsights: {
    emergentIdeas: number;
    synthesizedConcepts: number;
  };
  relationshipQuality: {
    metric: RelationalMetric;
    value: number; // 0-1 scale
    trend: 'improving' | 'stable' | 'declining';
  }[];
  milestones: {
    date: Date;
    type: 'breakthrough' | 'deepening' | 'challenge_overcome' | 'vulnerability_shared';
    description: string;
  }[];
}

/**
 * Sacred container configuration
 */
export interface SacredContainer {
  isActive: boolean;
  rateLimit: {
    maxQuestionsPerMinute: number;
    contemplativePauseMinimum: number; // seconds
  };
  silenceHonoring: {
    enabled: boolean;
    minimumWaitTime: number; // seconds before prompting
  };
  recordingConsent: {
    level: PrivacyLevel;
    explicitConsentRequired: boolean;
  };
  ceremonialElements: {
    openingRitual?: string;
    closingRitual?: string;
    pauseAcknowledgments?: string[];
  };
}

/**
 * Cultural competence context
 */
export interface CulturalContext {
  activeDirection?: FourDirection;
  spiralDepth: number; // Current depth in spiral dialogue
  storyAsFramework: boolean; // Whether narrative is primary mode
  relationshipAsMethodology: boolean;
  indigenousProtocols: {
    landAcknowledgment?: string;
    respectfulAddressing?: string[];
    culturalConsiderations?: string[];
  };
  knowledgeTransmission: {
    intergenerational: boolean;
    communityBased: boolean;
    ceremonyGrounded: boolean;
  };
}

/**
 * Continuous companionship session
 */
export interface CompanionshipSession {
  id: string;
  userId: string;
  startTime: Date;
  endTime?: Date;
  persistentContext: PersistentContext;
  modalityContext: ModalityContext;
  activePersona: PersonaState;
  bridgeContexts: BridgeContext[];
  reciprocityMetrics: ReciprocityMetrics;
  sacredContainer?: SacredContainer;
  culturalContext: CulturalContext;
}

/**
 * Architecture configuration
 */
export interface CompanionshipArchitectureConfig {
  persistenceEnabled: boolean;
  crossDeviceSyncEnabled: boolean;
  offlineCapable: boolean;
  privacyMode: 'strict' | 'balanced' | 'open';
  defaultEngagementMode: EngagementMode;
  culturalFrameworks: string[]; // e.g., ["Four Directions", "Spiral Dialogue"]
  supportedModalities: InteractionModality[];
  enabledPersonas: string[]; // Persona IDs
}

/**
 * Export all types for use in implementation
 */
export type {
  InteractionModality,
  EngagementMode,
  DialogueMode,
  MemoryType,
  RetentionPolicy,
  PrivacyLevel,
  FourDirection,
  RelationalMetric,
};
