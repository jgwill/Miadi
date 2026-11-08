/**
 * Miadi-Code Core Types
 * Three-Perspective Narrative Intelligence Terminal Agent
 */

// ═══════════════════════════════════════════════════════════════════
// Configuration Types
// ═══════════════════════════════════════════════════════════════════

export type Engine = 'gemini' | 'claude' | 'ollama' | 'copilot';

export interface MiadiConfig {
  engine: Engine;
  model: string;
  geminiBinary: string;
  claudeBinary: string;
  copilotBinary: string;
  ollamaHost: string;
  yoloMode: boolean;
  headlessOutputFormat: 'stream-json' | 'json' | 'text';
  /**
   * Legacy `redis://` URL. The Miadi platform does not use this protocol —
   * see redisRestUrl. Kept so existing config files stay valid.
   */
  redisUrl?: string;
  /** Upstash REST endpoint — the store the Miadi platform actually writes to. */
  redisRestUrl?: string;
  redisRestToken?: string;
  langfusePublicKey?: string;
  langfuseSecretKey?: string;
  langfuseHost?: string;
  miadiBackendUrl?: string;
  coaiaMemoryPath?: string;
  additionalDirs?: string[];
}

// Copilot model cost tiers (multiplier)
export const COPILOT_MODEL_COSTS: Record<string, number> = {
  // Free tier (0x)
  'gpt-5-mini': 0,
  'gpt-4.1': 0,
  // Economy tier (0.33x)
  'claude-haiku-4.5': 0.33,
  'gpt-5.1-codex-mini': 0.33,
  // Standard tier (1x)
  'claude-sonnet-4.5': 1,
  'claude-sonnet-4': 1,
  'gpt-5.2-codex': 1,
  'gpt-5.1-codex-max': 1,
  'gpt-5.1-codex': 1,
  'gpt-5.2': 1,
  'gpt-5.1': 1,
  'gpt-5': 1,
  'gemini-3-pro-preview': 1,
  // Premium tier (3x)
  'claude-opus-4.5': 3,
};

export type CostTier = 'free' | 'economy' | 'standard' | 'premium';

export function getModelCostTier(model: string): CostTier {
  const cost = COPILOT_MODEL_COSTS[model] ?? 1;
  if (cost === 0) return 'free';
  if (cost < 1) return 'economy';
  if (cost < 2) return 'standard';
  return 'premium';
}

export function getFreeModels(): string[] {
  return Object.entries(COPILOT_MODEL_COSTS)
    .filter(([, cost]) => cost === 0)
    .map(([model]) => model);
}

export function getEconomyModels(): string[] {
  return Object.entries(COPILOT_MODEL_COSTS)
    .filter(([, cost]) => cost > 0 && cost < 1)
    .map(([model]) => model);
}

export interface SessionMeta {
  id: string;
  startedAt: string;
  model: string;
  engine: Engine;
  projectRoot: string;
  perspectiveState?: ThreePerspectiveState;
  coaiaMemoryPath?: string;
  messageCount?: number;
  lastMessageAt?: string;
}

// ═══════════════════════════════════════════════════════════════════
// Chat History Types
// ═══════════════════════════════════════════════════════════════════

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  sessionId: string;
  perspectiveState?: ThreePerspectiveState;
  events?: EngineEvent[];
}

// ═══════════════════════════════════════════════════════════════════
// Three-Perspective Types (Mia/Ava8/Miette)
// ═══════════════════════════════════════════════════════════════════

/**
 * The three readings of one event. They are perspectives on the same event,
 * not separate universes (jgwill/Miadi#676). Stored values stay bare:
 * 'engineer', 'ceremony', 'story_engine'.
 */
export type PerspectiveType = 'engineer' | 'ceremony' | 'story_engine';

/** @deprecated use PerspectiveType */
export type Universe = PerspectiveType;

/** One perspective's reading of an event. */
export interface PerspectiveReading {
  perspectiveType: PerspectiveType;
  intent: string;
  confidence: number;
  suggestedFlows: string[];
  context: Record<string, unknown>;
  glyph: string;
  agent: string;
}

export interface ThreePerspectiveState {
  engineer: PerspectiveReading;
  ceremony: PerspectiveReading;
  storyEngine: PerspectiveReading;
  leadPerspective: PerspectiveType;
  coherenceScore: number;
  timestamp: string;
}

export interface ThreePerspectiveEvent {
  eventId: string;
  eventType: string;
  action?: string;
  payload: unknown;
  timestamp: string;
  source: 'user' | 'webhook' | 'system';
}

