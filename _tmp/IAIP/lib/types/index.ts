/**
 * Continuous Companionship Architecture - Type Exports
 * 
 * Centralized export of all types for the Continuous Companionship Architecture
 */

// Core architecture types
export type {
  InteractionModality,
  EngagementMode,
  DialogueMode,
  MemoryType,
  RetentionPolicy,
  PrivacyLevel,
  FourDirection,
  RelationalMetric,
  DeviceInfo,
  EmotionalContext,
  CreativeFocus,
  RelationalTone,
  CommunicationPreferences,
  WorkRhythm,
  CollaborationEntry,
  MemoryEntry,
  PersistentContext,
  ModalityContext,
  BridgeContext,
  PersonaState,
  ReciprocityMetrics,
  SacredContainer,
  CulturalContext,
  CompanionshipSession,
  CompanionshipArchitectureConfig,
} from './companionship-architecture';

// Context and memory management types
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
} from './context-memory';

// Modality detection and management types
export type {
  ModalitySignals,
  ModalityDetection,
  ModalityEngagementParams,
  ModalityTransition,
  ModalityAdaptation,
  ModalityMetrics,
  EngagementModeConfig,
  DialogueModeParams,
  ModalityDetector,
  ModalityManager,
  ResponseFormatter,
  WalkingConversationParams,
  TerminalSessionParams,
} from './modality-system';

// Bridge communication protocol types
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
} from './bridge-protocols';

// Persona continuity types
export type {
  PersonaKnowledge,
  PersonaCharacteristics,
  PersonaActivation,
  PersonaTransition,
  SharedRelationalMemory,
  PersonaCoordination,
  PersonaState as PersonaStateDetailed,
  PersonaRegistry,
  PersonaSelector,
  PersonaTransitionManager,
  CrossPersonaIntegration,
  PersonaInstructionGenerator,
  PersonaConsistencyValidator,
  PersonaAnalytics,
} from './persona-continuity';
