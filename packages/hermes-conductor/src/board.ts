// Board — the ConductorState machine.
//
// Lightweight event-emitting coordinator. Agents and external callers mutate
// the board through typed actions; the board emits TerminalEventContracts that
// the CLI routes to multiplexer panes or logs.
//
// Design intent:
//   - No heavy framework dependency in v1; pure in-process state + EventEmitter.
//   - Compatible with a future LangGraph StateGraph wrapping (state is a plain
//     object; nodes would call the same Board methods).
//   - All emitted events are TerminalEventContracts so every pane sees the
//     same typed schema regardless of channel.

import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";

import { parseConductorState, type BoardStateStore } from "./persistence";
import type {
  AgentProfile,
  AgentRole,
  AgentStatus,
  BoardMetrics,
  CompletionArtifact,
  ConductorState,
  FileLock,
  HumanSteeringRequest,
  HumanSteeringResponse,
  MultiplexerLayout,
  PlanContract,
  TaskContract,
  TaskStatus,
  TerminalEventContract,
  TerminalEventKind
} from "./types";

// ── Events emitted by Board ──────────────────────────────────────────────────

export interface BoardEventMap {
  /** Emitted for every TerminalEventContract produced. */
  terminal: [event: TerminalEventContract];
}

export interface BoardOptions {
  runId?: string;
  store?: BoardStateStore;
  restoredState?: ConductorState;
}

// ── Board class ──────────────────────────────────────────────────────────────

export class Board extends EventEmitter<BoardEventMap> {
  private state: ConductorState;
  private readonly store?: BoardStateStore;

  constructor(plan: PlanContract, layout?: MultiplexerLayout, options: BoardOptions = {}) {
    super();
    this.store = options.store;
    this.state = options.restoredState ?? {
      version: 1,
      boardId: randomUUID(),
      runId: options.runId ?? randomUUID(),
      plan,
      tasks: [],
      assignments: {},
      agents: [],
      fileLocks: {},
      boardMetrics: {
        queueDepth: 0,
        activeBuilders: 0,
        totalCompleted: 0,
        totalFailed: 0,
        errorRate: 0,
        avgTaskDurationMs: 0,
        updatedAt: new Date().toISOString()
      },
      terminalEvents: [],
      humanSteering: {},
      status: "initializing",
      multiplexerLayout: layout
    };
    this.persist_();
  }

  static restore(snapshot: string | ConductorState, store?: BoardStateStore): Board {
    const state = parseConductorState(snapshot);
    return new Board(state.plan, state.multiplexerLayout, {
      runId: state.runId,
      store,
      restoredState: state
    });
  }

  static open(plan: PlanContract, store: BoardStateStore, layout?: MultiplexerLayout): Board {
    const saved = store.load();
    return saved ? Board.restore(saved, store) : new Board(plan, layout, { store });
  }

  // ── Read-only state ──────────────────────────────────────────────────────

  getState(): Readonly<ConductorState> {
    return this.state;
  }

  getTask(taskId: string): TaskContract | undefined {
    return this.state.tasks.find((t) => t.taskId === taskId);
  }

  getAgent(agentId: string): AgentProfile | undefined {
    return this.state.agents.find((a) => a.agentId === agentId);
  }

  // ── Lifecycle ────────────────────────────────────────────────────────────

  start(): void {
    this.state.status = "running";
    this.emit_("board", "board_started", `Board ${this.state.boardId} started. Goal: ${this.state.plan.goal}`, {
      boardId: this.state.boardId,
      planId: this.state.plan.planId
    });
  }

  stop(failed = false): void {
    this.state.status = failed ? "failed" : "done";
    this.emit_("board", "board_stopped", `Board ${this.state.boardId} ${failed ? "failed" : "completed"}.`, {
      boardId: this.state.boardId,
      status: this.state.status
    });
  }

  pause(): void {
    this.state.status = "paused";
    this.persist_();
  }

  resume(): void {
    this.state.status = "running";
    this.persist_();
  }

  // ── Plan ─────────────────────────────────────────────────────────────────

  updatePlan(plan: PlanContract): void {
    this.state.plan = { ...plan, revisedAt: new Date().toISOString() };
    this.emit_("board", "plan_updated", `Plan updated: ${plan.goal}`, {
      planId: plan.planId,
      goal: plan.goal
    });
  }

  // ── Task management ──────────────────────────────────────────────────────

  addTasks(tasks: TaskContract[]): void {
    this.state.tasks.push(...tasks);
    this.updateMetrics();
    this.emit_("board", "tasks_planned", `${tasks.length} task(s) added to board.`, {
      taskIds: tasks.map((t) => t.taskId)
    });
  }

