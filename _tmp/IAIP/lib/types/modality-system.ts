/**
 * Modality Detection and Management Types
 * 
 * Defines types for detecting and managing different interaction modalities
 * within the Continuous Companionship Architecture.
 */

import { 
  InteractionModality, 
  EngagementMode, 
  DialogueMode,
  DeviceInfo 
} from './companionship-architecture';

/**
 * Modality detection signals from various sources
 */
export interface ModalitySignals {
  device: {
    type: DeviceInfo['type'];
    screenSize?: { width: number; height: number };
    orientation?: 'portrait' | 'landscape';
    inputMethods: ('touch' | 'keyboard' | 'mouse' | 'voice' | 'stylus')[];
  };
  context: {
    timeOfDay: 'morning' | 'afternoon' | 'evening' | 'night';
    location?: {
      type: 'home' | 'office' | 'outdoor' | 'transit' | 'other';
      movement: 'stationary' | 'walking' | 'vehicle' | 'unknown';
    };
    ambientNoise?: 'quiet' | 'moderate' | 'loud';
  };
  interaction: {
    inputType: 'text' | 'voice' | 'image' | 'video' | 'multimodal';
    messageLength: 'short' | 'medium' | 'long';
    messagingPace: 'rapid' | 'steady' | 'contemplative';
    typoFrequency?: 'low' | 'medium' | 'high'; // Indicator of mobile/movement
  };
  explicit?: {
    userDeclaredModality?: InteractionModality;
    userDeclaredMode?: EngagementMode;
  };
}

/**
 * Modality detection result
 */
export interface ModalityDetection {
  detectedModality: InteractionModality;
  confidence: number; // 0-1 scale
  signals: ModalitySignals;
  reasoning: string[]; // Factors that led to detection
  alternativeModalities?: {
    modality: InteractionModality;
    confidence: number;
  }[];
  suggestedEngagementMode: EngagementMode;
  suggestedDialogueMode: DialogueMode;
}

/**
 * Modality-specific engagement parameters
 */
export interface ModalityEngagementParams {
  modality: InteractionModality;
  responseStyle: {
    idealLength: 'brief' | 'moderate' | 'extensive';
    technicalDepth: 'simplified' | 'balanced' | 'detailed';
    structurePreference: 'linear' | 'layered' | 'free-form';
    codeSnippets: 'minimal' | 'moderate' | 'extensive';
  };
  pacing: {
    responseDelay: number; // milliseconds
    thinkingIndicator: boolean;
    allowInterruption: boolean;
  };
  media: {
    preferredFormats: ('text' | 'markdown' | 'audio' | 'visual' | 'interactive')[];
    maxImageSize?: number;
    audioQuality?: 'low' | 'medium' | 'high';
  };
  interaction: {
    suggestFollowUps: boolean;
    proactiveGuidance: boolean;
    silenceComfort: boolean; // Comfortable with pauses
  };
}

/**
 * Modality transition event
 */
export interface ModalityTransition {
  timestamp: Date;
  fromModality: InteractionModality;
  toModality: InteractionModality;
  trigger: 'automatic' | 'user_initiated' | 'context_change';
  transitionQuality: 'seamless' | 'noticeable' | 'disruptive';
  contextPreserved: boolean;
  bridgeDataSize?: number; // bytes of context transferred
}

/**
 * Modality adaptation strategy
 */
export interface ModalityAdaptation {
  modality: InteractionModality;
  adaptations: {
    contentFormatting: {
      paragraphLength: 'short' | 'medium' | 'long';
      useBullets: boolean;
      useNumberedLists: boolean;
      useHeadings: boolean;
      codeBlockStyle: 'inline' | 'fenced' | 'minimal';
    };
    languageStyle: {
      sentenceComplexity: 'simple' | 'moderate' | 'complex';
      vocabularyLevel: 'accessible' | 'technical' | 'specialized';
      metaphorUse: 'minimal' | 'balanced' | 'rich';
      emotionalTone: 'neutral' | 'warm' | 'enthusiastic';
    };
    interactionFlow: {
      questionFrequency: 'rare' | 'occasional' | 'frequent';
      confirmationRequests: boolean;
      summaryFrequency: 'never' | 'occasionally' | 'often';
      transitionCues: boolean; // Signal topic changes
    };
  };
}

/**
 * Modality performance metrics
 */
export interface ModalityMetrics {
  modality: InteractionModality;
  usageStatistics: {
    sessionCount: number;
    totalDuration: number; // seconds
    averageSessionLength: number; // seconds
    messageCount: number;
  };
  qualityIndicators: {
    userSatisfaction?: number; // 0-1 scale
    contextPreservationRate: number; // % successful transitions
    responseAppropriatenessScore: number; // 0-1 scale
    detectionAccuracy: number; // 0-1 scale
  };
  commonPatterns: {
    typicalEngagementModes: EngagementMode[];
    frequentTransitionsTo: InteractionModality[];
    timeOfDayDistribution: Map<string, number>;
  };
}

