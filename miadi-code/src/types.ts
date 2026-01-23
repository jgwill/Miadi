/**
 * Miadi-Code Core Types
 * Three-Universe Narrative Intelligence Terminal Agent
 */

// ═══════════════════════════════════════════════════════════════════
// Configuration Types
// ═══════════════════════════════════════════════════════════════════

export type Engine = 'gemini' | 'claude' | 'ollama';

export interface MiadiConfig {
  engine: Engine;
  model: string;
  geminiBinary: string;
  claudeBinary: string;
  ollamaHost: string;
  yoloMode: boolean;
  headlessOutputFormat: 'stream-json' | 'json' | 'text';
  redisUrl?: string;
  langfusePublicKey?: string;
  langfuseSecretKey?: string;
  langfuseHost?: string;
  miadiBackendUrl?: string;
  coaiaMemoryPath?: string;
}

export interface SessionMeta {
  id: string;
  startedAt: string;
  model: string;
  engine: Engine;
  projectRoot: string;
  universeState?: ThreeUniverseState;
}

// ═══════════════════════════════════════════════════════════════════
// Three-Universe Types (Mia/Ava8/Miette)
// ═══════════════════════════════════════════════════════════════════

export type Universe = 'engineer' | 'ceremony' | 'story_engine';

export interface UniversePerspective {
  universe: Universe;
  intent: string;
  confidence: number;
  suggestedFlows: string[];
  context: Record<string, unknown>;
  glyph: string;
  agent: string;
}

export interface ThreeUniverseState {
  engineer: UniversePerspective;
  ceremony: UniversePerspective;
  storyEngine: UniversePerspective;
  leadUniverse: Universe;
  coherenceScore: number;
  timestamp: string;
}

export interface ThreeUniverseEvent {
  eventId: string;
  eventType: string;
  action?: string;
  payload: unknown;
  timestamp: string;
  source: 'user' | 'webhook' | 'system';
}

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
  leadUniverse: Universe;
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
  universeAnalysis?: ThreeUniverseState;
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
  universes: Universe[];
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
  universe?: Universe;
  nonInteractive?: boolean;
  prompt?: string;
  webhookPayload?: string;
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
  
  // Universes  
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

export const AGENT_NAMES: Record<Universe, string> = {
  engineer: 'Mia (The Builder)',
  ceremony: 'Ava8 (The Keeper)',
  story_engine: 'Miette (The Weaver)',
};
