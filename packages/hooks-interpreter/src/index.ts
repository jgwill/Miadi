// Public barrel for @miadi/hooks-interpreter — the consumer side of the
// canonical hook taxonomy. See docs/observer-interpreter-role.md in
// @miadi/hooks-core for the role this package implements.

// Types
export {
  INTERPRETER_AGENTS,
  type InterpreterAgent,
  type InterpreterEvent,
  type MappingSource,
  type ReadReport,
  type SessionRead,
  type SkippedFile,
  type TimeSource
} from "./types";

// Reader
export {
  DEFAULT_SESSIONDATA_ROOT,
  FALLBACK_EVENT_MAP,
  PLAN_TOOL_NAMES,
  SYNTHETIC_LEDGER_STEMS,
  derivePlanProposals,
  parseSessionFileName,
  readSession,
  resolveSessionDir,
  type ReadSessionOptions
} from "./read";

// Projection
export {
  projectSession,
  toolTarget,
  type Correction,
  type Creation,
  type PlanProposal,
  type Prompt,
  type SessionProjection,
  type SessionState,
  type SessionStatus,
  type ToolRun
} from "./project";

// Aspects
export {
  ASPECT_WORD_LIMIT,
  countWords,
  emitAspects,
  render,
  validateAspect,
  type Aspect,
  type AspectValidation,
  type RiseFrame,
  type RiseLetter
} from "./aspects";

// Agent launch/output correlation
export {
  correlateAgents,
  parseFrontmatter,
  type AgentCorrelation,
  type AgentLaunch,
  type AgentOutput,
  type AgentPair,
  type AgentPairState
} from "./agents";

// Ceremony entry
export {
  CEREMONY_STORE_HINT,
  buildCeremonyEntry,
  interpreterVersion,
  type BuildCeremonyEntryOptions,
  type CeremonyEntry,
  type CeremonyRelation
} from "./ceremony";

// One-call convenience: read → project → aspects.
export { interpretSession, type Interpretation } from "./interpret";
