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
  SIDE_LEDGER_STEMS,
  SYNTHETIC_LEDGER_STEMS,
  derivePlanProposals,
  parseSessionFileName,
  readSession,
  resolveSessionDir,
  type ReadSessionOptions
} from "./read";

// Memory: what an agent memorized, in one session and across the capture root (0.9.0)
export {
  claudeMemoryProject,
  memoryFromFileWritten,
  memoryFromLedger,
  mergeMemories,
  parseMemoryFrontmatter,
  renderMemoryScan,
  scanMemory,
  sessionMemories,
  withFrontmatter,
  type MemoryEntry,
  type MemoryFrontmatter,
  type MemoryNote,
  type MemoryScan,
  type MemoryScanOptions
} from "./memory";

// Projection
export {
  projectSession,
  toolTarget,
  callKey,
  SCRIPT_TOOL,
  WAIT_TOOL,
  SCRIPT_CALL_PREFIX,
  type CodeModeSummary,
  type Correction,
  type Creation,
  type FileWritten,
  type PlanProposal,
  type Publication,
  type SessionBinding,
  type Prompt,
  type SessionProjection,
  type SessionState,
  type SessionStatus,
  type ToolRun
} from "./project";

// Classification provenance — the honesty surface over MEANING, not only time.
export {
  buildDerivations,
  classifyCorrections,
  correctionTextOf,
  normalizeText,
  promptTextOf,
  rejectedToolOf,
  type ClassificationReport,
  type CorrectionClassification,
  type CorrectionConfidence,
  type CorrectionDispute,
  type CorrectionVerdict,
  type Derivation,
  type DerivationConfidence
} from "./classify";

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
  countAgents,
  parseFrontmatter,
  type AgentCorrelation,
  type AgentCounts,
  type AgentLaunch,
  type AgentOutput,
  type AgentPair,
  type AgentPairState
} from "./agents";

// Live watching — poll, and emit only what is new.
export {
  diffProjections,
  fingerprintSession,
  renderDelta,
  sessionIdOf,
  watchSession,
  type SessionDelta,
  type StateChange,
  type WatchOptions
} from "./watch";

// Cross-session fleet view.
export {
  FLEET_DEFAULT_LIMIT,
  FLEET_MAX_BYTES_PER_FILE,
  parseDuration,
  renderFleet,
  scanFleet,
  scanRoot,
  type FleetBounds,
  type FleetOptions,
  type FleetRow,
  type FleetScan
} from "./fleet";

// Search inside sessions: which sessions said, wrote, ran or committed something. Since 0.11.0.
export {
  excerptAround,
  matchMoments,
  momentCandidates,
  parseInstant,
  parseQuery,
  renderSearch,
  SEARCH_LIMITS,
  SEARCH_MOMENT_KINDS,
  searchSessions,
  termIndex,
  type SearchBounds,
  type SearchMoment,
  type SearchMomentKind,
  type SearchOptions,
  type SearchSession,
  type SearchTerm,
  type SessionSearch
} from "./search";

// Best-effort tmux pane correlation, never upgraded to a claim.
export {
  correlatePane,
  decidePane,
  listTmuxPanes,
  renderPane,
  sessionCwds,
  type CorrelatePaneOptions,
  type ListPanesResult,
  type PaneConfidence,
  type PaneCorrelation,
  type PaneRecord,
  type SessionCwd
} from "./pane";

// The one join: session id → live pane, team, episode, inventory record.
export {
  BINDING_LINE_RELATIVE_PATH,
  DEFAULT_LIVE_REGISTRY,
  bindingLinePath,
  isRegisteredProcess,
  joinSessions,
  linkMissions,
  liveSessionOf,
  observeEpisodeSessions,
  parseBindingLines,
  readBindingLines,
  readInventoryRecord,
  readInventoryRecords,
  readLiveSessions,
  sessionBindingLinePath,
  sessionJoins,
  tmuxFromRegistry,
  type BindingLineInput,
  type EpisodeSessionObservation,
  type InventoryEpisode,
  type InventoryItem,
  type InventorySnapshot,
  type InventoryRelated,
  type InventoryMission,
  type InventoryCapability,
  type IsRegisteredProcess,
  type JoinInput,
  type Labelled,
  type LiveSession,
  type RecordedPane,
  type SessionJoin,
  type SessionJoinOptions,
  type SessionCeremony,
  type SessionMission,
  type MissionLinkHow,
  type MissionLinkInput,
  type SessionMissionLink
} from "./sessions";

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
export {
  DIGEST_LIMITS,
  MACHINE_PROMPT,
  buildDigest,
  ceremonyLine,
  checkCommit,
  commitsIn,
  gitDirOf,
  headTail,
  patchOnOrigin,
  prIn,
  pushIn,
  typedLast,
  renderDigest,
  type DigestCommit,
  type DigestMemory,
  type DigestOptions,
  type DigestPr,
  type DigestPrompt,
  type DigestPublication,
  type DigestPush,
  type SessionDigest
} from "./digest";

export { activityOf, lastReplyAt, renderActivity, transcriptOf, type SessionActivity } from "./activity";

export {
  TODO_TOOL_NAMES,
  buildTodoTimeline,
  describeTodoChange,
  diffTodoLists,
  renderTodoTimeline,
  summarizeCounts,
  todoItem,
  todoMark,
  todoRecordFromHook,
  todoRecords,
  type TodoChange,
  type TodoChangeKind,
  type TodoItem,
  type TodoList,
  type TodoOp,
  type TodoRecord,
  type TodoStep,
  type TodoTimeline
} from "./todos";

export {
  NotOwnCapture,
  TIMELINE_KINDS,
  TIMELINE_LIMITS,
  boundEntries,
  buildTimeline,
  patchedFiles,
  readTimeline,
  renderTimeline,
  todoReturns,
  transcriptTimes,
  type SessionTimeline,
  type TimelineCommit,
  type TimelineEntry,
  type TimelineFiles,
  type TimelineGap,
  type TimelineKind,
  type TimelineList,
  type TimelineOptions,
  type TimelineTimeSource,
  type TimelineTodo,
  type TimelineWords,
  type TodoReturn
} from "./timeline";