  updateTaskStatus(taskId: string, status: TaskStatus, agentId?: string): void {
    const task = this.state.tasks.find((t) => t.taskId === taskId);
    if (!task) return;
    task.status = status;
    task.updatedAt = new Date().toISOString();

    const kindMap: Partial<Record<TaskStatus, TerminalEventKind>> = {
      in_progress: "builder_started_task",
      review_requested: "reviewer_requested_review",
      review_approved: "reviewer_approved",
      review_rejected: "reviewer_rejected",
      done: "builder_completed_task",
      failed: "builder_failed_task"
    };

    const kind = kindMap[status];
    this.updateMetrics();
    if (kind) {
      this.emit_("agent", kind, `Task ${taskId} → ${status}${agentId ? ` (${agentId})` : ""}`, {
        taskId,
        status,
        agentId
      }, agentId, taskId);
    } else {
      this.persist_();
    }
  }

  recordCompletionArtifacts(taskId: string, artifacts: CompletionArtifact[]): void {
    const task = this.getTask(taskId);
    if (!task) throw new Error(`Task not found: ${taskId}`);
    task.completionArtifacts = structuredClone(artifacts);
    task.updatedAt = new Date().toISOString();
    this.persist_();
  }

  // ── Agent registration ───────────────────────────────────────────────────

  registerAgent(agent: AgentProfile): void {
    const existing = this.state.agents.findIndex((a) => a.agentId === agent.agentId);
    if (existing >= 0) {
      this.state.agents[existing] = agent;
    } else {
      this.state.agents.push(agent);
    }
    this.updateMetrics();
    this.persist_();
  }

  updateAgentStatus(agentId: string, status: AgentStatus, taskId?: string): void {
    const agent = this.state.agents.find((a) => a.agentId === agentId);
    if (!agent) return;
    agent.status = status;
    agent.currentTaskId = taskId;
    this.updateMetrics();
    this.persist_();
  }

  // ── Assignment ───────────────────────────────────────────────────────────

  assign(agentId: string, taskId: string): void {
    this.state.assignments[agentId] = taskId;
    const task = this.state.tasks.find((t) => t.taskId === taskId);
    if (task) {
      task.ownerAgentId = agentId;
      task.status = "assigned";
      task.updatedAt = new Date().toISOString();
    }
    this.updateAgentStatus(agentId, "busy", taskId);
    this.updateMetrics();
    this.persist_();
  }

  unassign(agentId: string): void {
    delete this.state.assignments[agentId];
    this.updateAgentStatus(agentId, "idle");
    this.updateMetrics();
    this.persist_();
  }

  // ── File locks ───────────────────────────────────────────────────────────

  lockFile(filepath: string, agentId: string, taskId: string, ttlMs = 300_000): FileLock | null {
    const existing = this.state.fileLocks[filepath];
    if (existing) {
      const expired = Date.now() > new Date(existing.lockExpiry).getTime();
      if (!expired) {
        this.emit_("file", "lock_conflict_detected",
          `Lock conflict on ${filepath}: held by ${existing.ownerAgentId}, requested by ${agentId}`,
          { filepath, existingOwner: existing.ownerAgentId, requester: agentId },
          agentId, taskId, filepath);
        return null;
      }
    }
    const lock: FileLock = {
      filepath,
      ownerAgentId: agentId,
      taskId,
      lockedAt: new Date().toISOString(),
      lockExpiry: new Date(Date.now() + ttlMs).toISOString()
    };
    this.state.fileLocks[filepath] = lock;
    this.emit_("file", "file_locked", `${agentId} locked ${filepath}`, {
      filepath, agentId, taskId, lockExpiry: lock.lockExpiry
    }, agentId, taskId, filepath);
    return lock;
  }

  unlockFile(filepath: string, agentId: string): boolean {
    const lock = this.state.fileLocks[filepath];
    if (!lock || lock.ownerAgentId !== agentId) return false;
    delete this.state.fileLocks[filepath];
    this.emit_("file", "file_unlocked", `${agentId} released ${filepath}`, {
      filepath, agentId
    }, agentId, lock.taskId, filepath);
    return true;
  }

  expireFileLocks(): void {
    const now = Date.now();
    for (const [filepath, lock] of Object.entries(this.state.fileLocks)) {
      if (now > new Date(lock.lockExpiry).getTime()) {
        delete this.state.fileLocks[filepath];
        this.emit_("file", "lock_expired",
          `Lock on ${filepath} expired (was held by ${lock.ownerAgentId})`,
          { filepath, agentId: lock.ownerAgentId }, lock.ownerAgentId, lock.taskId, filepath);
      }
    }
  }

  // ── Metrics ──────────────────────────────────────────────────────────────

  private updateMetrics(): void {
    const tasks = this.state.tasks;
    const pending = tasks.filter((t) => t.status === "pending" || t.status === "assigned").length;
    const done = tasks.filter((t) => t.status === "done").length;
    const failed = tasks.filter((t) => t.status === "failed").length;
    const activeBuilders = this.state.agents.filter(
      (a) => a.role === "builder" && a.status === "busy"
    ).length;

    this.state.boardMetrics = {
      queueDepth: pending,
      activeBuilders,
      totalCompleted: done,
      totalFailed: failed,
      errorRate: tasks.length > 0 ? failed / tasks.length : 0,
      avgTaskDurationMs: 0, // updated externally when tasks finish with timestamps
      updatedAt: new Date().toISOString()
    };
  }

