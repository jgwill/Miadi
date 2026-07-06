// Public barrel for @******/hermes-conductor.

// Core types
export {
  makeAgent,
  makeTask,
  makeTerminalEvent,
  type AgentEventKind,
  type AgentProfile,
  type AgentRole,
  type AgentStatus,
  type BoardEventKind,
  type BoardMetrics,
  type CompletionArtifact,
  type ConductorState,
  type FileEventKind,
  type FileLock,
  type MultiplexerLayout,
  type MultiplexerPane,
  type PlanContract,
  type TaskContract,
  type TaskStatus,
  type TerminalEventChannel,
  type TerminalEventContract,
  type TerminalEventKind
} from "./types";

// Board (state machine + event emitter)
export { Board, type BoardEventMap } from "./board";

// Role modules
export { conductorCycle, staticPlanner, type ConductorOptions, type ConductorResult, type PartialTaskInput } from "./roles/conductor";
export { builderCycle, type BuilderOptions, type BuilderResult } from "./roles/builder";
export { reviewerCycle, type ReviewerOptions, type ReviewerResult } from "./roles/reviewer";
export { scoutCycle, type ScoutOptions, type ScoutResult } from "./roles/scout";

// Multiplexer helpers
export { defaultLayout, filterEventsForPane, tmuxScript } from "./mux";

// hooks-core sink
export { recordTerminalEvent, type HooksSinkOptions } from "./hooksSink";