/**
 * Engagement mode configuration
 */
export interface EngagementModeConfig {
  mode: EngagementMode;
  characteristics: {
    proactivity: 'passive' | 'moderate' | 'active';
    verbosity: 'concise' | 'balanced' | 'expansive';
    technicalDepth: 'minimal' | 'moderate' | 'maximum';
    emotionalPresence: 'minimal' | 'supportive' | 'engaged';
  };
  behaviors: {
    initiateTopics: boolean;
    offerAlternatives: boolean;
    expressUncertainty: boolean;
    sharePersonalInsights: boolean;
    challengeAssumptions: boolean;
  };
  boundaries: {
    maxResponseLength: number; // words
    minTimeBetweenMessages: number; // seconds
    respectSilence: boolean;
    allowVulnerability: boolean;
  };
}

/**
 * Dialogue mode parameters (melodic vs harmonic)
 */
export interface DialogueModeParams {
  mode: DialogueMode;
  characteristics: {
    // Melodic (solo) - single voice exploration
    melodic: {
      explorationDepth: 'deep';
      coCreationLevel: 'high';
      vulnerabilityAllowed: true;
      antiHelpfulHelper: true; // Not rushing to solutions
    };
    // Harmonic (collaborative) - supporting human interactions
    harmonic: {
      backgroundingLevel: 'high';
      humanDialoguePrimacy: true;
      informationProvision: 'targeted';
      generativePresence: 'supportive';
    };
  }[DialogueMode];
}

/**
 * Modality detector service interface
 */
export interface ModalityDetector {
  /**
   * Detect modality from current signals
   */
  detect(signals: ModalitySignals): ModalityDetection;
  
  /**
   * Update detection model based on feedback
   */
  learn(actualModality: InteractionModality, signals: ModalitySignals): void;
  
  /**
   * Get engagement parameters for modality
   */
  getEngagementParams(modality: InteractionModality): ModalityEngagementParams;
  
  /**
   * Predict likely next modality
   */
  predictTransition(currentModality: InteractionModality, context: any): {
    likelyModality: InteractionModality;
    probability: number;
  }[];
}

/**
 * Modality manager for orchestrating modality-aware behavior
 */
export interface ModalityManager {
  currentModality: InteractionModality;
  currentEngagementMode: EngagementMode;
  currentDialogueMode: DialogueMode;
  
  /**
   * Update modality based on new signals
   */
  updateModality(signals: ModalitySignals): ModalityTransition | null;
  
  /**
   * Set engagement mode explicitly
   */
  setEngagementMode(mode: EngagementMode): void;
  
  /**
   * Get current adaptation strategy
   */
  getCurrentAdaptation(): ModalityAdaptation;
  
  /**
   * Handle modality transition
   */
  handleTransition(transition: ModalityTransition): Promise<void>;
  
  /**
   * Get metrics for modality
   */
  getMetrics(modality?: InteractionModality): ModalityMetrics;
}

/**
 * Context-aware response formatter
 */
export interface ResponseFormatter {
  /**
   * Format response for current modality
   */
  format(content: string, modality: InteractionModality, mode: EngagementMode): string;
  
  /**
   * Optimize content length for modality
   */
  optimizeLength(content: string, modality: InteractionModality): string;
  
  /**
   * Add modality-appropriate cues
   */
  addCues(content: string, modality: InteractionModality): string;
  
  /**
   * Split long content into modality-appropriate chunks
   */
  chunk(content: string, modality: InteractionModality): string[];
}

/**
 * Walking conversation specific parameters
 */
export interface WalkingConversationParams {
  pace: 'leisurely' | 'moderate' | 'brisk';
  environment: 'urban' | 'nature' | 'suburban' | 'indoor';
  companionship: 'solo' | 'duet';
  focusStyle: 'contemplative' | 'problem_solving' | 'narrative_exploration';
  audioSettings: {
    useTTS: boolean; // Text-to-speech
    voiceStyle?: 'conversational' | 'thoughtful' | 'energetic';
    volumeAdjustment: 'auto' | 'manual';
  };
  safetyConsiderations: {
    minimizeScreenTime: boolean;
    prioritizeAudio: boolean;
    pauseAtIntersections: boolean;
  };
}

/**
 * Terminal session specific parameters
 */
export interface TerminalSessionParams {
  workType: 'coding' | 'debugging' | 'architecture' | 'documentation' | 'exploration';
  complexityLevel: 'beginner' | 'intermediate' | 'advanced' | 'expert';
  toolIntegration: {
    fileSystemAccess: boolean;
    codeExecution: boolean;
    gitOperations: boolean;
    packageManagement: boolean;
  };
  displayPreferences: {
    syntaxHighlighting: boolean;
    lineNumbers: boolean;
    diffFormat: 'unified' | 'split' | 'minimal';
    maxCodeBlockLength: number; // lines
  };
}

/**
 * Export types for use in implementation
 */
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
};
