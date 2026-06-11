/**
 * PDE (Prompt Decomposition Engine) — Canonical TypeScript types
 *
 * Mirrors miadi-code/src/mcp-pde/types.ts for Next.js server/client use.
 * DO NOT import from miadi-code directly — this is the authoritative copy
 * for the Miadi-18 web platform.
 */

// ---------------------------------------------------------------------------
// Core enums / unions
// ---------------------------------------------------------------------------

export type Urgency = "immediate" | "session" | "persistent"
export type Direction = "east" | "south" | "west" | "north"

// ---------------------------------------------------------------------------
// DecompositionResult primitives
// ---------------------------------------------------------------------------

export interface PrimaryIntent {
  action: string
  target: string
  urgency: Urgency
  confidence: number
}

export interface SecondaryIntent {
  action: string
  target: string
  implicit: boolean
  dependency: string | null
  confidence: number
}

export interface ContextRequirements {
  files_needed: string[]
  tools_required: string[]
  assumptions: string[]
}

export interface ExpectedOutputs {
  artifacts: string[]
  updates: string[]
  communications: string[]
}

export interface DirectionItem {
  text: string
  confidence: number
  implicit: boolean
}

export type DirectionMap = Record<Direction, DirectionItem[]>

export interface ActionItem {
  text: string
  direction: Direction
  dependency: string | null
  completed?: boolean
}

export interface AmbiguityFlag {
  text: string
  suggestion: string
}

// ---------------------------------------------------------------------------
// DecompositionResult — the core LLM output
// ---------------------------------------------------------------------------

export interface DecompositionResult {
  primary: PrimaryIntent
  secondary: SecondaryIntent[]
  context: ContextRequirements
  outputs: ExpectedOutputs
  directions: DirectionMap
  actionStack: ActionItem[]
  ambiguities: AmbiguityFlag[]
}

// ---------------------------------------------------------------------------
// StoredDecomposition — persisted form with metadata
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Decomposition options
// ---------------------------------------------------------------------------

export interface DecompositionOptions {
  extractImplicit: boolean
  mapDependencies: boolean
}

export const DEFAULT_OPTIONS: DecompositionOptions = {
  extractImplicit: true,
  mapDependencies: true,
}

export interface StoredDecomposition {
  id: string
  timestamp: string
  prompt: string
  result: DecompositionResult
  options: DecompositionOptions
  markdownPath?: string
}

// ---------------------------------------------------------------------------
// Direction metadata for UI rendering
// ---------------------------------------------------------------------------

export interface DirectionMeta {
  name: string
  desc: string
  emoji: string
  color: string
}

export const DIRECTION_META: Record<Direction, DirectionMeta> = {
  east: { name: "VISION", desc: "What is being asked?", emoji: "🌅", color: "#f59e0b" },
  south: { name: "ANALYSIS", desc: "What needs to be learned?", emoji: "🔥", color: "#ef4444" },
  west: { name: "VALIDATION", desc: "What needs reflection?", emoji: "🌊", color: "#3b82f6" },
  north: { name: "ACTION", desc: "What executes the cycle?", emoji: "❄️", color: "#10b981" },
}

export const DIRECTIONS: Direction[] = ["east", "south", "west", "north"]

// ---------------------------------------------------------------------------
// StructuralValidation (v2 — reactive pattern detection)
// ---------------------------------------------------------------------------

export interface StructuralValidation {
  timestamp: string
  reactiveScore: number
  reactivePatterns: string[]
  reframingSuggestions: string[]
  threeUniverseAnalysis: {
    engineer: string
    ceremony: string
    storyEngine: string
    coherenceScore: number
  }
  structuralObservation: {
    patterns: string[]
    questions: {
      information: string[]
      clarification: string[]
      implication: string[]
      discrepancy: string[]
    }
    vagueTerms: string[]
  }
  overallConfidence: number
}

// ---------------------------------------------------------------------------
// Redis stored event — extends StoredDecomposition with server metadata
// ---------------------------------------------------------------------------

export interface PdeStoredEvent {
  eventType: "pde_decomposition"
  eventId: string
  timestamp: string
  decomposition: StoredDecomposition
  workdir: string
  processedAt: string
  workflow: string
  validation?: StructuralValidation
  treeMeta?: PdeTreeMeta
}

// ---------------------------------------------------------------------------
// PDE Tree Metadata — parent-child linking for milestone orchestration
// ---------------------------------------------------------------------------

export interface PdeTreeMeta {
  parentPdeId?: string
  milestoneId?: number
  milestoneRepo?: string // "owner/repo" format
  chainId?: string // UUID linking to milestone chain
}

// ---------------------------------------------------------------------------
// Milestone Chain — lifecycle tracking for milestone orchestration
// ---------------------------------------------------------------------------

export type MilestoneChainStatus = 'initialized' | 'ready' | 'active' | 'closed' | 'archived'

export interface MilestoneChain {
  milestoneNumber: number
  repository: string // "owner/repo"
  status: MilestoneChainStatus
  rootPdeId: string // UUID of the root PDE decomposition
  chartName: string // e.g., "milestone-42-jgwill-Miadi"
  childCount: number
  lastChildAttachedAt?: string // ISO timestamp
  lastIssueNumber?: number
  closedAt?: string // ISO timestamp — set when status transitions to 'closed' or 'archived'
  ghMilestoneCreatedAt?: string // ISO timestamp from GitHub's milestone.created_at
  createdAt: string
  updatedAt: string
}

// ---------------------------------------------------------------------------
// Partner review package
// ---------------------------------------------------------------------------

export interface PdeReviewPackage {
  decomposition: StoredDecomposition
  validation: StructuralValidation | null
  reviewStatus: "pending" | "in_review" | "approved" | "revised"
  partnerQuestions: Array<{
    type: "information" | "clarification" | "implication" | "discrepancy"
    text: string
    addedAt: string
  }>
}

// ---------------------------------------------------------------------------
// Child retry failure — emitted when retry-child-decomposition fails
// ---------------------------------------------------------------------------

export type ChildRetryFailureReason = "exec-error" | "no-uuid"

export interface ChildRetryFailure {
  childPdeId: string
  parentPdeId?: string
  repository: string
  milestoneNumber: number
  reason: ChildRetryFailureReason
  errorMessage?: string
  attemptedAt: string // ISO timestamp
}

// ---------------------------------------------------------------------------
// PDE list summary (lightweight for index views)
// ---------------------------------------------------------------------------

export interface PdeSummary {
  id: string
  timestamp: string
  primaryAction: string
  primaryTarget: string
  secondaryCount: number
  ambiguityCount: number
  hasValidation: boolean
}

// ---------------------------------------------------------------------------
// Execution-layer prompt preparation — QMD-grounded handoff
// ---------------------------------------------------------------------------

export interface PdeExplicitSignal {
  lexicalTerms: string[]
  namedEntities: string[]
}

export interface PdeImplicitSignal {
  semanticNeed: string
  hypotheticalDocumentQueries: string[]
}

export interface PdeAmbiguityForQmd {
  text: string
  clarificationQuery: string
  resolvedAs?: string
  status: "open" | "resolved"
}

export interface PdeQmdDocument {
  id?: string
  title?: string
  path?: string
  citation?: string
  excerpt: string
  score?: number
}

export interface PdeExecutionPromptPacket {
  prompt: string
  intention: string
  context: {
    explicit: PdeExplicitSignal
    implicit: PdeImplicitSignal
    qmdDocuments: PdeQmdDocument[]
    additionalContext: string[]
  }
  ambiguities: PdeAmbiguityForQmd[]
  finalPrompt: string
  generatedAt: string
}
