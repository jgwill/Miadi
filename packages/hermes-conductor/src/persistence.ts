import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { randomUUID } from "node:crypto";
import { dirname } from "node:path";

import type { ConductorState } from "./types";

export interface BoardStateStore {
  load(): ConductorState | undefined;
  save(state: Readonly<ConductorState>): void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasString(record: Record<string, unknown>, key: string): boolean {
  return typeof record[key] === "string";
}

function hasNumber(record: Record<string, unknown>, key: string): boolean {
  return typeof record[key] === "number" && Number.isFinite(record[key]);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isStringRecord(value: unknown): boolean {
  return isRecord(value) && Object.values(value).every((item) => typeof item === "string");
}

/**
 * True only when `key` holds a string that is a member of `allowed`.
 *
 * Never coerce here: `String(["done"]) === "done"`, so a `String(...)`-based
 * membership test admits single-element arrays (and any object with a matching
 * `toString`). Such a value survives `structuredClone` into the live board,
 * where `kindMap[status]` misses, no terminal event is emitted, and the next
 * save re-validates it happily — a durable, self-perpetuating corruption.
 */
function hasEnum(
  record: Record<string, unknown>,
  key: string,
  allowed: ReadonlySet<string>
): boolean {
  const value = record[key];
  return typeof value === "string" && allowed.has(value);
}

const taskStatuses = new Set([
  "pending", "assigned", "in_progress", "review_requested", "review_approved",
  "review_rejected", "done", "failed", "blocked"
]);
const taskPriorities = new Set(["low", "normal", "high", "critical"]);
const agentRoles = new Set(["conductor", "builder", "reviewer", "scout"]);
const agentStatuses = new Set(["idle", "busy", "blocked", "done", "failed"]);
const humanDecisions = new Set(["approve", "reject", "revise"]);
const steeringStatuses = new Set(["pending", "responded", "resumed"]);
const eventChannels = new Set(["board", "agent", "file"]);
const boardStatuses = new Set(["initializing", "running", "paused", "done", "failed"]);

const completionArtifactKinds = new Set(["diff", "test_result", "doc", "package", "other"]);
const boardEventKinds = new Set([
  "plan_updated", "tasks_planned", "board_metrics_changed", "board_started", "board_stopped"
]);
const agentEventKinds = new Set([
  "builder_started_task", "builder_completed_task", "builder_failed_task",
  "reviewer_requested_review", "reviewer_approved", "reviewer_rejected",
  "scout_scaled_builders", "conductor_replanned", "human_input_required",
  "human_input_received", "human_input_resumed"
]);
const fileEventKinds = new Set([
  "file_locked", "file_unlocked", "lock_conflict_detected", "lock_expired"
]);

function isCompletionArtifact(value: unknown): boolean {
  return isRecord(value)
    && hasEnum(value, "kind", completionArtifactKinds)
    && hasString(value, "path")
    && (value.summary === undefined || typeof value.summary === "string");
}

function isTerminalEventKind(channel: unknown, kind: unknown): boolean {
  if (typeof kind !== "string") return false;
  if (channel === "board") return boardEventKinds.has(kind);
  if (channel === "agent") return agentEventKinds.has(kind);
  if (channel === "file") return fileEventKinds.has(kind);
  return false;
}

function isHumanResponse(value: unknown): boolean {
  return isRecord(value)
    && hasEnum(value, "decision", humanDecisions)
    && (value.message === undefined || typeof value.message === "string");
}

function isTask(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return ["taskId", "correlationId", "title", "description", "createdAt", "updatedAt"]
    .every((key) => hasString(value, key))
    && hasEnum(value, "status", taskStatuses)
    && hasEnum(value, "priority", taskPriorities)
    && (value.ownerAgentId === undefined || typeof value.ownerAgentId === "string")
    && isStringArray(value.dependsOn)
    && isStringArray(value.relatedFiles)
    && isStringRecord(value.externalRefs)
    && Array.isArray(value.completionArtifacts)
    && value.completionArtifacts.every(isCompletionArtifact);
}

function isAgent(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return hasString(value, "agentId")
    && hasEnum(value, "role", agentRoles)
    && hasEnum(value, "status", agentStatuses)
    && isStringArray(value.capabilities)
    && (value.currentTaskId === undefined || typeof value.currentTaskId === "string");
}

function isFileLock(value: unknown): boolean {
  return isRecord(value)
    && ["filepath", "ownerAgentId", "lockedAt", "lockExpiry", "taskId"]
      .every((key) => hasString(value, key));
}

function isTerminalEvent(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return ["eventId", "timestamp", "message", "traceId", "runId", "correlationId"]
    .every((key) => hasString(value, key))
    && hasEnum(value, "channel", eventChannels)
    && isTerminalEventKind(value.channel, value.kind)
    && (value.agentId === undefined || typeof value.agentId === "string")
    && (value.taskId === undefined || typeof value.taskId === "string")
    && (value.filepath === undefined || typeof value.filepath === "string")
    && (value.detail === undefined || isRecord(value.detail));
}

function isHumanSteering(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const baseValid = ["requestId", "runId", "correlationId", "taskId", "prompt", "createdAt"]
    .every((key) => hasString(value, key))
    && hasEnum(value, "status", steeringStatuses)
    && (value.reviewerAgentId === undefined || typeof value.reviewerAgentId === "string")
    && (value.respondedAt === undefined || typeof value.respondedAt === "string")
    && (value.resumedAt === undefined || typeof value.resumedAt === "string");
  if (!baseValid) return false;

  if (value.status === "pending") {
    return value.response === undefined
      && value.respondedAt === undefined
      && value.resumedAt === undefined;
  }
  if (!isHumanResponse(value.response) || typeof value.respondedAt !== "string") return false;
  if (value.status === "responded") return value.resumedAt === undefined;
  return typeof value.resumedAt === "string";
}

function isLayout(value: unknown): boolean {
  if (!isRecord(value) || !hasString(value, "sessionName") || !Array.isArray(value.panes)) return false;
  return value.panes.every((pane) => isRecord(pane)
    && hasString(pane, "paneId")
    && hasString(pane, "label")
    && hasNumber(pane, "priority")
    && isRecord(pane.filter)
    && (pane.filter.channel === undefined || hasEnum(pane.filter, "channel", eventChannels))
    && (pane.filter.agentId === undefined || typeof pane.filter.agentId === "string"));
}

/**
 * Validate a keyed map where each entry's own id field must equal its key.
 *
 * `Board` writes `fileLocks[filepath]` and `humanSteering[requestId]`, then
 * reads back by key while every emitted event reports the id held *inside* the
 * value. Validating only the values lets a snapshot disagree with itself: a
 * lock filed under one path but naming another defeats file mutual exclusion
 * (two builders acquire the same file), and a steering request filed under the
 * wrong key makes the audit trail name a request that cannot be resolved.
 */
function isKeyedBy(
  map: Record<string, unknown>,
  idField: string,
  isValid: (value: unknown) => boolean
): boolean {
  return Object.entries(map).every(
    ([key, entry]) => isValid(entry) && (entry as Record<string, unknown>)[idField] === key
  );
}

export function parseConductorState(value: string | unknown): ConductorState {
  let parsed: unknown;
  try {
    parsed = typeof value === "string" ? JSON.parse(value) : value;
  } catch {
    throw new Error("Invalid conductor state snapshot");
  }
  if (!isRecord(parsed)) throw new Error("Invalid conductor state snapshot");

  const plan = parsed.plan;
  const metrics = parsed.boardMetrics;
  const validPlan = isRecord(plan)
    && ["planId", "goal", "endingCondition", "createdAt"].every((key) => hasString(plan, key))
    && (plan.revisedAt === undefined || typeof plan.revisedAt === "string");
  const validMetrics = isRecord(metrics)
    && ["queueDepth", "activeBuilders", "totalCompleted", "totalFailed", "errorRate", "avgTaskDurationMs"]
      .every((key) => hasNumber(metrics, key))
    && hasString(metrics, "updatedAt");

  const valid = parsed.version === 1
    && hasString(parsed, "boardId")
    && hasString(parsed, "runId")
    && validPlan
    && Array.isArray(parsed.tasks) && parsed.tasks.every(isTask)
    && isStringRecord(parsed.assignments)
    && Array.isArray(parsed.agents) && parsed.agents.every(isAgent)
    && isRecord(parsed.fileLocks) && isKeyedBy(parsed.fileLocks, "filepath", isFileLock)
    && validMetrics
    && Array.isArray(parsed.terminalEvents) && parsed.terminalEvents.every(isTerminalEvent)
    && isRecord(parsed.humanSteering) && isKeyedBy(parsed.humanSteering, "requestId", isHumanSteering)
    && hasEnum(parsed, "status", boardStatuses)
    && (parsed.multiplexerLayout === undefined || isLayout(parsed.multiplexerLayout));

  if (!valid) throw new Error("Invalid conductor state snapshot");
  return structuredClone(parsed as unknown as ConductorState);
}

export class FileBoardStateStore implements BoardStateStore {
  constructor(readonly path: string) {}

  load(): ConductorState | undefined {
    if (!existsSync(this.path)) return undefined;
    return parseConductorState(readFileSync(this.path, "utf8"));
  }

  save(state: Readonly<ConductorState>): void {
    mkdirSync(dirname(this.path), { recursive: true });
    const temporaryPath = `${this.path}.${process.pid}.${randomUUID()}.tmp`;
    try {
      writeFileSync(temporaryPath, JSON.stringify(state, null, 2), {
        encoding: "utf8",
        mode: 0o600
      });
      renameSync(temporaryPath, this.path);
    } finally {
      rmSync(temporaryPath, { force: true });
    }
  }
}
