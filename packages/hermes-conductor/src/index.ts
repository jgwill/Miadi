// Public barrel for @miadi/hermes-conductor.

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
  type HumanSteeringDecision,
  type HumanSteeringRequest,
  type HumanSteeringResponse,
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
export { Board, type BoardEventMap, type BoardOptions } from "./board";
export {
  FileBoardStateStore,
  parseConductorState,
  type BoardStateStore
} from "./persistence";

// Role modules
export { conductorCycle, staticPlanner, type ConductorOptions, type ConductorResult, type PartialTaskInput } from "./roles/conductor";
export { builderCycle, type BuilderOptions, type BuilderResult } from "./roles/builder";
export { reviewerCycle, type ReviewerOptions, type ReviewerResult } from "./roles/reviewer";
export { scoutCycle, type ScoutOptions, type ScoutResult } from "./roles/scout";

// Multiplexer helpers
export { defaultLayout, filterEventsForPane, tmuxScript, shellQuote, paneEventLogPaths, paneTailCommand } from "./mux";
export {
  createMuxBackend,
  HerdrBackend,
  TmuxBackend,
  type MuxBackend,
  type MuxBackendDescriptor,
  type MuxBackendName,
  type MuxCapabilityMatrix,
  type MuxCommandResult,
  type MuxCommandRunner,
  type MuxLaunchSpec,
  type MuxPane,
  type MuxSession
} from "./mux/backends";

// hooks-core sink
export { recordTerminalEvent, type HooksSinkOptions } from "./hooksSink";

// Session lifecycle / terminal binding
export {
  appendTerminalBinding,
  makeTerminalBinding,
  type MakeTerminalBindingInput,
  type SessionBindingEvent,
  type TerminalBindingName,
  type TerminalBindingRecord,
  type TerminalBindingTeam,
  type TmuxTerminalBinding
} from "./sessionBinding";

// Environment resolution
export { DEFAULT_SESSION_ROOT, resolveSessionRoot } from "./env";

// Skill installer (teach a consuming agent how to drive this package)
export { installSkills, bundledSkillsDir, type InstallSkillsOptions, type InstalledSkill } from "./skills";
