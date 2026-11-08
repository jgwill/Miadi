/**
 * Cross-Attention Narrative Memory - Type Definitions
 *
 * TypeScript interfaces for the Global Reference Cross-Attention (GRCA)
 * narrative memory system. Enables story-consistent generation where each
 * new narrative beat attends to a bank of prior scene embeddings through
 * cross-attention, preserving character, style, and thematic continuity.
 */

// ============================================================================
// Core Types
// ============================================================================

/**
 * A global embedding representing an entire scene/panel/beat compressed
 * into a single vector. Analogous to CLIP global embeddings in GRCA.
 */
export interface SceneEmbedding {
  /** Unique embedding identifier */
  id: string;

  /** The scene or beat this embedding represents */
  sceneId: string;

  /** Timestamp when the embedding was created */
  timestamp: string;

  /** Scene-level semantic summary (who, what, where, mood) */
  semanticSummary: string;

  /** Characters present in this scene */
  characters: string[];

  /** Emotional tone (e.g., "tense", "triumphant", "reflective") */
  emotionalTone: string;

  /** Narrative act (1=Setup, 2=Confrontation, 3=Resolution) */
  act: 1 | 2 | 3;

  /** Optional: Thematic motifs captured */
  motifs?: string[];

  /** Optional: Style descriptors (palette, composition) */
  styleDescriptors?: string[];
}

/**
 * The cross-attention weight schedule controls how strongly prior
 * scene context influences the current generation step.
 * Mirrors GRCA's linearly increasing λ schedule.
 */
export interface AttentionSchedule {
  /** Schedule type: linear (GRCA default), stepped, or custom */
  type: 'linear' | 'stepped' | 'custom';

  /** Starting weight (0-1). Lower = more text-faithful early on */
  initialWeight: number;

  /** Final weight (0-1). Higher = more visual/narrative consistency later */
  finalWeight: number;

  /** Number of steps in the schedule */
  steps: number;

  /** Optional: Custom weight values per step (for 'custom' type) */
  customWeights?: number[];
}

/**
 * A reference memory bank holding all prior scene embeddings.
 * Acts as the "story spine" that GRCA queries attend to.
 */
export interface NarrativeMemoryBank {
  /** Unique bank identifier (typically per story/session) */
  id: string;

  /** Human-readable story or session name */
  name: string;

  /** All scene embeddings in chronological order */
  embeddings: SceneEmbedding[];

  /** Current attention schedule configuration */
  schedule: AttentionSchedule;

  /** Maximum number of embeddings to retain (sliding window) */
  maxCapacity: number;

  /** Created timestamp */
  createdAt: string;

  /** Last updated timestamp */
  updatedAt: string;
}

// ============================================================================
// Cross-Attention Query Types
// ============================================================================

/**
 * A cross-attention query: the current generation step's "question"
 * to the memory bank. Contains the text prompt (script beat) and
 * optional constraints.
 */
export interface CrossAttentionQuery {
  /** The current text prompt / script beat / scene description */
  textPrompt: string;

  /** Which memory bank to attend to */
  memoryBankId: string;

  /** Current step in the generation sequence */
  currentStep: number;

  /** Optional: Filter embeddings by character presence */
  characterFilter?: string[];

  /** Optional: Filter by act */
  actFilter?: (1 | 2 | 3)[];

  /** Optional: Override attention weight for this query */
  weightOverride?: number;
}

/**
 * Result of a cross-attention computation: which prior scenes
 * most influenced the current generation, and with what weights.
 */
export interface CrossAttentionResult {
  /** The query that produced this result */
  queryId: string;

  /** Effective attention weight (λ) used for this step */
  effectiveWeight: number;

  /** Per-embedding attention scores (how much each prior scene influenced) */
  attentionScores: AttentionScore[];

  /** The blended context: a narrative summary combining text + memory */
  blendedContext: string;

  /** Coherence score with the overall story arc (0-1) */
  coherenceScore: number;

  /** Timestamp of computation */
  computedAt: string;
}

/**
 * Individual attention score for one prior scene embedding.
 */
export interface AttentionScore {
  /** The scene embedding this score refers to */
  embeddingId: string;

  /** Attention weight assigned to this embedding (0-1, sums to 1) */
  score: number;

  /** Why this embedding scored high/low */
  reason: string;
}

// ============================================================================
// Three-Perspective Cross-Attention Types
// ============================================================================

