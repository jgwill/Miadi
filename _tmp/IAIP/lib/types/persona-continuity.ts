/**
 * Persona Continuity Types
 * 
 * Defines types for maintaining distinct AI personas while preserving
 * underlying relational continuity and enabling seamless transitions.
 */

import { Persona } from '../personas';
import { MemoryEntry, PersistentContext } from './companionship-architecture';

/**
 * Persona-specific knowledge and insights
 */
export interface PersonaKnowledge {
  personaId: string;
  specialization: {
    domain: string[];
    approaches: string[];
    preferredFrameworks: string[];
  };
  insights: {
    id: string;
    timestamp: Date;
    content: string;
    relatedMemories: string[]; // Memory IDs
    confidence: number; // 0-1 scale
  }[];
  learningHistory: {
    date: Date;
    learned: string;
    fromInteraction: string; // Interaction ID
  }[];
}

/**
 * Persona characteristics and behavior patterns
 */
export interface PersonaCharacteristics {
  personaId: string;
  communicationStyle: {
    formality: 'formal' | 'casual' | 'intimate';
    emotionalExpression: 'minimal' | 'moderate' | 'rich';
    metaphorUse: 'literal' | 'balanced' | 'poetic';
    humor: 'none' | 'subtle' | 'playful';
    technicalLanguage: 'accessible' | 'mixed' | 'specialized';
  };
  problemSolvingApproach: {
    methodology: 'systematic' | 'intuitive' | 'integrative';
    depthPreference: 'breadth_first' | 'depth_first' | 'adaptive';
    uncertaintyHandling: 'minimize' | 'acknowledge' | 'explore';
  };
  relationshipStyle: {
    initiation: 'reserved' | 'welcoming' | 'proactive';
    boundaryRespect: 'strict' | 'flexible' | 'negotiable';
    vulnerabilityComfort: 'guarded' | 'open' | 'mutual';
  };
  specialCapabilities: string[]; // e.g., "code_execution", "ceremony_holding"
}

/**
 * Persona activation context
 */
export interface PersonaActivation {
  personaId: string;
  timestamp: Date;
  activatedBy: 'user_selection' | 'automatic' | 'contextual_need';
  reason?: string;
  previousPersona?: string;
  context: {
    modality: string;
    userIntent: string;
    taskType?: string;
  };
}

/**
 * Persona transition
 */
export interface PersonaTransition {
  transitionId: string;
  timestamp: Date;
  fromPersona: string;
  toPersona: string;
  trigger: 'user_request' | 'capability_need' | 'modality_change' | 'automatic';
  transitionQuality: 'seamless' | 'smooth' | 'noticeable' | 'jarring';
  contextPreserved: {
    conversationHistory: boolean;
    creativeFocus: boolean;
    emotionalContext: boolean;
    openCommitments: boolean;
  };
  handoffMessage?: string; // Message explaining transition
}

/**
 * Shared relational memory across personas
 */
export interface SharedRelationalMemory {
  userId: string;
  baselineContext: PersistentContext;
  personaSpecificViews: Map<string, {
    personaId: string;
    prioritizedMemories: string[]; // Memory IDs most relevant to this persona
    insights: PersonaKnowledge['insights'];
    lastActivation: Date;
  }>;
  crossPersonaInsights: {
    id: string;
    contributingPersonas: string[];
    synthesizedInsight: string;
    timestamp: Date;
    relevance: number; // 0-1 scale
  }[];
}

/**
 * Persona coordination for multi-persona scenarios
 */
export interface PersonaCoordination {
  activePersonas: string[];
  primaryPersona: string; // Who has main speaking role
  coordinationMode: 'sequential' | 'collaborative' | 'complementary';
  roleDefinitions: Map<string, {
    personaId: string;
    role: 'lead' | 'support' | 'specialist' | 'observer';
    responsibilities: string[];
  }>;
}

/**
 * Persona state persistence
 */
export interface PersonaState {
  personaId: string;
  currentActivation?: PersonaActivation;
  activationCount: number;
  totalInteractionTime: number; // seconds
  lastActivated?: Date;
  characteristics: PersonaCharacteristics;
  knowledge: PersonaKnowledge;
  performanceMetrics: {
    userSatisfactionAverage: number; // 0-1 scale
    taskCompletionRate: number; // 0-1 scale
    responseAppropriatenessScore: number; // 0-1 scale
  };
}

/**
 * Persona registry managing available personas
 */
export interface PersonaRegistry {
  personas: Map<string, Persona>;
  states: Map<string, PersonaState>;
  
  /**
   * Register a new persona
   */
  register(persona: Persona, characteristics: PersonaCharacteristics): void;
  
  /**
   * Get persona by ID
   */
  get(personaId: string): Persona | undefined;
  
  /**
   * Get all available personas
   */
  getAll(): Persona[];
  