  // ── Scaling signal (used by Scout) ───────────────────────────────────────

  emitScalingDecision(scoutId: string, action: "spawn" | "retire", count: number, reason: string): void {
    this.emit_("agent", "scout_scaled_builders",
      `Scout ${scoutId}: ${action} ${count} builder(s) — ${reason}`,
      { action, count, reason }, scoutId);
  }

  emitConductorReplanned(conductorId: string, taskIds: string[]): void {
    this.emit_("agent", "conductor_replanned",
      `Conductor ${conductorId} produced ${taskIds.length} task(s).`,
      { taskIds }, conductorId);
  }

  // ── Human-in-the-loop ────────────────────────────────────────────────────

  requestHumanSteering(taskId: string, prompt: string, agentId?: string): HumanSteeringRequest {
    const task = this.getTask(taskId);
    if (!task) throw new Error(`Task not found: ${taskId}`);
    const existing = Object.values(this.state.humanSteering).find(
      (request) => request.taskId === taskId && request.status !== "resumed"
    );
    if (existing) return existing;

    const request: HumanSteeringRequest = {
      requestId: randomUUID(),
      runId: this.state.runId,
      correlationId: task.correlationId,
      taskId,
      reviewerAgentId: agentId,
      prompt,
      status: "pending",
      createdAt: new Date().toISOString()
    };
    this.state.humanSteering[request.requestId] = request;
    this.state.status = "paused";
    this.emit_("agent", "human_input_required",
      `Human input required for task ${taskId}: ${prompt}`,
      { requestId: request.requestId, taskId, prompt }, agentId, taskId);
    return request;
  }

  /** @deprecated Use requestHumanSteering() and persist the returned request id. */
  emitHumanRequired(taskId: string, prompt: string, agentId?: string): void {
    this.requestHumanSteering(taskId, prompt, agentId);
  }

  respondToHuman(requestId: string, response: HumanSteeringResponse): HumanSteeringRequest {
    const request = this.state.humanSteering[requestId];
    if (!request) throw new Error(`Human steering request not found: ${requestId}`);
    if (request.status !== "pending") {
      throw new Error(`Human steering request ${requestId} is already ${request.status}`);
    }
    request.response = { ...response };
    request.status = "responded";
    request.respondedAt = new Date().toISOString();
    this.emit_("agent", "human_input_received",
      `Human response received for task ${request.taskId}: ${response.decision}`,
      { requestId, decision: response.decision, message: response.message },
      request.reviewerAgentId, request.taskId);
    return request;
  }

  resumeHumanSteering(requestId: string): HumanSteeringRequest {
    const request = this.state.humanSteering[requestId];
    if (!request) throw new Error(`Human steering request not found: ${requestId}`);
    if (request.status !== "responded") {
      throw new Error(`Human steering request ${requestId} has not been responded to`);
    }
    if (!request.response) throw new Error(`Human steering request ${requestId} response is missing`);
    const task = this.getTask(request.taskId);
    if (!task) throw new Error(`Task not found: ${request.taskId}`);

    const now = new Date().toISOString();
    if (request.response.decision === "approve") {
      task.status = "done";
    } else {
      task.status = "pending";
    }
    task.updatedAt = now;
    request.status = "resumed";
    request.resumedAt = now;
    const hasOutstandingHumanSteering = Object.values(this.state.humanSteering)
      .some((candidate) => candidate.status !== "resumed");
    this.state.status = hasOutstandingHumanSteering ? "paused" : "running";
    this.updateMetrics();
    this.emit_("agent",
      request.response.decision === "approve" ? "reviewer_approved" : "reviewer_rejected",
      `Task ${request.taskId} ${request.response.decision === "approve" ? "approved" : "returned for revision"} by human steering.`,
      { requestId, decision: request.response.decision },
      request.reviewerAgentId, request.taskId);
    this.emit_("agent", "human_input_resumed",
      `Task ${request.taskId} resumed after human decision: ${request.response.decision}`,
      { requestId, decision: request.response.decision },
      request.reviewerAgentId, request.taskId);
    return request;
  }

  // ── Internal emit helper ─────────────────────────────────────────────────

  private emit_(
    channel: "board" | "agent" | "file",
    kind: TerminalEventKind,
    message: string,
    detail?: Record<string, unknown>,
    agentId?: string,
    taskId?: string,
    filepath?: string
  ): void {
    const correlationId = taskId
      ? (this.getTask(taskId)?.correlationId ?? this.state.runId)
      : this.state.runId;
    const event: TerminalEventContract = {
      eventId: randomUUID(),
      channel,
      kind,
      timestamp: new Date().toISOString(),
      agentId,
      taskId,
      filepath,
      message,
      detail,
      traceId: correlationId,
      runId: this.state.runId,
      correlationId
    };
    this.state.terminalEvents.push(event);
    this.persist_();
    this.emit("terminal", event);
  }

  private persist_(): void {
    this.store?.save(this.state);
  }

  // ── Snapshot ─────────────────────────────────────────────────────────────

  snapshot(): string {
    return JSON.stringify(this.state, null, 2);
  }
}
