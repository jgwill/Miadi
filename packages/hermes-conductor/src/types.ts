// Core types for @******/hermes-conductor.
//
// All board and task payloads are typed here. Agents reading this spec in the
// terminal will see exactly these shapes in every TerminalEventContract message.
// No ad-hoc JSON is exposed — everything is strongly typed and versioned.

import { randomUUID } from "node:crypto";

// ── Agent roles ──────────────────────────────────────────────────────────────

export type AgentRole = "conductor" | "builder" | "reviewer" | "scout";

export type AgentStatus = "idle" | "busy" | "blocked" | "done" | "failed";

export interface AgentProfile {
  agentId: string;
  role: AgentRole;
  status: AgentStatus;
  capabilities: string[];
  currentTaskId?: string;
}

// ── Task contracts ───────────────────────────────────────────────────────────

export type TaskStatus =
  | "pending"
  | "assigned"
  | "in_progress"
  | "review_requested"
  | "review_approved"
  | "review_rejected"
  | "done"
  | "failed"
  | "blocked";

export interface TaskContract {
  taskId: string;
  title: string;
  description: string;
  status: TaskStatus;
  ownerAgentId?: string;
  dependsOn: string[];
  relatedFiles: string[];
  /** External tracking ids — e.g. GitHub issue, Notion page. */
  externalRefs: Record<string, string>;
  createdAt: string;
  updatedAt: string;
  completionArtifacts: CompletionArtifact[];
  priority: "low" | "normal" | "high" | "critical";
}

export interface CompletionArtifact {
  kind: "diff" | "test_result" | "doc" | "package" | "other";
  path: string;
  summary?: string;
}

// ── File lock contracts ──────────────────────────────────────────────────────

export interface FileLock {
  filepath: string;
  ownerAgentId: string;
  lockedAt: string;
  lockExpiry: string;
  taskId: string;
}

// ── Board metrics ────────────────────────────────────────────────────────────

export interface BoardMetrics {
  queueDepth: number;
  activeBuilders: number;
  totalCompleted: number;
  totalFailed: number;
  errorRate: number;
  avgTaskDurationMs: number;
  updatedAt: string;
}

// ── Terminal event contracts ─────────────────────────────────────────────────

// Channel categories:
//   board   — high-level state changes
//   agent   — lifecycle events per role
//   file    — lock/unlock/conflict events

export type TerminalEventChannel = "board" | "agent" | "file";

export type BoardEventKind =
  | "plan_updated"
  | "tasks_planned"
  | "board_metrics_changed"
  | "board_started"
  | "board_stopped";

export type AgentEventKind =
  | "builder_started_task"
  | "builder_completed_task"
  | "builder_failed_task"
  | "reviewer_requested_review"
  | "reviewer_approved"
  | "reviewer_rejected"
  | "scout_scaled_builders"
  | "conductor_replanned"
  | "human_input_required";

export type FileEventKind =
  | "file_locked"
  | "file_unlocked"
  | "lock_conflict_detected"
  | "lock_expired";

export type TerminalEventKind =
  | BoardEventKind
  | AgentEventKind
  | FileEventKind;

export interface TerminalEventContract {
  eventId: string;
  channel: TerminalEventChannel;
  kind: TerminalEventKind;
  timestamp: string;
  /** Agent that emitted the event, if applicable. */
  agentId?: string;
  taskId?: string;
  filepath?: string;
  /** Human-readable message for display in terminal panes. */
  message: string;
  /** Arbitrary structured detail for machine consumers. */
  detail?: Record<string, unknown>;
  /** Trace id linking causally related events across agents. */
  traceId: string;
}

// ── Board / conductor state ──────────────────────────────────────────────────

export interface PlanContract {
  planId: string;
  goal: string;
  endingCondition: string;
  createdAt: string;
  revisedAt?: string;
}

export interface ConductorState {
  boardId: string;
  plan: PlanContract;
  tasks: TaskContract[];
  /** agentId → TaskContract.taskId */
  assignments: Record<string, string>;
  agents: AgentProfile[];
  fileLocks: Record<string, FileLock>;
  boardMetrics: BoardMetrics;
  terminalEvents: TerminalEventContract[];
  status: "initializing" | "running" | "paused" | "done" | "failed";
  multiplexerLayout?: MultiplexerLayout;
}

// ── Multiplexer layout ───────────────────────────────────────────────────────

export interface MultiplexerPane {
  paneId: string;
  label: string;
  /** Which channel or agentId this pane follows. */
  filter: { channel?: TerminalEventChannel; agentId?: string };
  priority: number;
}

export interface MultiplexerLayout {
  sessionName: string;
  panes: MultiplexerPane[];
}

// ── Factory helpers ──────────────────────────────────────────────────────────

export function makeTask(
  partial: Omit<TaskContract, "taskId" | "status" | "createdAt" | "updatedAt" | "completionArtifacts" | "dependsOn" | "relatedFiles" | "externalRefs">
  & Partial<Pick<TaskContract, "taskId" | "status" | "dependsOn" | "relatedFiles" | "externalRefs">>
): TaskContract {
  const now = new Date().toISOString();
  return {
    taskId: partial.taskId ?? randomUUID(),
    title: partial.title,
    description: partial.description,
    status: partial.status ?? "pending",
    ownerAgentId: partial.ownerAgentId,
    dependsOn: partial.dependsOn ?? [],
    relatedFiles: partial.relatedFiles ?? [],
    externalRefs: partial.externalRefs ?? {},
    priority: partial.priority ?? "normal",
    createdAt: now,
    updatedAt: now,
    completionArtifacts: []
  };
}

export function makeTerminalEvent(
  partial: Omit<TerminalEventContract, "eventId" | "timestamp">
  & Partial<Pick<TerminalEventContract, "eventId" | "timestamp">>
): TerminalEventContract {
  return {
    eventId: partial.eventId ?? randomUUID(),
    timestamp: partial.timestamp ?? new Date().toISOString(),
    channel: partial.channel,
    kind: partial.kind,
    agentId: partial.agentId,
    taskId: partial.taskId,
    filepath: partial.filepath,
    message: partial.message,
    detail: partial.detail,
    traceId: partial.traceId
  };
}

export function makeAgent(
  role: AgentRole,
  capabilities: string[] = [],
  agentId?: string
): AgentProfile {
  return {
    agentId: agentId ?? `${role}-${randomUUID().slice(0, 8)}`,
    role,
    status: "idle",
    capabilities
  };
}