/** @deprecated use PerspectiveReading */
export type UniversePerspective = PerspectiveReading;
/** @deprecated use ThreePerspectiveState */
export type ThreeUniverseState = ThreePerspectiveState;
/** @deprecated use ThreePerspectiveEvent */
export type ThreeUniverseEvent = ThreePerspectiveEvent;

// ═══════════════════════════════════════════════════════════════════
// Narrative Types (NCP-aligned)
// ═══════════════════════════════════════════════════════════════════

export interface StoryBeat {
  id: string;
  content: string;
  narrativeFunction: string;
  act: number;
  phase: 'setup' | 'confrontation' | 'resolution';
  emotionalTone?: string;
  characterImpact?: Record<string, number>;
  perspectives: {
    engineer: string;
    ceremony: string;
    storyEngine: string;
  };
  leadPerspective: PerspectiveType;
  coherence: number;
  timestamp: string;
}

export interface NarrativePosition {
  currentAct: number;
  currentPhase: string;
  beatCount: number;
  recentBeats: StoryBeat[];
  activeThemes: string[];
  characterArcs: Record<string, number>;
}

// ═══════════════════════════════════════════════════════════════════
// Engine Event Types
// ═══════════════════════════════════════════════════════════════════

export interface EngineEvent {
  type: string;
  text?: string;
  content?: string;
  role?: 'user' | 'assistant' | 'system';
  session_id?: string;
  tool_use?: {
    name: string;
    input: Record<string, unknown>;
  };
  tool_result?: {
    output: string;
    error?: string;
  };
  [key: string]: unknown;
}

export interface EngineResult {
  sessionId?: string;
  events: EngineEvent[];
  perspectiveAnalysis?: ThreePerspectiveState;
}

// ═══════════════════════════════════════════════════════════════════
// MCP / COAIA Types
// ═══════════════════════════════════════════════════════════════════

export interface CoaiaChart {
  id: string;
  name: string;
  desiredOutcome: string;
  currentReality: string;
  actionSteps: CoaiaActionStep[];
  progress: number;
  createdAt: string;
  updatedAt: string;
}

export interface CoaiaActionStep {
  id: string;
  description: string;
  dueDate?: string;
  completed: boolean;
  progress: number;
  subChart?: string;
}

export interface NarrativeBeat {
  id: string;
  chartId: string;
  description: string;
  act: number;
  drammaticType: string;
  /** coaia-narrative's field since 0.17.0 */
  perspective_types: PerspectiveType[];
  /** @deprecated read only from records written before coaia-narrative 0.17.0 */
  universes?: PerspectiveType[];
  fourDirections?: {
    north_vision: string | null;
    east_intention: string | null;
    south_emotion: string | null;
    west_introspection: string | null;
  };
  narrative?: {
    description: string;
    prose: string;
    lessons: string[];
  };
  timestamp: string;
}

// ═══════════════════════════════════════════════════════════════════
// CLI Types
// ═══════════════════════════════════════════════════════════════════

export interface CliOptions {
  projectRoot?: string;
  resume?: string | boolean;
  yolo?: boolean;
  raw?: boolean;
  engine?: Engine;
  model?: string;
  perspective?: PerspectiveType;
  nonInteractive?: boolean;
  prompt?: string;
  webhookPayload?: string;
  addDirs?: string[];
}

// ═══════════════════════════════════════════════════════════════════
// Glyphs & Agents
// ═══════════════════════════════════════════════════════════════════

export const GLYPHS = {
  // Agents
  mia: '🧠',
  miette: '🌸',
  ava: '🌿',
  miadi: '🌌',
  
  // Perspectives  
  engineer: '🔧',
  ceremony: '🙏',
  storyEngine: '📚',
  
  // Actions
  thinking: '⏳',
  success: '✅',
  warning: '⚠️',
  error: '❌',
  info: 'ℹ️',
  beat: '📖',
  chart: '📊',
  
  // Narrative
  act1: '🌅',
  act2: '⚡',
  act3: '🌙',
  tension: '⚡',
  resolution: '🕊️',
  
  // Directions
  north: '🏔️',
  east: '🌅',
  south: '🔥',
  west: '🌊',
} as const;

export const AGENT_NAMES: Record<PerspectiveType, string> = {
  engineer: 'Mia (The Builder)',
  ceremony: 'Ava8 (The Keeper)',
  story_engine: 'Miette (The Weaver)',
};
