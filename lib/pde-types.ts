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

export interface ThreePerspectiveAnalysis {
  engineer: string
  ceremony: string
  storyEngine: string
  coherenceScore: number
}

export interface StructuralValidation {
  timestamp: string
  reactiveScore: number
  reactivePatterns: string[]
  reframingSuggestions: string[]
  threePerspectiveAnalysis?: ThreePerspectiveAnalysis
  /** @deprecated written before jgwill/Miadi#676; read through normalizeStructuralValidation */
  threeUniverseAnalysis?: ThreePerspectiveAnalysis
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

/**
 * Validations stored before jgwill/Miadi#676 carry `threeUniverseAnalysis`.
 * Readers accept both keys; writers store `threePerspectiveAnalysis` only.
 */
export function normalizeStructuralValidation<T extends StructuralValidation | null | undefined>(validation: T): T {
  if (!validation || typeof validation !== "object") return validation
  const { threeUniverseAnalysis, ...rest } = validation as StructuralValidation
  const threePerspectiveAnalysis = rest.threePerspectiveAnalysis ?? threeUniverseAnalysis
  return (threePerspectiveAnalysis ? { ...rest, threePerspectiveAnalysis } : rest) as T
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
  // Compaction checkpoint (mia-code rispecs/miaco/epistemological-compaction/04, S5)
  description?: string // the latest checkpoint's abstract, plus the leaves memory settled
  checkpoints?: MilestoneCheckpoint[] // oldest first
  leaves?: Record<string, MilestoneLeafEntry> // keyed by leaf ref ("open[2]", "next_action")
  ceremonyId?: string // where turns land
  circleId?: string
  turns?: { posted: number; unposted: number }
}

// ---------------------------------------------------------------------------
// Compaction handoff — what `miaco compact handoff --json` gives a milestone
// (mia-code rispecs/miaco/epistemological-compaction/04, S3 and S4)
// ---------------------------------------------------------------------------

/** One source memory found for an item, as `miaco memory resolve` builds it. */
export interface MemoryItemSource {
  wheel_id: string
  wheel_kind?: string
  speaker?: string
  speaker_name?: string
  [key: string]: unknown
}

/** One question, answer or verdict from a step where memory is questioned (MQ1 to MQ8). */
export interface CircleTurn {
  schema?: "miaco.circle-turn/1"
  id: string
  exchange: string
  step: string
  role: "question" | "answer" | "verdict"
  ts: string
  speaker: { id: string; kind: "person" | "agent" | "wheel"; name?: string }
  said: string
  story: "verbatim" | "retold" | "experience" | "system"
  spoken_in: "terminal" | "circle" | "phone-capture" | "notebook"
  relayed_from: string | null
  pde_id?: string | null
  root_pde_id?: string | null
  checkpoint?: string | null
  ref?: string | null
  sources?: MemoryItemSource[]
}

export type CompactionVerdictStatus = "pass" | "repair" | "unscored" | "unvalidated"

export interface MilestoneCheckpoint {
  id: string
  address?: string
  commit?: string
  version: number
  supersedes: string | null
  schema?: string
  root_pde_id?: string
  boundary?: { kind: string; evidence?: string[] }
  verdict?: { status: CompactionVerdictStatus; kept?: number; n?: number }
  abstract?: string
  circle?: { ceremony?: string; circle?: string }
  delta?: { removed?: Array<{ id: string; why?: string }> }
  attachedAt?: string
}

export type LeafBecomes = "settled" | "confirm" | "issue"

export interface CompactionLeaf {
  ref: string
  what: string
  owner?: string
  memory?: { status: "answered" | "inferred" | "open" | "unasked"; sources?: MemoryItemSource[] }
  becomes: LeafBecomes
}

export interface CompactionHandoff {
  schema: "miaco.compaction-handoff/1"
  checkpoint: MilestoneCheckpoint
  leaves: CompactionLeaf[]
  turns: CircleTurn[]
}

/** A leaf as the chain keeps it across checkpoint versions. */
export interface MilestoneLeafEntry {
  leaf: CompactionLeaf
  status: "active" | "settled" | "removed"
  checkpointId: string // the latest checkpoint that carried the leaf
  changedIn?: string // the checkpoint that settled or removed it
  why?: string
  issueNumber?: number
  childPdeId?: string
}

/** A turn record kept by turn id, with the beat id once posted. */
export interface StoredCircleTurn {
  turn: CircleTurn
  beatId?: string
  postedAt?: string
  unposted?: string // why the last attempt to post it did not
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
  // Optional provenance fields — populated by the filesystem store (lib/pde/fs-store.ts)
  source?: PdeSource
  folderPath?: string // absolute folder of this PDE
  root?: string // absolute .pde root it was found under
  episode?: string | null // chronicle episode folder name when root is under MIADI_CHRONICLE_ROOT, else null
  engine?: string
  model?: string
  promptExcerpt?: string // first 160 chars of prompt, single line
  parentPdeId?: string | null
  sessionId?: string | null
  childKind?: string | null // meta.child_kind when present
  workspace?: string | null // stc-workspaces id, or "miadi-chronicle" for episode roots
  branch?: string | null // branch of the linked git worktree it was found in; null in a main checkout, an episode, or a detached worktree
  worktree?: string | null // path of that linked git worktree; null when it was not found in one
  steerCount?: number // steers/*.md files in the folder
}

// ---------------------------------------------------------------------------
// PDE source + API response shapes (fs + redis merge) — jgwill/Miadi
// ---------------------------------------------------------------------------

export type PdeSource = "fs" | "redis"

export interface PdeWorkspaceRef {
  id: string // stc-workspaces id (e.g. "miadisabelle-workspace"), or "miadi-chronicle" for episode roots
  label: string // human label
  path: string // the .pde root, or the chronicle root for "miadi-chronicle"
  count: number // decompositions found under it, from the full scan (not post-limit)
}

export interface PdeListResponse {
  items: PdeSummary[]
  count: number
  limit: number
  sessionId: string | null
  sources: { fs: number; redis: number }
  roots: string[]
  workspaces: PdeWorkspaceRef[] // always the full roster, regardless of the filter
  workspace: string | null // the filter that was applied
}

export interface PdeArtifactRef {
  name: string
  path: string
  kind: string
  size_bytes: number
}

/**
 * One `steers/<YYMMDDHHMMSS>.md` artifact written by `miaco steer` — a
 * non-interactive prompt sent into this PDE's engine session, and the answer.
 * Parsed by `lib/pde/steers.ts`; every field but `name`/`path` can be empty
 * when the file predates a header or was hand-edited.
 */
export interface PdeSteerRef {
  name: string // file basename, e.g. "260428155154.md"
  path: string // absolute path of the steer markdown
  ts: string // ISO timestamp from the file header, else derived from the name
  engine: string // "codex", "copilot", …
  model: string | null // "gpt-5.5" when the header carried one
  sessionId: string | null // the engine session the steer resumed
  prompt: string // what was sent
  response: string // what came back
  truncated: boolean // true when prompt or response was cut at STEER_MAX_BYTES
  size_bytes: number
}

export interface PdeDetailResponse extends Omit<PdeStoredEvent, "validation"> {
  validation: StructuralValidation | null
  source: PdeSource
  folderPath?: string
  root?: string
  episode?: string | null
  workspace?: string | null
  branch?: string | null // see PdeSummary.branch
  worktree?: string | null // see PdeSummary.worktree
  meta?: Record<string, unknown> // raw meta.json, untyped
  artifacts?: PdeArtifactRef[]
  steers?: PdeSteerRef[] // steers/*.md, oldest first
}