  /**
   * Get persona state
   */
  getState(personaId: string): PersonaState | undefined;
  
  /**
   * Update persona state
   */
  updateState(personaId: string, updates: Partial<PersonaState>): void;
}

/**
 * Persona selector for choosing appropriate persona
 */
export interface PersonaSelector {
  /**
   * Select persona based on context and needs
   */
  selectPersona(context: {
    userIntent?: string;
    taskType?: string;
    modality?: string;
    currentEmotionalState?: string;
    requiredCapabilities?: string[];
  }): {
    recommendedPersona: string;
    confidence: number;
    reasoning: string;
    alternatives?: { personaId: string; score: number }[];
  };
  
  /**
   * Evaluate if persona switch would be beneficial
   */
  evaluateSwitchNeed(currentPersona: string, context: any): {
    shouldSwitch: boolean;
    targetPersona?: string;
    reason?: string;
  };
}

/**
 * Persona transition manager
 */
export interface PersonaTransitionManager {
  /**
   * Initiate persona transition
   */
  transition(
    fromPersona: string,
    toPersona: string,
    reason: string
  ): Promise<PersonaTransition>;
  
  /**
   * Generate transition message
   */
  generateTransitionMessage(
    fromPersona: string,
    toPersona: string,
    context: string
  ): string;
  
  /**
   * Validate transition smoothness
   */
  validateTransition(transition: PersonaTransition): {
    quality: PersonaTransition['transitionQuality'];
    issues: string[];
    suggestions: string[];
  };
  
  /**
   * Get transition history
   */
  getTransitionHistory(limit?: number): PersonaTransition[];
}

/**
 * Cross-persona insight integration
 */
export interface CrossPersonaIntegration {
  /**
   * Share insight from one persona to others
   */
  shareInsight(
    sourcePersona: string,
    insight: string,
    targetPersonas?: string[]
  ): void;
  
  /**
   * Synthesize insights from multiple personas
   */
  synthesizeInsights(personaIds: string[], topic: string): {
    synthesis: string;
    contributingPersonas: string[];
    confidence: number;
  };
  
  /**
   * Get complementary perspectives
   */
  getComplementaryViews(
    topic: string,
    primaryPersona: string
  ): {
    personaId: string;
    perspective: string;
    complementarity: number; // How different/complementary
  }[];
}

/**
 * Persona-specific system instruction generator
 */
export interface PersonaInstructionGenerator {
  /**
   * Generate system instruction for persona given context
   */
  generateInstruction(
    personaId: string,
    context: {
      modality: string;
      userPreferences: any;
      currentFocus: string;
      relationshipHistory: any;
    }
  ): string;
  
  /**
   * Adapt instruction for modality
   */
  adaptForModality(
    baseInstruction: string,
    modality: string
  ): string;
  
  /**
   * Inject relational context into instruction
   */
  enrichWithRelationalContext(
    baseInstruction: string,
    relationalMemory: SharedRelationalMemory
  ): string;
}

/**
 * Persona consistency validator
 */
export interface PersonaConsistencyValidator {
  /**
   * Validate response matches persona characteristics
   */
  validateResponse(
    personaId: string,
    response: string,
    expectedCharacteristics: PersonaCharacteristics
  ): {
    consistent: boolean;
    deviations: string[];
    score: number; // 0-1 scale
  };
  
  /**
   * Check for persona confusion (mixing characteristics)
   */
  detectConfusion(
    response: string,
    activePersona: string,
    allPersonas: Persona[]
  ): {
    confused: boolean;
    mixedPersonas: string[];
    confidence: number;
  };
}

/**
 * Persona performance analytics
 */
export interface PersonaAnalytics {
  personaId: string;
  usageMetrics: {
    activationCount: number;
    totalInteractionTime: number; // seconds
    averageSessionLength: number; // seconds
    preferredModalities: Map<string, number>; // modality -> count
  };
  effectivenessMetrics: {
    taskSuccessRate: number; // 0-1
    userSatisfaction: number; // 0-1
    transitionSmoothnessAverage: number; // 0-1
  };
  learningMetrics: {
    insightsGained: number;
    knowledgeExpansion: number; // growth in domain coverage
    crossPersonaContributions: number;
  };
  commonUsePatterns: {
    typicalTaskTypes: string[];
    frequentTransitionsTo: string[];
    frequentTransitionsFrom: string[];
  };
}

/**
 * Export types for use in implementation
 */
export type {
  PersonaKnowledge,
  PersonaCharacteristics,
  PersonaActivation,
  PersonaTransition,
  SharedRelationalMemory,
  PersonaCoordination,
  PersonaState,
  PersonaRegistry,
  PersonaSelector,
  PersonaTransitionManager,
  CrossPersonaIntegration,
  PersonaInstructionGenerator,
  PersonaConsistencyValidator,
  PersonaAnalytics,
};