/**
 * The perspective a cross-attention reading comes from (jgwill/Miadi#676).
 * Each perspective interprets the attention differently.
 */
export type CrossAttentionPerspective = 'engineer' | 'ceremony' | 'story_engine';

/**
 * Three-perspective cross-attention analysis of a narrative beat.
 */
export interface ThreePerspectiveCrossAttention {
  /** Engineer perspective: structural dependencies and data flow */
  engineer: PerspectiveAttentionView;

  /** Ceremony perspective: relational threads and connections */
  ceremony: PerspectiveAttentionView;

  /** Story Engine perspective: narrative arcs and thematic resonance */
  storyEngine: PerspectiveAttentionView;

  /** Which perspective's attention view should lead */
  leadPerspective: CrossAttentionPerspective;

  /** Overall cross-perspective coherence (0-1) */
  coherenceScore: number;
}

/**
 * A single perspective's view of the cross-attention results.
 */
export interface PerspectiveAttentionView {
  /** Perspective identifier */
  perspectiveType: CrossAttentionPerspective;

  /** What this perspective sees as the key reference scenes */
  keyReferences: string[];

  /** Interpretation of the attention pattern */
  interpretation: string;

  /** Confidence in this interpretation (0-1) */
  confidence: number;

  /** Suggested next narrative actions from this perspective */
  suggestedActions: string[];
}

/** @deprecated use CrossAttentionPerspective */
export type CrossAttentionUniverse = CrossAttentionPerspective;
/** @deprecated use ThreePerspectiveCrossAttention */
export type ThreeUniverseCrossAttention = ThreePerspectiveCrossAttention;
/** @deprecated use PerspectiveAttentionView */
export type UniverseAttentionView = PerspectiveAttentionView;

// ============================================================================
// API Types
// ============================================================================

export interface CreateMemoryBankRequest {
  /** Name for the new memory bank */
  name: string;

  /** Optional: Initial attention schedule (defaults to linear 0.1→0.9) */
  schedule?: Partial<AttentionSchedule>;

  /** Optional: Max capacity (default 100) */
  maxCapacity?: number;
}

export interface CreateMemoryBankResponse {
  success: boolean;
  memoryBank?: NarrativeMemoryBank;
  error?: string;
}

export interface AddEmbeddingRequest {
  /** Memory bank to add to */
  memoryBankId: string;

  /** Scene description to embed */
  sceneDescription: string;

  /** Characters in the scene */
  characters: string[];

  /** Emotional tone */
  emotionalTone: string;

  /** Act number */
  act: 1 | 2 | 3;

  /** Optional motifs */
  motifs?: string[];
}

export interface AddEmbeddingResponse {
  success: boolean;
  embedding?: SceneEmbedding;
  bankSize?: number;
  error?: string;
}

export interface QueryAttentionRequest {
  /** Text prompt for the current beat */
  textPrompt: string;

  /** Memory bank to query */
  memoryBankId: string;

  /** Current generation step */
  currentStep: number;

  /** Optional character filter */
  characterFilter?: string[];

  /** Whether to include three-perspective analysis */
  includeThreePerspective?: boolean;

  /** @deprecated accepted alias of includeThreePerspective */
  includeThreeUniverse?: boolean;
}

export interface QueryAttentionResponse {
  success: boolean;
  result?: CrossAttentionResult;
  threePerspective?: ThreePerspectiveCrossAttention;
  error?: string;
}

// ============================================================================
// Redis Key Patterns
// ============================================================================

/**
 * Redis key patterns for cross-attention narrative memory:
 *
 * CrossAttention.Bank.{bankId}              - Memory bank metadata
 * CrossAttention.Bank.{bankId}.embeddings   - Ordered list of embedding IDs
 * CrossAttention.Embedding.{embeddingId}    - Individual scene embedding
 * CrossAttention.Query.{queryId}            - Query result cache
 * CrossAttention.Session.{sessionId}.bank   - Session-to-bank mapping
 */
export const CROSS_ATTENTION_KEY_PATTERNS = {
  bank: (bankId: string) => `CrossAttention.Bank.${bankId}`,
  bankEmbeddings: (bankId: string) => `CrossAttention.Bank.${bankId}.embeddings`,
  embedding: (embeddingId: string) => `CrossAttention.Embedding.${embeddingId}`,
  queryCache: (queryId: string) => `CrossAttention.Query.${queryId}`,
  sessionBank: (sessionId: string) => `CrossAttention.Session.${sessionId}.bank`,
} as const;
