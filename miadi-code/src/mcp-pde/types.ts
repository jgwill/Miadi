/**
 * MCP-PDE Types v2 — Canonical types for LLM-driven Prompt Decomposition Engine
 * 
 * Lineage: IAIP/lib/pde/types.ts → mcp-pde/src/types.ts → miadi-code/src/mcp-pde/types.ts
 * Reusable across MCP server, CLI, and UI contexts.
 */

// ============================================================================
// Core DecompositionResult Schema
// ============================================================================

export interface DecompositionOptions {
  extractImplicit: boolean;
  mapDependencies: boolean;
}

export const DEFAULT_OPTIONS: DecompositionOptions = {
  extractImplicit: true,
  mapDependencies: true,
};

export interface DecompositionResult {
  primary: PrimaryIntent;
  secondary: SecondaryIntent[];
  context: ContextRequirements;
  outputs: ExpectedOutputs;
  directions: DirectionMap;
  actionStack: ActionItem[];
  ambiguities: AmbiguityFlag[];
}

export interface PrimaryIntent {
  action: string;
  target: string;
  urgency: Urgency;
  confidence: number;
}

export type Urgency = "immediate" | "session" | "persistent";

export interface SecondaryIntent {
  action: string;
  target: string;
  implicit: boolean;
  dependency: string | null;
  confidence: number;
}

export interface ContextRequirements {
  files_needed: string[];
  tools_required: string[];
  assumptions: string[];
}

export interface ExpectedOutputs {
  artifacts: string[];
  updates: string[];
  communications: string[];
}

export type Direction = "east" | "south" | "west" | "north";

export interface DirectionItem {
  text: string;
  confidence: number;
  implicit: boolean;
}

export type DirectionMap = Record<Direction, DirectionItem[]>;

export interface ActionItem {
  text: string;
  direction: Direction;
  dependency: string | null;
  completed?: boolean;
}

export interface AmbiguityFlag {
  text: string;
  suggestion: string;
}

// ============================================================================
// Direction Metadata
// ============================================================================

export interface DirectionMeta {
  name: string;
  desc: string;
  emoji: string;
  color: string;
}

export const DIRECTION_META: Record<Direction, DirectionMeta> = {
  east: { name: "VISION", desc: "What is being asked?", emoji: "🌅", color: "#f59e0b" },
  south: { name: "ANALYSIS", desc: "What needs to be learned?", emoji: "🔥", color: "#ef4444" },
  west: { name: "VALIDATION", desc: "What needs reflection?", emoji: "🌊", color: "#3b82f6" },
  north: { name: "ACTION", desc: "What executes the cycle?", emoji: "❄️", color: "#10b981" },
};

export const DIRECTIONS: Direction[] = ["east", "south", "west", "north"];

// ============================================================================
// Storage Types
// ============================================================================

export interface StoredDecomposition {
  id: string;
  timestamp: string;
  prompt: string;
  result: DecompositionResult;
  options: DecompositionOptions;
  markdownPath?: string;
}

// ============================================================================
// MCP Tool Input Types
// ============================================================================

export interface DecomposeInput {
  prompt: string;
  options?: Partial<DecompositionOptions>;
  workdir?: string;
}

export interface ParseResponseInput {
  llm_response: string;
  original_prompt: string;
  workdir?: string;
  options?: Partial<DecompositionOptions>;
  /** Send to Miadi webhook after storage. Default: true when PDE_MIADI_WEBHOOK is set. */
  send_to_miadi?: boolean;
}

export interface GetDecompositionInput {
  id: string;
  workdir?: string;
}

export interface ListDecompositionsInput {
  workdir?: string;
  limit?: number;
}

export interface ExportMarkdownInput {
  id: string;
  workdir?: string;
}
